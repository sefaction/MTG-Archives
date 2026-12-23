import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { normalizeCardName } from "./card-face-name";
import { isSystemDeckLocation } from "./deck-inventory";
import { MemberInputError } from "./connector-input-error";
import { buildLocationPathMap } from "./inventory-locations";
import { selectInventoryCardPrice } from "./inventory-price";
import { bulkReservations } from "./inventory-reservations";
import { leagueStockLocation } from "./league-inventory-scope";
import { locationIsBulk } from "./pull-scope";
import { pullSectionRanks } from "./storage-layout";
import { outsideSeasonStorage } from "./trade-inventory";

export type Tx = Prisma.TransactionClient;
export type Member = { id: string; playerId: string | null };
export const id = z.string().trim().min(1).max(200);
export const paging = {
  offset: z.number().int().nonnegative().max(10_000_000).default(0),
  limit: z.number().int().min(1).max(100).default(25),
};
export const poolFields = {
  leagueId: id.optional(),
  locationIds: z.array(id).min(1).max(100).optional(),
  bulkOnly: z.boolean().optional(),
  finish: z.enum(["NONFOIL", "FOIL", "ETCHED"]).optional(),
  setCode: z.string().trim().min(1).max(16).optional(),
};
export const recentFields = {
  acquiredSince: z.string().datetime({ offset: true }).optional(),
  scanBatchNumber: z.number().int().positive().optional(),
  importBatchId: id.optional(),
};
export type Pool = z.infer<z.ZodObject<typeof poolFields>>;
export type Recent = z.infer<z.ZodObject<typeof recentFields>>;

export function page<T>(rows: T[], { offset, limit }: { offset: number; limit: number }) {
  return { total: rows.length, rows: rows.slice(offset, offset + limit),
    nextOffset: offset + limit < rows.length ? offset + limit : null };
}

export function cardIdentity(oracleId: string | null, name: string) {
  return oracleId ? "oracle:" + oracleId : "name:" + normalizeCardName(name);
}

const cardSelect = {
  id: true, name: true, oracleId: true, setCode: true, collectorNumber: true, rarity: true,
  manaCost: true, manaValue: true, colors: true, colorIdentity: true, producedMana: true,
  oracleText: true, typeLine: true, cardFaces: true, keywords: true, legalities: true,
  games: true, layout: true, oversized: true, digital: true, prices: true, priceLastFetchedAt: true,
} as const;
type Card = Prisma.CardGetPayload<{ select: typeof cardSelect }>;

export function playablePaper(card: Pick<Card, "layout" | "typeLine" | "games" | "oversized" | "digital">) {
  return !card.digital && !card.oversized && (!Array.isArray(card.games) || card.games.includes("paper")) &&
    !["token", "double_faced_token", "emblem", "art_series", "scheme", "vanguard", "planar",
      "dungeon", "reversible_card", "minigame"].includes(card.layout ?? "") &&
    !/\b(token|emblem)\b/i.test(card.typeLine.split("—")[0]);
}

// Bucket the intersection only once. A pledged deck card still physically
// lives in its deck, so the reservation is reported separately as an overlap.
export function stockCounts(quantity: number, held: number, committed: boolean, pullable: boolean) {
  const reserved = Math.min(quantity, Math.max(0, held));
  const usable = !committed && pullable ? quantity - reserved : 0;
  return {
    committed: committed ? quantity : 0, reserved: committed ? 0 : reserved,
    reservedInDeck: committed ? reserved : 0, usable,
    restricted: committed ? 0 : quantity - reserved - usable,
  };
}

function unitPrice(card: Card, finish: string, provider: string | null) {
  const value = selectInventoryCardPrice(card.prices, finish, provider);
  if (!value || value.amount < 0) return null;
  const date = value.observedDate.getTime() > 0 ? value.observedDate :
    value.source === "scryfall" ? card.priceLastFetchedAt : null;
  return { amount: value.amount, provider: value.provider, currency: value.currency,
    observedAt: date?.toISOString() ?? null };
}

async function stockScope(tx: Tx, user: Member, leagueId?: string): Promise<Prisma.InventoryItemWhereInput> {
  if (!leagueId) return { seasonCopy: null, ...outsideSeasonStorage };
  const league = await tx.commanderLeague.findFirst({
    where: { id: leagueId, members: { some: { userId: user.id, active: true } } },
    select: { seasonLocationType: { select: { name: true } } },
  });
  if (!league) throw new MemberInputError("Select a league you belong to.");
  // A season may also contain unregistered legacy lots in its named boxes.
  // As in the league inventory, the linked active location defines the pool.
  return {
    location: leagueStockLocation(leagueId, league.seasonLocationType?.name),
    OR: [{ seasonCopy: null }, { seasonCopy: { leagueId } }],
  };
}

async function readStockPage(tx: Tx, where: Prisma.InventoryItemWhereInput, after?: string) {
  return tx.inventoryItem.findMany({
    where: { ...where, id: after ? { gt: after } : undefined },
    orderBy: { id: "asc" }, take: 1000,
    select: {
      id: true, cardId: true, card: { select: cardSelect }, quantity: true,
      locationId: true, locationSection: true, language: true, condition: true,
      foilStatus: true, createdAt: true, sourceType: true,
      seasonCopy: { select: {
        offers: { where: { cancelledAt: null, acceptedAt: null }, take: 1, select: { id: true } },
        requests: { where: { cancelledAt: null, acceptedAt: null }, take: 1, select: { id: true } },
      } },
    },
  });
}

export async function readAvailability(tx: Tx, user: Member, options: Pool = {}) {
  const playerId = user.playerId;
  if (!playerId) throw new MemberInputError("Link your inventory owner before checking stock.");
  const owner = await tx.user.findFirst({
    where: { id: user.id, isActive: true, playerId, player: { active: true } },
    select: { preferredPriceProvider: true },
  });
  if (!owner) throw new MemberInputError("Your linked inventory owner is unavailable.");
  const pool = await stockScope(tx, user, options.leagueId);
  const locations = await tx.inventoryLocation.findMany({
    where: { ownerPlayerId: playerId, OR: [{ deckId: null }, { deck: { ownerUserId: user.id } }] },
    select: {
      id: true, name: true, type: true, parentLocationId: true, storageLayout: true,
      active: true, kind: true, deckId: true, normalizedName: true, systemManaged: true, isBulk: true,
    },
  });
  const boxes = new Map(locations.map(box => [box.id, box]));
  const paths = buildLocationPathMap(locations);
  const sectionRank = pullSectionRanks(locations);
  const where: Prisma.InventoryItemWhereInput = {
    ...pool, currentOwnerId: playerId, quantity: { gt: 0 },
    locationId: options.locationIds ? { in: options.locationIds } : undefined,
    foilStatus: options.finish, card: options.setCode ? { setCode: { equals: options.setCode, mode: "insensitive" } } : undefined,
  };
  const describe = (item: Awaited<ReturnType<typeof readStockPage>>[number], held: number) => {
    const box = item.locationId ? boxes.get(item.locationId) : undefined;
    if (item.locationId && !box) return null;
    const isBulk = locationIsBulk(item.locationId, boxes);
    if ((options.bulkOnly && !isBulk) || !playablePaper(item.card)) return null;
    const { prices, priceLastFetchedAt, ...card } = item.card;
    const committed = !!box?.deckId || box?.kind === "DECK";
    const outgoing = box?.kind === "TRADE_OUTGOING" || item.seasonCopy?.offers.length || item.seasonCopy?.requests.length;
    // Match Card Hunt's active/non-deck test, including unassigned stock.
    const pullable = !box || (box.active && !isSystemDeckLocation(box));
    return {
      id: item.id, cardId: item.cardId, identity: cardIdentity(card.oracleId, card.name), card,
      location: box ? paths.get(box.id)! : "Unassigned", locationId: item.locationId,
      section: item.locationSection, sectionRank: sectionRank(item.locationId, item.locationSection),
      deckId: box?.deckId ?? null, active: box?.active ?? true, isBulk, quantity: item.quantity,
      language: item.language, condition: item.condition, finish: item.foilStatus,
      createdAt: item.createdAt, sourceType: item.sourceType,
      quote: unitPrice(item.card, item.foilStatus, owner.preferredPriceProvider),
      ...stockCounts(item.quantity, outgoing ? item.quantity : held, committed, pullable),
    };
  };
  const lots: NonNullable<ReturnType<typeof describe>>[] = [];
  // Walk one repeatable-read snapshot in bounded batches. Never truncate the
  // collection to the connector result page before counting or allocating it.
  let after: string | undefined;
  while (true) {
    const items = await readStockPage(tx, where, after);
    const reserved = await bulkReservations(tx, items.map(item => item.id));
    for (const item of items) {
      const lot = describe(item, reserved.get(item.id) ?? 0);
      if (lot) lots.push(lot);
    }
    if (items.length < 1000) break;
    after = items.at(-1)!.id;
  }
  return lots;
}

export type AvailableLot = Awaited<ReturnType<typeof readAvailability>>[number];

export function describeLot(lot: AvailableLot) {
  return {
    inventoryItemId: lot.id, cardId: lot.cardId, name: lot.card.name,
    setCode: lot.card.setCode, collectorNumber: lot.card.collectorNumber, finish: lot.finish,
    condition: lot.condition, language: lot.language, locationId: lot.locationId,
    location: lot.location, section: lot.section, quote: lot.quote,
  };
}

// A storage move can create another InventoryItem. Require receipt evidence
// rather than treating a new row or an updated timestamp as a purchase or scan.
export async function recentlyAcquired(tx: Tx, user: Member, lots: AvailableLot[], filters: Recent) {
  const { acquiredSince, scanBatchNumber, importBatchId } = filters;
  if (scanBatchNumber && importBatchId) throw new MemberInputError("Select a scan batch or an import.");
  if (!acquiredSince && !scanBatchNumber && !importBatchId) return lots;
  if (!user.playerId) throw new MemberInputError("Link an inventory owner first.");
  const since = acquiredSince && new Date(acquiredSince);
  const eligible = lots.filter(lot => !since || lot.createdAt >= since);
  const result: AvailableLot[] = [];
  for (let start = 0; start < eligible.length; start += 1000) {
    const part = eligible.slice(start, start + 1000);
    const inventoryItemId = { in: part.map(lot => lot.id) };
    if (scanBatchNumber) {
      const receipts = await tx.acquisitionCommitMember.groupBy({
        by: ["inventoryItemId"], where: {
          inventoryItemId, candidate: { run: { session: { ownerPlayerId: user.playerId, batchNumber: scanBatchNumber } } },
        }, _count: { _all: true },
      });
      const counts = new Map(receipts.map(row => [row.inventoryItemId, row._count._all]));
      result.push(...part.filter(lot => (counts.get(lot.id) ?? 0) >= lot.quantity));
    } else if (importBatchId) {
      const receipts = await tx.importBatchItem.findMany({
        where: { inventoryItemId, importBatchId, importBatch: { selectedPlayerId: user.playerId },
          status: "imported", createdNewInventoryItem: true },
        select: { inventoryItemId: true, quantityImported: true },
      });
      const counts = new Map(receipts.map(row => [row.inventoryItemId, row.quantityImported]));
      result.push(...part.filter(lot => (counts.get(lot.id) ?? 0) >= lot.quantity));
    } else {
      const receipts = await tx.inventoryAuditLog.findMany({
        where: { inventoryItemId, changeType: { in: ["inventory_added", "acquisition_committed", "import_committed", "trade_completed"] },
          createdAt: { gte: new Date(acquiredSince!) } },
        distinct: ["inventoryItemId"], select: { inventoryItemId: true },
      });
      const ids = new Set(receipts.map(row => row.inventoryItemId));
      result.push(...part.filter(lot => ids.has(lot.id)));
    }
  }
  return result;
}
