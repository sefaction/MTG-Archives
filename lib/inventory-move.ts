import { newestAddedAt } from "./inventory-added-at";
import { Prisma } from "@prisma/client";
import { equivalentInventoryConditions } from "./inventory-condition";
import { normalizeLocationSection } from "./inventory-locations";
import { bulkReservations } from "./bulk-cleanup-service";

/**
 * Moves copies of one inventory lot to another location inside the caller's
 * transaction. The source row is locked and re-read here, and copies held by
 * an active trade are never moved: a fully moved lot can be merged into the
 * destination and deleted, which would silently drop the trade's reservation.
 */
export async function moveInventoryQuantityWithinTransaction(
  tx: Prisma.TransactionClient,
  input: {
    inventoryItemId: string;
    toLocationId: string;
    toLocationSection?: string | null;
    quantity: number;
  },
) {
  const toLocationSection = normalizeLocationSection(input.toLocationSection);
  if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
    throw new Error("Quantity must be positive.");
  }
  await tx.$queryRaw`SELECT id FROM "InventoryItem" WHERE id=${input.inventoryItemId} FOR UPDATE`;
  const source = await tx.inventoryItem.findUnique({
    where: { id: input.inventoryItemId },
  });
  if (!source) throw new Error("Inventory item not found.");
  if (source.quantity < input.quantity) {
    throw new Error(
      "Cannot move more cards than this inventory entry contains.",
    );
  }
  const reserved =
    (await bulkReservations(tx, [source.id])).get(source.id) ?? 0;
  if (source.quantity - reserved < input.quantity) {
    throw new Error("Some copies are reserved in an active trade.");
  }
  const matching = await tx.inventoryItem.findFirst({
    where: {
      id: { not: source.id },
      currentOwnerId: source.currentOwnerId,
      cardId: source.cardId,
      originalOpenerId: source.originalOpenerId,
      roundId: source.roundId,
      acquiredFromPullId: source.acquiredFromPullId,
      notes: source.notes,
      sourceType: source.sourceType,
      foil: source.foil,
      foilStatus: source.foilStatus,
      condition: { in: equivalentInventoryConditions(source.condition) },
      language: source.language,
      locationId: input.toLocationId,
      locationSection: toLocationSection,
      quantity: { gt: 0 },
    },
  });
  if (source.quantity === input.quantity) {
    if (matching) {
      await tx.inventoryItem.update({
        where: { id: matching.id },
        data: { quantity: { increment: input.quantity }, addedAt: newestAddedAt(matching.addedAt, source.addedAt) },
      });
      await tx.inventoryItem.delete({ where: { id: source.id } });
      return {
        source,
        destinationInventoryItemId: matching.id,
        auditInventoryItemId: matching.id,
        merged: true,
        sourceAfterQuantity: 0,
        destinationBeforeQuantity: matching.quantity,
        destinationAfterQuantity: matching.quantity + input.quantity,
      };
    }
    await tx.inventoryItem.update({
      where: { id: source.id },
      data: {
        locationId: input.toLocationId,
        locationSection: toLocationSection,
      },
    });
    return {
      source,
      destinationInventoryItemId: source.id,
      auditInventoryItemId: source.id,
      merged: false,
      sourceAfterQuantity: 0,
      destinationBeforeQuantity: 0,
      destinationAfterQuantity: source.quantity,
    };
  }
  await tx.inventoryItem.update({
    where: { id: source.id },
    data: { quantity: { decrement: input.quantity } },
  });
  if (matching) {
    await tx.inventoryItem.update({
      where: { id: matching.id },
      data: { quantity: { increment: input.quantity }, addedAt: newestAddedAt(matching.addedAt, source.addedAt) },
    });
    return {
      source,
      destinationInventoryItemId: matching.id,
      auditInventoryItemId: source.id,
      merged: true,
      sourceAfterQuantity: source.quantity - input.quantity,
      destinationBeforeQuantity: matching.quantity,
      destinationAfterQuantity: matching.quantity + input.quantity,
    };
  }
  const {
    id: _id,
    createdAt: _createdAt,
    updatedAt: _updatedAt,
    ...copy
  } = source;
  const created = await tx.inventoryItem.create({
    data: {
      ...copy,
      quantity: input.quantity,
      locationId: input.toLocationId,
      locationSection: toLocationSection,
    },
  });
  return {
    source,
    destinationInventoryItemId: created.id,
    auditInventoryItemId: created.id,
    merged: false,
    sourceAfterQuantity: source.quantity - input.quantity,
    destinationBeforeQuantity: 0,
    destinationAfterQuantity: input.quantity,
  };
}
