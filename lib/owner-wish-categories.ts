import { TradeWishlistStatus, type PrismaClient } from "@prisma/client";
import type { InventoryRow } from "../components/InventoryBrowser";
import { listActiveCollectorWishes } from "./active-collector-wishes";
import { collectorFinishLabels } from "./collector";
import { compareInventorySortValues, inventorySortValue } from "./inventory-sort";
import { formatSelectedPrice } from "./price-history";
import { catalogCardRowFields, catalogMetadata, displaySelect } from "./public-wishlist-browser";
import { publicWishlistPrice } from "./public-wishlist-sort";
import { readWishlistOwnership } from "./trade-wishlist-ownership";
import { wishCardMatches, wishCardNameMatches, wishlistCardFilters } from "./wishlist-card-filter";
import type { WishlistParams } from "./wishlist-browse";

/**
 * From members and Set Completion wishes in the owner's shared card browser.
 * Each row keeps the IDs its actions need; nothing here is public.
 */
export type OwnerCategoryWish =
  | { kind: "members"; id: string; quantity: number; memberName: string; memberPlayerId: string;
      notes: string | null; ownedWarning?: string; printingLabel: string }
  | { kind: "sets"; id: string; setCode: string; mode: string; collectorNumber: string | null;
      preferredFinish: string; allowOtherSets: boolean; allowOtherFinishes: boolean; printingLabel: string;
      preferenceLabel: string; collectorHref: string };

export const OWNER_CATEGORY_SORT_FIELDS = ["cardName", "quantity", "member", "printingPreference", "setCode",
  "collectorNumber", "rarity", "manaCost", "typeLine", "colorIdentity", "releasedAt", "preferredPriceLabel", "updatedAt"] as const;
const DESCENDING = new Set(["quantity", "preferredPriceLabel", "updatedAt"]);

export function ownerCategoryOrder(params: WishlistParams) {
  const field = (OWNER_CATEGORY_SORT_FIELDS as readonly string[]).includes(params.sort ?? "") ? params.sort! : "updatedAt";
  const direction = params.sortDir === "asc" || params.sortDir === "desc" ? params.sortDir
    : DESCENDING.has(field) ? "desc" : "asc";
  return { field, direction } as const;
}

type Candidate = {
  wish: { cardId?: string; name: string; setCode: string; collectorNumber: string | null };
  finish: string | null;
  updatedAt: Date;
  category: OwnerCategoryWish;
};

const text = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const printing = (setCode: string, number: string | null) => `${setCode.toUpperCase()}${number ? ` #${number}` : ""}`;

async function memberCandidates(db: PrismaClient, ownerUserId: string, viewerPlayerId: string | null) {
  const wishes = await db.tradeWishlistItem.findMany({
    where: { ownerUserId, status: TradeWishlistStatus.OPEN, quantity: { gt: 0 } },
    select: { id: true, quantity: true, notes: true, updatedAt: true,
      card: { select: { id: true, name: true, setCode: true, collectorNumber: true } },
      targetOwnerPlayer: { select: { id: true, displayName: true } } },
  });
  const ownership = await readWishlistOwnership(db, viewerPlayerId, wishes.map(wish => wish.card.id));
  return wishes.map((wish): Candidate => ({
    wish: { cardId: wish.card.id, name: wish.card.name, setCode: wish.card.setCode, collectorNumber: wish.card.collectorNumber },
    finish: null, updatedAt: wish.updatedAt,
    category: { kind: "members", id: wish.id, quantity: wish.quantity, memberName: wish.targetOwnerPlayer.displayName,
      memberPlayerId: wish.targetOwnerPlayer.id, notes: wish.notes, ownedWarning: ownership.get(wish.card.id),
      printingLabel: printing(wish.card.setCode, wish.card.collectorNumber) },
  }));
}

async function setCandidates(db: PrismaClient, ownerUserId: string, allSaved: boolean) {
  const wishes = allSaved
    ? await db.collectorWishlistItem.findMany({ where: { ownerUserId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] })
    : await listActiveCollectorWishes(db, ownerUserId);
  return wishes.map((wish): Candidate => {
    const finish = collectorFinishLabels[wish.preferredFinish as keyof typeof collectorFinishLabels] ?? wish.preferredFinish;
    const label = wish.mode === "grouped" ? `${wish.setCode.toUpperCase()} · any printing`
      : wish.collectorNumber ? printing(wish.setCode, wish.collectorNumber) : `${wish.setCode.toUpperCase()} · printing variant`;
    return {
      wish: { name: wish.cardName, setCode: wish.setCode, collectorNumber: wish.mode === "grouped" ? null : wish.collectorNumber },
      finish: wish.preferredFinish, updatedAt: wish.updatedAt,
      category: { kind: "sets", id: wish.id, setCode: wish.setCode, mode: wish.mode, collectorNumber: wish.collectorNumber,
        preferredFinish: wish.preferredFinish, allowOtherSets: wish.allowOtherSets, allowOtherFinishes: wish.allowOtherFinishes,
        printingLabel: label,
        preferenceLabel: [`${finish} preferred`, wish.allowOtherSets && "other sets accepted",
          wish.allowOtherFinishes && "other finishes accepted"].filter(Boolean).join(" · "),
        collectorHref: `/collector?${new URLSearchParams({ set: wish.setCode, view: wish.mode })}` },
    };
  });
}

export async function getOwnerCategoryWishes(db: PrismaClient, owner: {
  id: string; playerId: string | null; preferredPriceProvider?: string | null;
}, category: "members" | "sets", params: WishlistParams, pageSize: number) {
  const candidates = category === "members"
    ? await memberCandidates(db, owner.id, owner.playerId)
    : await setCandidates(db, owner.id, params.saved === "all");
  const filters = wishlistCardFilters(params);
  const finishes = new Set(filters.finishes.map(finish => finish.toUpperCase()));
  const order = ownerCategoryOrder(params);
  const priced = filters.priceMin !== undefined || filters.priceMax !== undefined || order.field === "preferredPriceLabel";
  const provider = owner.preferredPriceProvider;
  const metadata = await catalogMetadata(db, candidates.map(candidate => ({ ...candidate.wish, candidate })), priced);
  const price = (row: typeof metadata[number]) =>
    publicWishlistPrice(row.card.prices, row.wish.candidate.finish, provider).quote;
  const q = (params.q ?? "").trim().toLowerCase();
  const filtered = metadata.filter(row => {
    const { candidate } = row.wish;
    const wish = candidate.category;
    if (!wishCardNameMatches(row.wish.name, params.cardName)) return false;
    if (finishes.size && !finishes.has(String(candidate.finish ?? "").toUpperCase())) return false;
    if (q && ![row.wish.name, row.card.typeLine, row.card.oracleText, row.card.setName, wish.printingLabel,
      wish.kind === "members" ? `${wish.memberName} ${wish.notes ?? ""}` : wish.preferenceLabel]
      .some(value => String(value ?? "").toLowerCase().includes(q))) return false;
    return wishCardMatches({ ...row.card, name: row.wish.name }, filters, priced ? price(row)?.amount : undefined);
  });
  const sortValue = (row: typeof filtered[number]) => {
    const wish = row.wish.candidate.category;
    switch (order.field) {
      case "cardName": return { kind: "string", value: row.wish.name };
      case "quantity": return { kind: "number", value: wish.kind === "members" ? wish.quantity : 1 };
      case "member": return { kind: "string", value: wish.kind === "members" ? wish.memberName : "" };
      case "printingPreference": return { kind: "string", value: wish.printingLabel };
      case "updatedAt": return { kind: "number", value: row.wish.candidate.updatedAt.getTime() };
      case "preferredPriceLabel": { const quote = price(row); return { kind: "number", value: quote?.amount ?? null, currency: quote?.currency, nullsLast: true }; }
      default: return inventorySortValue({ quantity: 1 }, row.card, order.field, provider);
    }
  };
  filtered.sort((a, b) => compareInventorySortValues(sortValue(a) as any, sortValue(b) as any, order.direction)
    || text.compare(a.wish.name, b.wish.name) || text.compare(a.wish.candidate.category.id, b.wish.candidate.category.id));
  const requested = Math.trunc(Number(params.page));
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(Number.isSafeInteger(requested) && requested > 0 ? requested : 1, totalPages);
  const selected = filtered.slice((page - 1) * pageSize, page * pageSize);
  const ids = selected.flatMap(row => row.card.id ? [row.card.id] : []);
  const cards = ids.length ? await db.card.findMany({ where: { id: { in: ids } }, select: { ...displaySelect, prices: true } }) : [];
  const hydrated = new Map(cards.map(card => [card.id, card]));
  const rows: InventoryRow[] = selected.map(row => {
    const card: any = hydrated.get(row.card.id) ?? row.card;
    const wish = row.wish.candidate.category;
    const quote = publicWishlistPrice(card.prices, row.wish.candidate.finish, provider);
    const finish = row.wish.candidate.finish?.toUpperCase();
    return {
      ...catalogCardRowFields(card),
      id: `${wish.kind}-${wish.id}`, cardId: card.id ?? "", cardName: row.wish.name,
      quantity: wish.kind === "members" ? wish.quantity : 1, currentOwnerId: "", currentOwner: "",
      setCode: row.wish.setCode.toUpperCase(), collectorNumber: row.wish.collectorNumber ?? card.collectorNumber ?? "",
      foil: finish === "FOIL", ...(finish === "NONFOIL" || finish === "FOIL" || finish === "ETCHED" ? { foilStatus: finish } : {}),
      preferredPriceLabel: `${quote.from && quote.quote ? "From " : ""}${formatSelectedPrice(quote.quote)}`,
      displayMode: "exact", rollupPrinting: true, categoryWish: wish,
    };
  });
  return { rows, page, totalPages, totalMatchingCount: filtered.length,
    totalMatchingCards: filtered.reduce((sum, row) => sum + (row.wish.candidate.category.kind === "members"
      ? row.wish.candidate.category.quantity : 1), 0),
    names: [...new Set(candidates.map(candidate => candidate.wish.name))].sort((a, b) => a.localeCompare(b)),
    setOptions: [...new Map(candidates.map(c => [c.wish.setCode.toLowerCase(), c.wish.setCode.toUpperCase()])).entries()]
      .map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label)),
    order };
}
