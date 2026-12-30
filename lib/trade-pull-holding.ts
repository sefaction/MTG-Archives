import { newestAddedAt } from "./inventory-added-at";
import { InventoryLocationKind, Prisma } from "@prisma/client";
import { storageSectionKey } from "./storage-layout";
import { claimPutBackSpot, loadPutBackPlaces, recommendPutBack } from "./trade-put-back";
import { ensureTradeHoldingLocation } from "./trade-holding-locations";
import { ENDED_TRADE_STATUSES, PULLABLE_TRADE_STATUSES, viewerSide } from "./trade-pull";

/**
 * Pulling a trade line moves its copies into the giver's Trade outgoing
 * location (#1401). The line is pointed at the held lot, so its reservation and
 * the exchange follow the copies; the origin is remembered for put back.
 *
 * A pull is all copies of the line: the line can only point at one lot.
 */

type Actor = { userId: string; playerId: string };
export class TradePullError extends Error {}

async function lockLine(tx: Prisma.TransactionClient, tradeLineId: string, actor: Actor) {
  const ref = await tx.tradeLine.findUnique({ where: { id: tradeLineId }, select: { tradeId: true } });
  if (!ref) throw new TradePullError("That card is not on your side of the trade.");
  // Same lock order as trade completion: the trade row, then inventory rows.
  await tx.$queryRaw`SELECT "id" FROM "Trade" WHERE "id" = ${ref.tradeId} FOR UPDATE`;
  const line = await tx.tradeLine.findUnique({
    where: { id: tradeLineId },
    include: {
      pullProgress: true,
      trade: { select: { id: true, status: true, proposerPlayerId: true, receiverPlayerId: true } },
    },
  });
  if (!line || line.deckBundleId || viewerSide(line.trade, actor.playerId) !== line.side)
    throw new TradePullError("That card is not on your side of the trade.");
  // A completed exchange removes the lot, so check the trade's state first.
  if (!PULLABLE_TRADE_STATUSES.includes(line.trade.status) && !ENDED_TRADE_STATUSES.includes(line.trade.status))
    throw new TradePullError("This trade's cards have already changed hands.");
  if (!line.inventoryItemId) throw new TradePullError("This card is no longer in your inventory.");
  return { ...line, inventoryItemId: line.inventoryItemId };
}

async function lockItems(tx: Prisma.TransactionClient, ids: string[]) {
  const sorted = [...new Set(ids)].sort();
  await tx.$queryRaw`SELECT "id" FROM "InventoryItem" WHERE "id" IN (${Prisma.join(sorted)}) ORDER BY "id" FOR UPDATE`;
  return tx.inventoryItem.findMany({ where: { id: { in: sorted } }, include: { location: { select: { kind: true, name: true } } } });
}

function snapshot(item: { id: string; quantity: number; locationId: string | null; locationSection: string | null }) {
  return { inventoryItemId: item.id, quantity: item.quantity, locationId: item.locationId, locationSection: item.locationSection };
}

/** Move a pulled line's copies into Trade outgoing. Pulling twice changes nothing. */
export async function pullTradeLineIntoHolding(tx: Prisma.TransactionClient, tradeLineId: string, actor: Actor) {
  const line = await lockLine(tx, tradeLineId, actor);
  if (!PULLABLE_TRADE_STATUSES.includes(line.trade.status))
    throw new TradePullError("This trade is no longer waiting for an exchange.");
  const [item] = await lockItems(tx, [line.inventoryItemId]);
  if (!item) throw new TradePullError("This card is no longer in your inventory.");
  if (item.location?.kind === InventoryLocationKind.TRADE_OUTGOING) return { heldItemId: item.id, moved: 0 };
  if (item.currentOwnerId !== actor.playerId) throw new TradePullError("This card is no longer in your inventory.");
  if (item.quantity < line.quantity) throw new TradePullError(`Only ${item.quantity} of this card are left in that stack.`);
  const holding = await ensureTradeHoldingLocation(tx, actor.playerId, InventoryLocationKind.TRADE_OUTGOING);
  let heldItemId = item.id;
  if (item.quantity === line.quantity) {
    await tx.inventoryItem.update({ where: { id: item.id }, data: { locationId: holding.id, locationSection: null } });
  } else {
    // Split the stack: the rest stays where it is, with any other trade's hold.
    const { id, createdAt, updatedAt, location, locationSectionKey, ...data } = item;
    await tx.inventoryItem.update({ where: { id }, data: { quantity: { decrement: line.quantity } } });
    const held = await tx.inventoryItem.create({
      data: { ...data, quantity: line.quantity, locationId: holding.id, locationSection: null },
    });
    heldItemId = held.id;
    await tx.tradeLine.update({ where: { id: line.id }, data: { inventoryItemId: held.id } });
  }
  const origin = { originItemId: item.id, originLocationId: item.locationId, originSection: item.locationSection };
  await tx.tradePullProgress.upsert({
    where: { tradeLineId: line.id },
    create: { tradeLineId: line.id, pulledQuantity: line.quantity, updatedByUserId: actor.userId, ...origin },
    update: { pulledQuantity: line.quantity, updatedByUserId: actor.userId, ...origin },
  });
  const after = { inventoryItemId: heldItemId, quantity: line.quantity, locationId: holding.id, locationSection: null };
  await tx.inventoryAuditLog.createMany({
    data: [...new Set([item.id, heldItemId])].map(inventoryItemId => ({
      inventoryItemId, tradeId: line.tradeId, changedByUserId: actor.userId, changeType: "trade_pulled",
      beforeJson: snapshot(item), afterJson: { ...after, quantityMoved: line.quantity, sourceRemaining: item.quantity - line.quantity,
        sourceLocationName: item.location?.name ?? "Unassigned", destinationLocationName: holding.name },
      reason: "Pulled for a trade.",
    })),
  });
  return { heldItemId, moved: line.quantity };
}

/**
 * Put a pulled line's copies back (#1401). Without a chosen spot they go to the
 * recommended one: the original location and section when still legal with
 * room (merging into the original stack if it is still there), else the next
 * open space. Room is checked again under the location lock. Allowed while the
 * trade waits for its exchange and after it ends unexchanged.
 */
export async function putBackTradeLine(tx: Prisma.TransactionClient, tradeLineId: string, actor: Actor,
  chosen?: { locationId: string; section: string | null }) {
  const line = await lockLine(tx, tradeLineId, actor);
  const progress = line.pullProgress;
  const originItemId = progress?.originItemId && progress.originItemId !== line.inventoryItemId ? progress.originItemId : null;
  const items = await lockItems(tx, [line.inventoryItemId, ...(originItemId ? [originItemId] : [])]);
  const held = items.find(item => item.id === line.inventoryItemId);
  if (!held || held.location?.kind !== InventoryLocationKind.TRADE_OUTGOING || held.currentOwnerId !== actor.playerId) {
    // Nothing is held (a checklist tick from before #1401): just clear it.
    await tx.tradePullProgress.deleteMany({ where: { tradeLineId: line.id } });
    return { destination: null, reason: null };
  }
  const spot = chosen
    ? { ...chosen, reason: "chosen" as const }
    : recommendPutBack(await loadPutBackPlaces(tx, actor.playerId),
      { locationId: progress?.originLocationId ?? null, section: progress?.originSection ?? null }, held.quantity);
  const claimed = await claimPutBackSpot(tx, actor.playerId, spot, held.quantity);
  const origin = items.find(item => item.id === originItemId);
  const mergeable = origin && origin.currentOwnerId === held.currentOwnerId && origin.cardId === held.cardId
    && origin.foilStatus === held.foilStatus && origin.foil === held.foil && origin.condition === held.condition
    && origin.language === held.language && origin.locationId === claimed.locationId
    && storageSectionKey(origin.locationSection) === storageSectionKey(claimed.section);
  let resultItemId = held.id;
  let after: Record<string, unknown>;
  if (origin && mergeable) {
    await tx.inventoryItem.update({ where: { id: origin.id }, data: { quantity: { increment: held.quantity }, addedAt: newestAddedAt(origin.addedAt, held.addedAt) } });
    await tx.tradeLine.update({ where: { id: line.id }, data: { inventoryItemId: origin.id } });
    // Any other lines on the held lot (none expected) follow the copies too.
    await tx.tradeLine.updateMany({ where: { inventoryItemId: held.id }, data: { inventoryItemId: origin.id } });
    await tx.inventoryItem.delete({ where: { id: held.id } });
    resultItemId = origin.id;
    after = { ...snapshot(origin), quantity: origin.quantity + held.quantity, mergedInto: origin.id };
  } else {
    await tx.inventoryItem.update({ where: { id: held.id }, data: { locationId: claimed.locationId, locationSection: claimed.section } });
    after = { ...snapshot(held), locationId: claimed.locationId, locationSection: claimed.section };
  }
  await tx.tradePullProgress.deleteMany({ where: { tradeLineId: line.id } });
  await tx.inventoryAuditLog.create({
    data: {
      inventoryItemId: resultItemId, tradeId: line.tradeId, changedByUserId: actor.userId, changeType: "trade_put_back",
      beforeJson: snapshot(held),
      afterJson: { ...after, quantityMoved: held.quantity, sourceLocationName: held.location?.name ?? "Trade outgoing",
        destinationLocationName: claimed.label, putBackReason: spot.reason } as Prisma.InputJsonObject,
      reason: spot.reason === "original" ? "Put back from a trade." : `Put back from a trade into ${claimed.label}.`,
    },
  });
  return { destination: claimed.label, reason: spot.reason };
}
