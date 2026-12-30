import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { Prisma, PrismaClient } from "@prisma/client";
import { returnCommittedInventoryFromDeck } from "../../lib/deck-inventory";
import { bulkMoveInventoryToLocation, moveInventoryQuantityBetweenLocations, splitInventoryStack } from "../../lib/inventory-locations";
import { recordManualAdd, undoManualAdd } from "../../lib/inventory-quick-add";
import { moveInventoryStorageBatch } from "../../lib/inventory-storage-move";

// "Date added" must follow the cards: only a real addition may make them look new.
assert(["localhost", "127.0.0.1"].includes(new URL(process.env.DATABASE_URL ?? "").hostname), "Use a local test database");
const db = new PrismaClient(), id = "added-" + randomUUID();
const old = new Date("2026-06-06T12:00:00Z"), later = new Date("2026-08-01T12:00:00Z");
const start = new Date(Date.now() - 1000);
const actor = { id, playerId: id };

async function main() {
  await db.player.create({ data: { id, name: id, displayName: id } });
  await db.user.create({ data: { id, username: id, displayName: id, playerId: id, passwordHash: "fixture" } });
  const card = await db.card.create({ data: { id, name: "Added Squirrel", typeLine: "Creature", setCode: "tst", collectorNumber: id, rarity: "common" } });
  const place = (name: string, extra = {}) => db.inventoryLocation.create({ data: { name, normalizedName: id + name, ownerPlayerId: id, ...extra } });
  const box = await place("Box"), shelf = await place("Shelf"), drawer = await place("Drawer");
  const stack = (locationId: string, addedAt: Date, quantity = 4, extra = {}) => db.inventoryItem.create({ data: {
    currentOwnerId: id, originalOpenerId: id, cardId: card.id, condition: "NM", sourceType: "MANUAL", quantity, locationId, addedAt, createdAt: addedAt, ...extra } });
  const clear = async () => { await db.inventoryAuditLog.deleteMany({ where: { changedByUserId: id } }); await db.inventoryItem.deleteMany({ where: { currentOwnerId: id } }); };
  const at = async (where: Prisma.InventoryItemWhereInput) => (await db.inventoryItem.findFirstOrThrow({ where: { currentOwnerId: id, quantity: { gt: 0 }, ...where } })).addedAt;

  // Adding to an old stack makes it recent, and undoing that puts the old date back.
  const kept = await stack(box.id, old);
  const requestId = randomUUID();
  await recordManualAdd(db, actor, { requestId, cardId: card.id, locationId: box.id, quantity: 1 });
  assert(await at({ id: kept.id }) >= start, "an addition is recent");
  await undoManualAdd(db, actor, requestId);
  assert.deepEqual(await at({ id: kept.id }), old, "an undone addition is not");

  // Part of a stack keeps its date when it moves, is split off, or is moved in a batch.
  await moveInventoryQuantityBetweenLocations(db, { inventoryItemId: kept.id, destinationLocationId: shelf.id, quantity: 1, actorUserId: id });
  assert.deepEqual(await at({ locationId: shelf.id }), old, "a moved copy");
  await moveInventoryStorageBatch(db, { actorUserId: id, allowedOwnerId: id, itemIds: [kept.id], destinationLocationId: drawer.id, quantityLimit: 1 } as never);
  assert.deepEqual(await at({ locationId: drawer.id }), old, "a batch-moved copy");
  const now = await db.inventoryItem.findUniqueOrThrow({ where: { id: kept.id } });
  await splitInventoryStack(db, { inventoryItemId: kept.id, actorUserId: id, expectedQuantity: now.quantity, expectedUpdatedAt: now.updatedAt,
    target: { cardId: card.id, locationId: box.id, quantity: 1, foilStatus: "NONFOIL", condition: "LP", language: "EN" } });
  assert.deepEqual(await at({ condition: { not: "NM" }, locationId: box.id }), old, "a split-off copy");

  // Combining stacks keeps the newer date whichever way they are combined.
  for (const [from, into] of [[old, later], [later, old]]) {
    await clear();
    const source = await stack(box.id, from), target = await stack(shelf.id, into);
    await moveInventoryQuantityBetweenLocations(db, { inventoryItemId: source.id, destinationLocationId: shelf.id, quantity: 4, actorUserId: id });
    assert.deepEqual(await at({ id: target.id }), later, "one stack merged");
    await clear();
    const many = [await stack(box.id, from), await stack(drawer.id, old)], wide = await stack(shelf.id, into);
    await bulkMoveInventoryToLocation(db, { actorUserId: id, itemIds: many.map(row => row.id), destinationLocationId: shelf.id, allowedOwnerId: id });
    assert.deepEqual(await at({ id: wide.id }), later, "several stacks merged");
    assert.equal(await db.inventoryItem.count({ where: { currentOwnerId: id } }), 1);
  }

  // Taking part of a stack back out of a deck.
  await clear();
  const deck = await db.deck.create({ data: { ownerUserId: id, name: id } });
  const deckBox = await place("Deck", { kind: "DECK", deckId: deck.id, systemManaged: true, type: "Deck" });
  await stack(deckBox.id, old, 3);
  await returnCommittedInventoryFromDeck(db, { actorUserId: id, ownerPlayerId: id, deckId: deck.id, deckName: id, destinationLocationId: box.id, mode: "returned_from_deck", maxQuantity: 1 });
  assert.deepEqual(await at({ locationId: box.id }), old, "a copy returned from a deck");

  // The one-time fill for stacks from before the date existed.
  await clear();
  const log = (inventoryItemId: string, changeType: string, createdAt: Date, beforeJson: object, afterJson: object) =>
    db.inventoryAuditLog.create({ data: { inventoryItemId, changeType, createdAt, beforeJson, afterJson, changedByUserId: id } });
  const day = (n: number) => new Date(Date.UTC(2026, 6, n));
  const plain = await stack(box.id, day(1)), topped = await stack(shelf.id, day(1)), undone = await stack(drawer.id, day(1));
  await log(plain.id, "bulk_location_move", day(9), {}, {});
  await log(topped.id, "inventory_added", day(5), {}, {});
  const mistake = await log(undone.id, "inventory_added", day(5), {}, {});
  await log(undone.id, "quantity_adjusted", day(6), {}, { undoOfAuditId: mistake.id });
  const child = await stack(deckBox.id, day(7), 1), grandchild = await stack(box.id, day(8), 1), later2 = await stack(box.id, day(3), 1);
  await log(child.id, "committed_to_deck", day(7), { inventoryItemId: topped.id }, {});
  await log(grandchild.id, "returned_from_deck", day(8), { createdFromDeckInventoryItemId: child.id }, {});
  // Split before the addition on the fifth, so it keeps the first.
  await log(later2.id, "storage_batch_move_received", day(3), {}, { sourceInventoryItemId: topped.id });
  const traded = await stack(box.id, day(9), 1);
  await log(traded.id, "trade_completed", day(9), { inventoryItemId: plain.id }, {});
  const sql = readFileSync("prisma/migrations/20261230200000_inventory_added_at/migration.sql", "utf8").replace(/^--.*$/gm, "");
  const steps = sql.split(";").map(step => step.trim()).filter(step => step && !step.startsWith("ALTER TABLE"));
  assert.equal(steps.length, 7);
  await db.$transaction(async tx => { for (const step of steps) await tx.$executeRawUnsafe(step); }, { timeout: 60_000 });
  const filled = async (row: { id: string }) => (await at({ id: row.id })).getUTCDate();
  assert.deepEqual([await filled(plain), await filled(topped), await filled(undone), await filled(child), await filled(grandchild), await filled(later2), await filled(traded)],
    [1, 5, 1, 5, 5, 1, 9]);
  console.log("PASS date added: additions are recent; moves, splits, merges, deck returns, undo and the one-time fill keep the right date");
}

async function cleanup() {
  await db.inventoryAuditLog.deleteMany({ where: { changedByUserId: id } });
  await db.inventoryItem.deleteMany({ where: { currentOwnerId: id } });
  await db.inventoryLocation.deleteMany({ where: { ownerPlayerId: id } });
  await db.deck.deleteMany({ where: { ownerUserId: id } });
  await db.card.deleteMany({ where: { id } });
  await db.user.deleteMany({ where: { id } });
  await db.player.deleteMany({ where: { id } });
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { await cleanup(); await db.$disconnect(); });
