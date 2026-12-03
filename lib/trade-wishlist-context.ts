import { Prisma, type PrismaClient, type TradeStatus } from "@prisma/client";
import { activeTradeStatuses } from "./trade-browse";

export type Wish = {
  id: string; ownerUserId: string; ownerUser: { playerId: string | null };
  cardId: string; card: { name: string }; quantity: number;
  targetOwnerPlayerId: string; targetOwnerPlayer: { displayName: string };
};

export type Transfer = {
  tradeId: string; status: TradeStatus; giver: string; recipient: string;
  cardId: string; name: string; quantity: number; giverName: string;
};

// Read just the identity fields from immutable snapshots. Older trades can
// have header items instead of lines. A modern one-sided gift has no second item.
export function readActiveTransfers(db: Pick<PrismaClient, "$queryRaw">, playerId: string | null) {
  return db.$queryRaw<Transfer[]>`
    SELECT t.id AS "tradeId", t.status, giver.id AS giver, giver."displayName" AS "giverName",
      CASE WHEN x.offered THEN t."receiverPlayerId" ELSE t."proposerPlayerId" END AS recipient,
      c.id AS "cardId", c.name, SUM(x.qty)::int AS quantity
    FROM "Trade" t
    CROSS JOIN LATERAL (
      SELECT l.side = 'PROPOSER' AS offered, l."inventoryItemId" AS item,
        l."snapshotJson"->>'cardId' AS printing, l.quantity AS qty
      FROM "TradeLine" l WHERE l."tradeId" = t.id
      UNION ALL
      SELECT h.offered, h.item, h.printing, 1
      FROM (VALUES (true, t."offeredInventoryItemId", t."offeredSnapshotJson"->>'cardId'),
                   (false, t."requestedInventoryItemId", t."requestedSnapshotJson"->>'cardId')) AS h(offered,item,printing)
      WHERE NOT EXISTS (SELECT 1 FROM "TradeLine" l WHERE l."tradeId" = t.id)
        AND NOT EXISTS (SELECT 1 FROM "TradeDeckBundle" b WHERE b."tradeId" = t.id)
    ) x
    LEFT JOIN "InventoryItem" i ON i.id = x.item
    JOIN "Card" c ON c.id = COALESCE(x.printing, i."cardId")
    JOIN "Player" giver ON giver.id = CASE WHEN x.offered THEN t."proposerPlayerId" ELSE t."receiverPlayerId" END
    WHERE (t."proposerPlayerId" = ${playerId} OR t."receiverPlayerId" = ${playerId})
      AND t.status IN (${Prisma.join(activeTradeStatuses.map(status => Prisma.sql`${status}::"TradeStatus"`))})
    GROUP BY t.id, giver.id, x.offered, c.id
    ORDER BY t."proposedAt" DESC, t.id, c.name`;
}

export const wishSelect = {
  id: true, quantity: true, ownerUserId: true, ownerUser: { select: { playerId: true } },
  cardId: true, card: { select: { name: true } }, targetOwnerPlayerId: true,
  targetOwnerPlayer: { select: { displayName: true } },
} as const;

export function tradeWishlistContext(wishes: Wish[], transfers: Transfer[], userId: string, playerId: string | null) {
  const byPrinting = new Map<string, Transfer[]>();
  const incoming = new Map<string, Transfer[]>();
  const sources = new Map<string, Map<string, string>>();
  const key = (recipient: string | null, giver: string, card: string) => JSON.stringify([recipient, giver, card]);
  const nameKey = (name: string) => name.trim().toLowerCase();
  for (const transfer of transfers) {
    const k = key(transfer.recipient, transfer.giver, transfer.cardId);
    const group = byPrinting.get(k) ?? [];
    group.push(transfer);
    byPrinting.set(k, group);
    if (transfer.recipient === playerId) {
      const name = nameKey(transfer.name);
      const matches = incoming.get(name) ?? [];
      matches.push(transfer);
      incoming.set(name, matches);
    }
  }
  const remaining = new Map<string, number>();
  for (const wish of wishes) {
    const exact = byPrinting.get(key(wish.ownerUser.playerId, wish.targetOwnerPlayerId, wish.cardId)) ?? [];
    const accepted = exact.reduce((sum, t) => sum + (t.status === "PROPOSED" ? 0 : t.quantity), 0);
    const left = Math.max(0, wish.quantity - accepted);
    remaining.set(wish.id, left);
    if (left && wish.ownerUserId === userId) {
      const name = nameKey(wish.card.name);
      const owners = sources.get(name) ?? new Map<string, string>();
      owners.set(wish.targetOwnerPlayerId, wish.targetOwnerPlayer.displayName);
      sources.set(name, owners);
    }
  }
  function otherSources(name: string, giver: string) {
    return Array.from(sources.get(nameKey(name)) ?? [])
      .filter(([id]) => id !== giver).map(([id, label]) => ({ id, label }))
      .sort((a,b) => a.label.localeCompare(b.label));
  }
  function forWish(wish: Wish) {
    const mine = wish.ownerUserId === userId;
    const matches = mine ? incoming.get(nameKey(wish.card.name)) :
      byPrinting.get(key(wish.ownerUser.playerId, wish.targetOwnerPlayerId, wish.cardId));
    return { remaining: remaining.get(wish.id) ?? 0,
      transfers: matches ?? [], otherSources: mine ? otherSources(wish.card.name, wish.targetOwnerPlayerId) : [] };
  }
  return { remaining, forWish, otherSources };
}
