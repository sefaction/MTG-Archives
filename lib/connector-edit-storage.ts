import { type Prisma } from "@prisma/client";
import { z } from "zod";
import { MemberInputError } from "./connector-input-error";
import { assertValidLocationName, isDefaultInventoryLocation, normalizeLocationName, updateLocation } from "./inventory-locations";
import { bulkReservations } from "./inventory-reservations";
import { LocationValidationError } from "./location-validation";
import { readScannerCapacitySnapshot } from "./scanner-capacity";
import { readStorageLayout, storageSectionKey, validateStorageLayout } from "./storage-layout";
import { ordinaryStockLocation } from "./trade-inventory";

const capacity = z.number().int().min(1).max(2147483647).nullable();
export const editStorage = z.object({
  kind: z.literal("update_location"),
  locationId: z.string().min(1).max(200),
  name: z.string().trim().min(1).max(100).optional(),
  layout: z.object({
    capacity, sections: z.array(z.object({name: z.string().trim().min(1).max(100), capacity}).strict()).max(100),
  }).strict().optional(),
}).strict();

type Tx = Prisma.TransactionClient;
export async function describeStorage(tx: Tx, ownerPlayerId: string, change: z.infer<typeof editStorage>) {
  const before = await tx.inventoryLocation.findFirst({
    where: {id: change.locationId, ownerPlayerId, kind: "NORMAL", active: true, systemManaged: false, ...ordinaryStockLocation},
  });
  if (!before || (!change.name && !change.layout)) throw new MemberInputError("Choose personal storage and a name or layout.");
  try {
    const name = assertValidLocationName(change.name ?? before.name);
    if (isDefaultInventoryLocation(before) && name !== before.name)
      throw new MemberInputError("The default Unassigned location cannot be renamed.");
    if (await tx.inventoryLocation.findFirst({where: {
      ownerPlayerId, parentLocationId: before.parentLocationId, normalizedName: normalizeLocationName(name), id: {not: before.id},
    }})) throw new MemberInputError("This storage name already exists at this level.");
    const original = readStorageLayout(before.storageLayout, before.type);
    const layout = change.layout ? validateStorageLayout(change.layout) : original;
    const { destination, pendingTotal, totalQuantity, revision } = await readScannerCapacitySnapshot(tx, {
      locationId: before.id, ownerPlayerId, section: null,
    });
    const items = await tx.inventoryItem.findMany({
      where: {locationId: before.id, currentOwnerId: ownerPlayerId, quantity: {gt: 0}},
      select: {id: true, locationSection: true},
    });
    const reservations = await bulkReservations(tx, items.map(row => row.id));
    const references = new Map<string, {stacks: number; reserved: number}>();
    for (const item of items) {
      const key = storageSectionKey(item.locationSection);
      const counts = references.get(key) ?? {stacks: 0, reserved: 0};
      counts.stacks++;
      counts.reserved += reservations.get(item.id) ?? 0;
      references.set(key, counts);
    }
    const sections = destination.sections.map(section => {
      const key = storageSectionKey(section.name);
      const configured = layout.sections.find(row => storageSectionKey(row.name) === key);
      const pending = section.pendingQuantity ?? 0;
      return {name: section.name, occupied: section.quantity, pending, before: section.capacity,
        after: configured?.capacity ?? null, retainedAsCustom: !configured && section.quantity + pending > 0,
        overCapacity: configured?.capacity != null && section.quantity + pending > configured.capacity,
        ...references.get(key) ?? {stacks: 0, reserved: 0}};
    }).sort((a,b) => a.name.localeCompare(b.name));
    return { action: change.kind, locationId: before.id, revision, updatedAt: before.updatedAt.toISOString(),
      before: {name: before.name, layout: original}, after: {name, layout},
      occupied: totalQuantity, pending: pendingTotal, sections,
      overCapacity: layout.capacity !== null && totalQuantity + pendingTotal > layout.capacity,
      policy: "Replace the configured layout. Existing stock and scan labels stay in place, including custom sections. Capacity changes do not move cards." };
  } catch (error) {
    if (error instanceof LocationValidationError) throw new MemberInputError(error.message);
    throw error;
  }
}

export async function applyStorage(tx: Tx, actorId: string, ownerPlayerId: string, summary: Awaited<ReturnType<typeof describeStorage>>) {
  const source = await tx.inventoryLocation.findFirstOrThrow({where: {id: summary.locationId, ownerPlayerId}});
  const saved = await updateLocation(tx, {
    id: source.id, ownerPlayerId, name: summary.after.name, storageLayout: summary.after.layout,
    parentLocationId: source.parentLocationId, description: source.description, type: source.type, visibility: source.visibility,
  });
  await tx.inventoryAuditLog.create({data: {
    changedByUserId: actorId, changeType: "location_updated", beforeJson: summary.before, afterJson: summary.after,
    reason: "Confirmed storage edit for " + saved.id,
  }});
  return {locationId: saved.id, name: saved.name, layout: readStorageLayout(saved.storageLayout, saved.type)};
}
