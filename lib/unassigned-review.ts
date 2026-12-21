import type { InventoryLocation, Prisma, PrismaClient } from "@prisma/client";
import { ensureDefaultLocation, isDefaultInventoryLocation } from "./inventory-locations";
import { moveInventoryStorageInTransaction } from "./inventory-storage-move";
import { activeInventoryTradeStatuses, reservedInventoryStackIds } from "./inventory-reserved-stacks";
import { LocationValidationError } from "./location-validation";
import { lockLocationForEdit } from "./location-parent-undo";

type Tx = Prisma.TransactionClient;
type Candidate = Pick<InventoryLocation, "id" | "ownerPlayerId" | "parentLocationId" | "normalizedName" |
  "description" | "type" | "active" | "kind" | "systemManaged" | "updatedAt" | "capacityRevision">;

export function defaultReviewStamp(row: Candidate) {
  return JSON.stringify([row.id, row.updatedAt.toISOString(), row.capacityRevision]);
}

// Earlier releases allowed changing the default's name, type and description
// together. The edit audit can still establish its original identity.
export async function formerDefaults(db: Pick<PrismaClient, "$queryRaw">) {
  const rows = await db.$queryRaw<{ id: string }[]>`SELECT DISTINCT "beforeJson"->>'id' AS id
    FROM "InventoryAuditLog" WHERE "changeType" IN ('location_updated', 'location_deactivated')
    AND "beforeJson"->>'normalizedName' = 'unassigned'
    AND "beforeJson"->>'parentLocationId' IS NULL AND "beforeJson"->>'id' IS NOT NULL`;
  return new Set(rows.map(row => row.id));
}

export function defaultCandidates<T extends Candidate>(rows: T[], former: Set<string>, ownerId: string) {
  const mine = rows.filter(row => row.ownerPlayerId === ownerId && row.kind === "NORMAL" && !row.systemManaged);
  return {
    current: mine.find(isDefaultInventoryLocation),
    possible: mine.filter(row => !isDefaultInventoryLocation(row) && (
      row.id === "loc_" + ownerId.replaceAll("-", "_") + "_unassigned" ||
      row.type?.trim().toLowerCase() === "unassigned" || former.has(row.id) ||
      row.description === "Default location for inventory without a known physical location."
    )),
  };
}

type Review = { actorId: string; admin: boolean; ownerId: string; targetStamp: string; sourceStamp: string; sourceId: string };

export async function repairDefault(tx: Tx, input: Review) {
  const { actorId, admin, ownerId, sourceId, targetStamp, sourceStamp } = input;
  const fail = (message: string) => new LocationValidationError(message);
  if (!admin || !(await tx.user.findFirst({ where: { id: actorId, role: "ADMIN", isActive: true, forcePasswordChange: false } })))
    throw fail("Activate Admin mode to review storage defaults.");
  const access = { user: { id: actorId }, playerId: null, admin: true };
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${ownerId}, 1167))`;
  const rows = await tx.inventoryLocation.findMany({ where: { ownerPlayerId: ownerId } });
  const { current, possible } = defaultCandidates(rows, await formerDefaults(tx), ownerId);
  const changed = "Storage changed. Refresh the report and review it again.";
  if (!targetStamp && !sourceId && !current) {
    const created = await ensureDefaultLocation(tx, ownerId);
    await tx.inventoryAuditLog.create({ data: { changedByUserId: actorId, changeType: "location_created",
      beforeJson: {}, afterJson: created as unknown as Prisma.InputJsonObject, reason: "Restore missing Unassigned location." } });
    return "Created Unassigned.";
  }
  if (!current || !current.active || !possible.some(row => row.id === sourceId)) throw fail(changed);
  const source = await lockLocationForEdit(tx, sourceId, access);
  const target = await lockLocationForEdit(tx, current.id, access);
  if (defaultReviewStamp(source) !== sourceStamp || defaultReviewStamp(target) !== targetStamp) throw fail(changed);
  if (source.parentLocationId || source.isBulk || target.isBulk || source.deckId || target.deckId ||
      rows.some(row => row.parentLocationId === sourceId) ||
      await tx.commanderLeagueLocation.count({ where: { locationId: { in: [sourceId, target.id] } } }))
    throw fail("Only independent, ordinary storage without sub-locations can be merged.");
  if (source.visibility !== target.visibility || (!source.active && target.visibility !== "PRIVATE"))
    throw fail("Review visibility first. Both locations need matching visibility and an inactive source requires private storage.");
  if (await tx.trade.count({ where: { status: { in: activeInventoryTradeStatuses },
      OR: [{ proposerDestinationLocationId: sourceId }, { receiverDestinationLocationId: sourceId }] } }) ||
      await tx.acquisitionSession.count({ where: { locationId: sourceId, deletedAt: null,
        OR: [{ phase: { notIn: ["COMPLETE", "CANCELLED"] } },
          { run: { candidates: { some: { ignored: false, receipt: null } } } }] } }))
    throw fail("Finish or redirect open trades and scans before merging.");
  const lots = await tx.inventoryItem.findMany({ where: { locationId: sourceId, quantity: { gt: 0 } },
    select: { id: true, locationSection: true, currentOwnerId: true, seasonCopy: { select: { id: true } } } });
  if (lots.some(lot => lot.currentOwnerId !== ownerId || lot.seasonCopy) ||
      (await reservedInventoryStackIds(tx, lots.map(lot => lot.id))).size)
    throw fail("This storage contains protected or reserved cards. Resolve those before merging.");
  if (!lots.length && !source.active) throw fail(changed);
  const sections = new Map<string | null, string[]>();
  for (const lot of lots) {
    const ids = sections.get(lot.locationSection) ?? [];
    ids.push(lot.id);
    sections.set(lot.locationSection, ids);
  }
  let copies = 0;
  for (const [section, ids] of sections) {
    for (let i = 0; i < ids.length; i += 1000) {
      const moved = await moveInventoryStorageInTransaction(tx, { actorUserId: actorId, allowedOwnerId: ownerId,
        itemIds: ids.slice(i, i + 1000), sourceLocationId: sourceId, destinationLocationId: target.id,
        destinationLocationSection: section, reason: "Merge a former Unassigned location." });
      copies += moved.movedCards;
    }
  }
  // Retain the old row and all historical references.
  await tx.inventoryLocation.update({ where: { id: sourceId }, data: { active: false } });
  await tx.inventoryAuditLog.create({ data: { changedByUserId: actorId, changeType: "unassigned_merged",
    beforeJson: source as unknown as Prisma.InputJsonObject, afterJson: { sourceId, active: false, targetId: target.id, copies },
    reason: "Merge a former Unassigned location." } });
  return `Moved ${copies} copies to Unassigned and retired ${source.name}.`;
}
