import { randomUUID } from "node:crypto";
import { Prisma, Visibility, type PrismaClient } from "@prisma/client";

/**
 * Trade holding locations (#1401). Every owner has at most one of each, created
 * on demand. Trade outgoing holds copies pulled for an accepted trade; Trade
 * received holds copies from a completed trade until they are put away.
 *
 * They are system-managed root locations with a reserved normalized name, so the
 * existing root-name unique index keeps them unique per owner. They never appear
 * in the Locations tree or as a destination, and their copies are not free stock.
 */
export { isHeldLocationKind, isTradeHoldingKind, tradeHoldingKinds, tradeHoldingName, type TradeHoldingKind } from "./location-kinds";
import { tradeHoldingKinds, type TradeHoldingKind } from "./location-kinds";

const holding: Record<TradeHoldingKind, { name: string; normalizedName: string; description: string }> = {
  TRADE_OUTGOING: {
    name: "Trade outgoing",
    normalizedName: "system:trade-outgoing",
    description: "Cards pulled from storage for an accepted trade.",
  },
  TRADE_RECEIVED: {
    name: "Trade received",
    normalizedName: "system:trade-received",
    description: "Cards received in a completed trade, waiting to be put away.",
  },
};

/** Prisma filter for inventory whose location (if any) is not a trade holding location. */
export const outsideTradeHolding = {
  NOT: { location: { kind: { in: [...tradeHoldingKinds] } } },
} satisfies Prisma.InventoryItemWhereInput;

type Db = PrismaClient | Prisma.TransactionClient;

/** Returns the owner's holding location of this kind, creating it if needed.
 * Safe under concurrency: the insert never fails on a race, and the read after
 * it sees whichever row won.
 */
export async function ensureTradeHoldingLocation(db: Db, ownerPlayerId: string, kind: TradeHoldingKind) {
  const find = () => db.inventoryLocation.findFirst({ where: { ownerPlayerId, kind } });
  const existing = await find();
  if (existing) return existing;
  const spec = holding[kind];
  await db.$executeRaw`
    INSERT INTO "InventoryLocation"
      (id, "ownerPlayerId", name, "normalizedName", description, type, kind, "systemManaged", active, visibility, "updatedAt")
    VALUES (${randomUUID()}, ${ownerPlayerId}, ${spec.name}, ${spec.normalizedName}, ${spec.description},
      ${spec.name}, ${kind}::"InventoryLocationKind", true, true, ${Visibility.INHERIT}::"Visibility", now())
    ON CONFLICT DO NOTHING`;
  const created = await find();
  if (!created)
    throw new Error(`${spec.name} could not be created: a location named "${spec.normalizedName}" already exists.`);
  return created;
}
