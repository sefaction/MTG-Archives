import type { Prisma, PrismaClient } from "@prisma/client";
import { ordinaryTradeStock } from "./trade-inventory";
import { parseMatchRequests } from "./wishlist-match-requests";

/** Most copies one prefill link can place on each side of the trade desk. */
export const TRADE_PREFILL_LIMIT = 50;

/** "id:qty,id:qty" for the trade desk's offer and request parameters. */
export function tradePrefillParam(lines: { inventoryItemId: string; quantity: number }[]) {
  return lines.slice(0, TRADE_PREFILL_LIMIT).map(line => `${line.inventoryItemId}:${line.quantity}`).join(",");
}

export function parseTradePrefill(value: string | string[] | undefined) {
  const parts = (Array.isArray(value) ? value : [value ?? ""]).flatMap(entry => entry.split(","));
  return parseMatchRequests(parts).slice(0, TRADE_PREFILL_LIMIT);
}

const include = { card: true, location: true } satisfies Prisma.InventoryItemInclude;

/** Copies the owner can still trade, in link order, with quantities clamped to the copy. */
export async function readTradePrefill(db: PrismaClient, ownerPlayerId: string, value: string | string[] | undefined) {
  const lines = parseTradePrefill(value);
  if (!ownerPlayerId || !lines.length) return [];
  const items = await db.inventoryItem.findMany({
    where: { id: { in: lines.map(line => line.inventoryItemId) }, currentOwnerId: ownerPlayerId, ...ordinaryTradeStock,
      quantity: { gt: 0 }, OR: [{ locationId: null }, { location: { kind: "NORMAL" } }] },
    include,
  });
  const byId = new Map(items.map(item => [item.id, item]));
  return lines.flatMap(line => {
    const item = byId.get(line.inventoryItemId);
    return item ? [{ item, quantity: Math.min(line.quantity, item.quantity) }] : [];
  });
}
