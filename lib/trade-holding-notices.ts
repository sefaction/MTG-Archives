import type { Prisma, PrismaClient } from "@prisma/client";
import { ENDED_TRADE_STATUSES, PULLABLE_TRADE_STATUSES } from "./trade-pull";

type Db = PrismaClient | Prisma.TransactionClient;

/**
 * What the member's trade holding locations need (#1401): copies received in
 * trades waiting to be put away, and copies pulled for trades that ended and
 * should go back. Both are zero once the locations are empty.
 */
export async function readTradeHoldingNotices(db: Db, playerId: string | null | undefined) {
  if (!playerId) return { received: 0, receivedLocationId: null, putBack: 0 };
  const [received, putBack] = await Promise.all([
    db.inventoryItem.groupBy({ by: ["locationId"],
      where: { currentOwnerId: playerId, quantity: { gt: 0 }, location: { kind: "TRADE_RECEIVED", ownerPlayerId: playerId } },
      _sum: { quantity: true } }),
    db.inventoryItem.aggregate({
      where: { currentOwnerId: playerId, quantity: { gt: 0 }, location: { kind: "TRADE_OUTGOING", ownerPlayerId: playerId },
        tradeLines: { some: { trade: { status: { in: ENDED_TRADE_STATUSES } } },
          none: { trade: { status: { in: PULLABLE_TRADE_STATUSES } } } } },
      _sum: { quantity: true } }),
  ]);
  return {
    received: received.reduce((sum, row) => sum + (row._sum.quantity ?? 0), 0),
    receivedLocationId: received[0]?.locationId ?? null,
    putBack: putBack._sum.quantity ?? 0,
  };
}
