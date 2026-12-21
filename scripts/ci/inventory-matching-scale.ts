import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { parseInventoryFilters, singleInventoryLocationId, buildInventoryWhereFromFilters } from "../../lib/inventory-filters";
import { bulkDeleteInventoryItems } from "../../lib/inventory-locations";
import { moveInventoryStorageBatch } from "../../lib/inventory-storage-move";
import { prepareDeletedLotsUndo, latestDeletedLot } from "../../lib/inventory-delete-undo";

// Called only by the isolated stack fixture, whose owner starts with six copies.
export async function matchingScale(db: PrismaClient, owner: string, destinationLocationId: string) {
  const prefix = owner + "-scale-";
  const ids = Array.from({ length: 20002 }, (_, n) => prefix + (n + 1));
  try {
    await db.$executeRaw`INSERT INTO "Card" (id,name,"setCode","collectorNumber",rarity,"typeLine",prices)
      SELECT ${prefix} || n, 'Fixture ' || n, 'tst', n::text, 'common', 'Artifact',
        jsonb_build_object('usd', CASE WHEN n=20002 THEN '0.01' ELSE '3.00' END)
      FROM generate_series(1,20002) n`;
    await db.$executeRaw`INSERT INTO "InventoryItem" (id,"cardId","currentOwnerId",quantity,condition,"updatedAt")
      SELECT ${prefix} || n, ${prefix} || n, ${owner}, 7 + (n <= 9980)::int, 'NM', now()
      FROM generate_series(1,20002) n`;
    assert.equal((await db.inventoryItem.aggregate({ where: { currentOwnerId: owner }, _sum: { quantity: true } }))._sum.quantity, 150000);
    const filters = parseInventoryFilters({ priceMin: "1", locationId: "unassigned" });
    assert.equal(singleInventoryLocationId(filters), undefined);
    const where = { ...buildInventoryWhereFromFilters(filters, { playerId: owner }), cardId: { in: ids } };
    const common = { actorUserId: owner, allowedOwnerId: owner, skipProtectedStacks: true };
    const t = Date.now();
    const moved = await moveInventoryStorageBatch(db, { ...common, where, matchingFilters: filters, destinationLocationId, offerUndo: true });
    assert.equal(moved.movedEntries, 20001);
    assert.equal(moved.movedCards, 149987);
    assert.equal(await db.storageMoveUndoLine.count({ where: { receipt: { actorUserId: owner } } }), 20001);
    console.log("Matching move of 20,001 stacks at 150,000 copies with one undo receipt (ms)", Date.now() - t);

    // Delete only the unassigned printing and verify a later multi-page delete.
    const unassigned = parseInventoryFilters({ locationId: "unassigned" });
    const removed = await bulkDeleteInventoryItems(db, { ...common, where, matchingFilters: unassigned, scope: "matching" });
    assert.equal(removed.deletedCards, 7);
    const deleted = await bulkDeleteInventoryItems(db, { ...common, scope: "matching", matchingFilters: parseInventoryFilters({}),
      where: { cardId: { in: ids.slice(0, 1001) } }, prepareRemovalUndo: prepareDeletedLotsUndo });
    assert.equal(deleted.deletedEntries, 1001);
    assert.equal((await latestDeletedLot(db, owner, owner)).stackCount, 1001);
  } finally {
    await db.inventoryItem.deleteMany({ where: { currentOwnerId: owner, id: { startsWith: prefix } } });
    await db.card.deleteMany({ where: { id: { startsWith: prefix } } });
  }
}
