import { Prisma, type PrismaClient } from "@prisma/client";
import { collectorMatchPrintings } from "./active-collector-wishes";
import { isBasicLandCard } from "./card-types";
import { publicDeckWhere } from "./decks";
import { bulkReservations } from "./inventory-reservations";
import { publicInventoryVisibilityWhere } from "./public-collection";
import { publicInventoryLink } from "./public-inventory-link";
import { ordinaryTradeStock } from "./trade-inventory";
import { publicWishlistCategories, type PublicWishlistCategory } from "./public-wishlist";
import { readWishlistDeckNeeds } from "./wishlist-queries";

type Reader = Prisma.TransactionClient;
const memberSelect = {
  id: true, playerId: true, username: true, displayName: true, publicDisplayName: true,
  inventoryDefaultVisibility: true, publicWishlistCategories: true,
} as const;
type Member = Prisma.UserGetPayload<{ select: typeof memberSelect }>;
type Target = {
  cardId: string;
  category: PublicWishlistCategory;
  quantity: number;
  finish?: string | null;
  englishOnly?: boolean;
};

async function targetsFor(db: Reader, owner: Member, viewer: Member) {
  const mine = owner.id === viewer.id;
  const visible = (category: PublicWishlistCategory) => mine || owner.publicWishlistCategories.includes(category);
  const targets: Target[] = [];
  const where = { ownerUserId: owner.id, quantity: { gt: 0 } };
  if (visible("manual")) {
    const rows = await db.wishlistItem.findMany({
      where, select: { cardId: true, quantity: true, desiredFinish: true },
    });
    for (const row of rows) {
      const finish = row.desiredFinish?.trim().toLowerCase().replace(/[ -]/g, "");
      targets.push({ category: "manual", cardId: row.cardId, quantity: row.quantity,
        finish: finish && ["nonfoil", "foil", "etched"].includes(finish) ? finish : null });
    }
  }
  // A direct request is already visible to its recipient in Trades. Never
  // publish its original trade partner when the category itself is shared.
  if (visible("members") || viewer.playerId) {
    const rows = await db.tradeWishlistItem.findMany({
      where: { ...where, status: "OPEN", ...(visible("members") ? {} : { targetOwnerPlayerId: viewer.playerId! }) },
      select: { cardId: true, quantity: true },
    });
    for (const row of rows) targets.push({ ...row, category: "members" });
  }
  if (visible("decks")) {
    const needs = await readWishlistDeckNeeds(db, owner.id, owner.playerId);
    const committed = new Map(needs.map(row => [row.id, row.committed]));
    const rows = needs.length ? await db.deckCard.findMany({
      where: { id: { in: [...committed.keys()] }, deck: { ownerUserId: owner.id, ...(mine ? {} : publicDeckWhere()) } },
      select: { id: true, cardId: true, cardName: true, oracleId: true, quantity: true, card: { select: { typeLine: true } } },
    }) : [];
    const wanted = rows.filter(row => row.card && !isBasicLandCard(row.card)).map(row => ({
      id: row.cardId, name: row.cardName, oracle: row.oracleId, quantity: row.quantity - committed.get(row.id)!,
    }));
    // Exact and alternate printings fulfill the same need. UNION removes
    // overlap for a single row, while distinct decks contribute separately.
    if (wanted.length) {
      const cards = await db.$queryRaw<{ cardId: string; quantity: number }[]>`
        WITH w AS (SELECT row_number() OVER () AS n, * FROM jsonb_to_recordset(${JSON.stringify(wanted)}::jsonb)
          AS r(id text, name text, oracle text, quantity int)),
        matches AS (
          SELECT n, id FROM w
          UNION SELECT w.n, c.id FROM w JOIN "Card" c ON c."oracleId" = w.oracle WHERE w.oracle <> ''
          UNION SELECT w.n, c.id FROM w JOIN "Card" c ON mtg_wishlist_card_name(c.name) = mtg_wishlist_card_name(w.name)
            WHERE coalesce(w.oracle, '') = ''
        )
        SELECT m.id AS "cardId", sum(w.quantity)::float8 AS quantity FROM matches m JOIN w USING (n) GROUP BY m.id`;
      for (const row of cards) targets.push({ ...row, category: "decks" });
    }
  }
  if (visible("sets")) {
    const rows = await db.$queryRaw<{ cardId: string; finish: string }[]>(collectorMatchPrintings(owner.id));
    for (const row of rows) targets.push({ category: "sets", cardId: row.cardId, finish: row.finish, englishOnly: true, quantity: 1 });
  }
  return targets;
}

export type WishlistMatch = {
  inventoryPath: string;
  member: string;
  name: string;
  setCode: string;
  collectorNumber: string;
  finish: string;
  available: number;
  reasons: { label: string; quantity: number }[];
};

async function matchStock(db: Reader, supplier: Member, requester: Member, mine: boolean, targets: Target[]) {
  const byCard = new Map<string, Target[]>();
  for (const target of targets) {
    const group = byCard.get(target.cardId) ?? [];
    group.push(target);
    byCard.set(target.cardId, group);
  }
  const ids = [...byCard.keys()];
  const results = new Map<string, WishlistMatch>();
  // Bound parameter counts even for many completed sets. The supplying
  // member's own view may include private stock, never another owner's.
  for (let offset = 0; offset < ids.length; offset += 2000) {
    const items = await db.inventoryItem.findMany({
      where: {
        ...ordinaryTradeStock,
        currentOwnerId: supplier.playerId!, quantity: { gt: 0 },
        cardId: { in: ids.slice(offset, offset + 2000) },
        OR: [{ locationId: null }, { location: { active: true, kind: "NORMAL", deckId: null } }],
        ...(mine ? {} : { AND: { OR: publicInventoryVisibilityWhere(supplier.inventoryDefaultVisibility) } }),
      },
      select: { id: true, cardId: true, quantity: true, foilStatus: true, language: true,
        card: { select: { name: true, setCode: true, collectorNumber: true } } },
    });
    const held = await bulkReservations(db, items.map(item => item.id));
    for (const item of items) {
      const free = item.quantity - (held.get(item.id) ?? 0);
      if (free <= 0) continue;
      const finish = item.foilStatus.toLowerCase();
      const applicable = byCard.get(item.cardId)!.filter(target =>
        (!target.finish || target.finish === finish) && (!target.englishOnly || item.language.toLowerCase() === "en"));
      if (!applicable.length) continue;
      const reasons = publicWishlistCategories.flatMap(({ value, label }) => {
        const quantity = applicable.reduce((sum, target) => sum + (target.category === value ? target.quantity : 0), 0);
        return quantity ? [{ label, quantity }] : [];
      });
      // A copy can satisfy multiple wishes. Count the free copies only once.
      const key = JSON.stringify([item.cardId, finish, reasons]);
      const prior = results.get(key);
      if (prior) prior.available += free;
      else results.set(key, {
        inventoryPath: mine ? "/inventory" : publicInventoryLink(supplier.username),
        ...item.card, finish, available: free, reasons,
        member: mine ? requester.username : supplier.publicDisplayName || supplier.displayName,
      });
    }
  }
  return [...results.values()];
}

export function getWishlistMatches(db: PrismaClient, viewerId: string, direction: "want" | "have") {
  return db.$transaction(async tx => {
    const viewer = await tx.user.findUnique({ where: { id: viewerId, isActive: true }, select: memberSelect });
    if (!viewer || (direction === "have" && !viewer.playerId)) return [];
    // Wishes belong to accounts, stock to players. An unlinked account can
    // still share wishes, but cannot supply stock or match itself.
    const otherPlayer = { player: { active: true }, playerId: { not: viewer.playerId } };
    const peers = await tx.user.findMany({
      where: { isActive: true, id: { not: viewerId },
        ...(direction === "want" ? otherPlayer : { OR: [otherPlayer, { playerId: null }] }) },
      select: memberSelect, orderBy: { createdAt: "asc" },
    });
    const matches: WishlistMatch[] = [];
    if (direction === "want") {
      const seen = new Set<string>();
      const own = await targetsFor(tx, viewer, viewer);
      for (const peer of peers) {
        if (!peer.playerId || seen.has(peer.playerId)) continue;
        seen.add(peer.playerId);
        matches.push(...await matchStock(tx, peer, viewer, false, own));
      }
    } else {
      for (const peer of peers) {
        const shared = await targetsFor(tx, peer, viewer);
        matches.push(...await matchStock(tx, viewer, peer, true, shared));
      }
    }
    return matches.sort((a,b) => a.name.localeCompare(b.name) || a.member.localeCompare(b.member)
      || a.setCode.localeCompare(b.setCode) || a.collectorNumber.localeCompare(b.collectorNumber) || a.finish.localeCompare(b.finish));
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, timeout: 30_000 });
}
