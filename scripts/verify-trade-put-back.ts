import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient, TradeStatus } from "@prisma/client";
import { readTradeHoldingNotices } from "../lib/trade-holding-notices";
import { pullTradeLineIntoHolding, putBackTradeLine } from "../lib/trade-pull-holding";
import { loadPutBackPlaces, recommendPutBack } from "../lib/trade-put-back";

// Put back (#1401, Brian's rule) against a real database: the original spot
// when legal with room, else the next open space; a chosen spot is checked
// under its lock, simultaneous put-backs never overfill a section, and the
// notices count what is waiting.
async function main() {
  const address = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1"].includes(address.hostname) || address.pathname !== "/import_integrity")
    throw Error("Import integrity fixture database required.");
  const db = new PrismaClient();
  const tag = `putback-${randomUUID()}`;
  const ids = [`${tag}-giver`, `${tag}-taker`];
  try {
    for (const id of ids) {
      await db.player.create({ data: { id, name: id, displayName: id } });
      await db.user.create({ data: { id, username: id, displayName: id, playerId: id, passwordHash: "fixture-not-login" } });
    }
    const [giver, taker] = ids;
    const actor = { userId: giver, playerId: giver };
    const card = await db.card.create({ data: { name: `${tag} card`, typeLine: "Instant", setCode: "tst", collectorNumber: "1401", rarity: "common" } });
    const location = (name: string, data: Record<string, unknown> = {}) => db.inventoryLocation.create({ data: {
      ownerPlayerId: giver, name: `${tag} ${name}`, normalizedName: `${tag} ${name}`, ...data } });
    const shelf = await location("shelf");
    const boxA = await location("box a", { parentLocationId: shelf.id,
      storageLayout: { capacity: null, sections: [{ name: "Row 1", capacity: 3 }, { name: "Row 2", capacity: 3 }] } });
    const boxB = await location("box b", { parentLocationId: shelf.id, storageLayout: { capacity: 50, sections: [] } });
    const bulk = await location("bulk", { isBulk: true, storageLayout: { capacity: 100, sections: [] } });
    const lot = (quantity: number, locationId: string, locationSection: string | null) => db.inventoryItem.create({ data: {
      cardId: card.id, currentOwnerId: giver, originalOpenerId: giver, condition: "NM", language: "EN", sourceType: "MANUAL",
      quantity, locationId, locationSection } });
    const trade = async (itemId: string, quantity: number) => (await db.trade.create({ data: { proposerPlayerId: giver, receiverPlayerId: taker,
      status: TradeStatus.ACCEPTED_PENDING_EXCHANGE, acceptedAt: new Date(),
      lines: { create: [{ side: "PROPOSER", inventoryItemId: itemId, quantity, snapshotJson: {} }] } }, include: { lines: true } })).lines[0];
    const pull = (lineId: string) => db.$transaction(tx => pullTradeLineIntoHolding(tx, lineId, actor));
    const putBack = (lineId: string, chosen?: { locationId: string; section: string | null }) =>
      db.$transaction(tx => putBackTradeLine(tx, lineId, actor, chosen));
    const inSection = (locationId: string, section: string) => db.inventoryItem.aggregate({
      where: { locationId, locationSection: section }, _sum: { quantity: true } }).then(r => r._sum.quantity ?? 0);

    // The original section filled up while the cards were out: they go to the next section of the same box.
    const stack = await lot(3, boxA.id, "Row 1");
    const line = await trade(stack.id, 2);
    await pull(line.id);
    await lot(2, boxA.id, "Row 1");
    assert.equal(await inSection(boxA.id, "Row 1"), 3);
    assert.deepEqual(await putBack(line.id), { destination: `${tag} shelf / ${tag} box a / Row 2`, reason: "same-location" });
    assert.equal(await inSection(boxA.id, "Row 1"), 3, "the full section was not overfilled");
    assert.equal(await inSection(boxA.id, "Row 2"), 2);

    // A chosen spot without room is refused under its lock and nothing moves.
    const second = await trade((await lot(2, boxB.id, null)).id, 2);
    const heldId = (await pull(second.id)).heldItemId;
    await assert.rejects(putBack(second.id, { locationId: boxA.id, section: "Row 2" }), /room for 1 more, not 2/);
    assert.equal((await db.inventoryItem.findUniqueOrThrow({ where: { id: heldId }, include: { location: true } })).location?.kind, "TRADE_OUTGOING");

    // Cancelled trades: the notice counts them, and two simultaneous put-backs into one spot never overfill it.
    const third = await trade((await lot(2, boxB.id, null)).id, 2);
    await pull(third.id);
    await db.trade.updateMany({ where: { id: { in: [second.tradeId, third.tradeId] } }, data: { status: TradeStatus.CANCELLED } });
    assert.equal((await readTradeHoldingNotices(db, giver)).putBack, 4);
    await db.inventoryItem.deleteMany({ where: { locationId: boxA.id, locationSection: "Row 2" } });
    await db.inventoryItem.create({ data: { cardId: card.id, currentOwnerId: giver, condition: "NM", language: "EN", sourceType: "MANUAL",
      quantity: 1, locationId: boxA.id, locationSection: "Row 2" } });
    const results = await Promise.allSettled([second.id, third.id].map(id => putBack(id, { locationId: boxA.id, section: "Row 2" })));
    assert.equal(results.filter(r => r.status === "fulfilled").length, 1, "only one put-back fits");
    assert.equal(await inSection(boxA.id, "Row 2"), 3);
    assert.equal((await readTradeHoldingNotices(db, giver)).putBack, 2);

    // An inactive parent makes both boxes illegal: the recommendation skips to bulk storage.
    await db.inventoryLocation.update({ where: { id: shelf.id }, data: { active: false } });
    const places = await loadPutBackPlaces(db, giver);
    const spot = recommendPutBack(places, { locationId: boxB.id, section: null }, 2);
    assert.deepEqual([spot.locationId, spot.reason], [bulk.id, "bulk"]);
    const remaining = results.findIndex(r => r.status === "rejected");
    assert.equal((await putBack([second.id, third.id][remaining])).reason, "bulk");
    assert.equal((await readTradeHoldingNotices(db, giver)).putBack, 0);

    // Received cards waiting in Trade received are counted for the put-away notice.
    const received = await db.inventoryLocation.create({ data: { ownerPlayerId: taker, name: "Trade received", normalizedName: "system:trade-received",
      kind: "TRADE_RECEIVED", systemManaged: true } });
    await db.inventoryItem.create({ data: { cardId: card.id, currentOwnerId: taker, condition: "NM", language: "EN", sourceType: "TRADE",
      quantity: 3, locationId: received.id } });
    assert.deepEqual(await readTradeHoldingNotices(db, taker), { received: 3, receivedLocationId: received.id, putBack: 0 });

    console.log("Trade put back: next open section, locked room checks, no overfill, illegal parents and notices verified.");
  } finally {
    await cleanup(db, ids, tag).catch(error => console.warn("Fixture cleanup incomplete:", error));
    await db.$disconnect();
  }
}

async function cleanup(db: PrismaClient, ids: string[], tag: string) {
  await db.inventoryAuditLog.deleteMany({ where: { changedByUserId: { in: ids } } });
  await db.trade.deleteMany({ where: { proposerPlayerId: { in: ids } } });
  await db.inventoryItem.deleteMany({ where: { currentOwnerId: { in: ids } } });
  await db.inventoryLocation.updateMany({ where: { ownerPlayerId: { in: ids } }, data: { parentLocationId: null } });
  await db.inventoryLocation.deleteMany({ where: { ownerPlayerId: { in: ids } } });
  await db.card.deleteMany({ where: { name: `${tag} card` } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.player.deleteMany({ where: { id: { in: ids } } });
}

main().catch(error => { console.error(error); process.exitCode = 1; });
