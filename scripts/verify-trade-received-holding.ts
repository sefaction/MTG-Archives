import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient, TradeStatus } from "@prisma/client";
import { bulkMoveInventoryToLocation, moveInventoryQuantityBetweenLocations } from "../lib/inventory-locations";
import { completeTradeInTransaction } from "../lib/trade-exchange";
import { ordinaryTradeStock } from "../lib/trade-inventory";

// Completed trades land in Trade received (#1401) against a real database: no
// box means Trade received, an unusable box falls back there and says so, a
// chosen box is honored, and received copies are free stock that the ordinary
// move tools put away. Trade outgoing copies stay locked.
async function main() {
  const address = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1"].includes(address.hostname) || address.pathname !== "/import_integrity")
    throw Error("Import integrity fixture database required.");
  const db = new PrismaClient();
  const tag = `received-${randomUUID()}`;
  const ids = [`${tag}-a`, `${tag}-b`];
  try {
    for (const id of ids) {
      await db.player.create({ data: { id, name: id, displayName: id } });
      await db.user.create({ data: { id, username: id, displayName: id, playerId: id, passwordHash: "fixture-not-login" } });
    }
    const [a, b] = ids;
    const card = await db.card.create({ data: { name: `${tag} card`, typeLine: "Instant", setCode: "tst", collectorNumber: "1401", rarity: "common" } });
    const box = (owner: string, name: string) =>
      db.inventoryLocation.create({ data: { ownerPlayerId: owner, name: `${tag} ${name}`, normalizedName: `${tag} ${name}` } });
    const boxes = { a: await box(a, "a box"), b: await box(b, "b box") };
    const lot = (owner: string, locationId: string, quantity = 4) => db.inventoryItem.create({ data: { cardId: card.id,
      currentOwnerId: owner, originalOpenerId: owner, condition: "NM", language: "EN", sourceType: "MANUAL", quantity, locationId } });
    const exchange = async (destinations: { proposer: string | null; receiver: string | null }) => {
      const [give, take] = [await lot(a, boxes.a.id), await lot(b, boxes.b.id)];
      const trade = await db.trade.create({ data: { proposerPlayerId: a, receiverPlayerId: b, status: TradeStatus.PARTIALLY_COMMITTED,
        acceptedAt: new Date(), proposerCommittedAt: new Date(), receiverCommittedAt: new Date(),
        proposerDestinationLocationId: destinations.proposer, receiverDestinationLocationId: destinations.receiver,
        lines: { create: [{ side: "PROPOSER", inventoryItemId: give.id, quantity: 2, snapshotJson: {} },
          { side: "RECEIVER", inventoryItemId: take.id, quantity: 1, snapshotJson: {} }] } } });
      await db.$transaction(tx => completeTradeInTransaction(tx, trade.id, a));
      return db.trade.findUniqueOrThrow({ where: { id: trade.id }, include: { events: { where: { eventType: "completed" } } } });
    };
    const receivedFor = (owner: string) => db.inventoryLocation.findFirst({ where: { ownerPlayerId: owner, kind: "TRADE_RECEIVED" } });

    // No box chosen: both sides' incoming cards land in their own Trade received.
    const plain = await exchange({ proposer: null, receiver: null });
    assert.equal(plain.status, TradeStatus.COMPLETED);
    const [inA, inB] = [await receivedFor(a), await receivedFor(b)];
    assert.ok(inA && inB && inA.systemManaged && inB.systemManaged);
    assert.equal(plain.proposerDestinationLocationId, inA.id);
    assert.equal(plain.receiverDestinationLocationId, inB.id);
    const held = (location: string) => db.inventoryItem.aggregate({ where: { locationId: location }, _sum: { quantity: true } })
      .then(result => result._sum.quantity ?? 0);
    assert.equal(await held(inB.id), 2, "B receives A's two copies");
    assert.equal(await held(inA.id), 1, "A receives B's one copy");
    assert.doesNotMatch(plain.events[0].message ?? "", /unavailable/);

    // A chosen box is honored; one that became unusable falls back to Trade received and says so.
    await db.inventoryLocation.update({ where: { id: boxes.b.id }, data: { active: false } });
    const mixed = await exchange({ proposer: boxes.a.id, receiver: boxes.b.id });
    assert.equal(mixed.proposerDestinationLocationId, boxes.a.id);
    assert.equal(mixed.receiverDestinationLocationId, inB.id);
    assert.equal(await held(inB.id), 4);
    assert.match(mixed.events[0].message ?? "", /unavailable, so their incoming cards went to Trade received/);
    await db.inventoryLocation.update({ where: { id: boxes.b.id }, data: { active: true } });

    // Received copies are free stock, and the ordinary move tools put them away.
    const waiting = await db.inventoryItem.findMany({ where: { locationId: inB.id }, orderBy: { id: "asc" } });
    const free = await db.inventoryItem.findMany({ where: { id: { in: waiting.map(row => row.id) }, ...ordinaryTradeStock } });
    assert.equal(free.length, waiting.length);
    await moveInventoryQuantityBetweenLocations(db, { inventoryItemId: waiting[0].id, destinationLocationId: boxes.b.id,
      destinationLocationSection: "Row 1", quantity: 1, actorUserId: b, allowedOwnerId: b });
    await bulkMoveInventoryToLocation(db, { actorUserId: b, destinationLocationId: boxes.b.id, sourceLocationId: inB.id,
      where: { locationId: inB.id }, allowedOwnerId: b });
    assert.equal(await held(inB.id), 0, "everything was put away");

    // Trade outgoing copies stay locked against ordinary moves.
    const outgoing = await db.inventoryLocation.create({ data: { ownerPlayerId: a, name: "Trade outgoing", normalizedName: "system:trade-outgoing",
      kind: "TRADE_OUTGOING", systemManaged: true } });
    const pulled = await lot(a, outgoing.id, 1);
    await assert.rejects(moveInventoryQuantityBetweenLocations(db, { inventoryItemId: pulled.id, destinationLocationId: boxes.a.id,
      quantity: 1, actorUserId: a, allowedOwnerId: a }));
    await assert.rejects(bulkMoveInventoryToLocation(db, { actorUserId: a, destinationLocationId: boxes.a.id, sourceLocationId: outgoing.id,
      where: { locationId: outgoing.id }, allowedOwnerId: a }));
    assert.equal((await db.inventoryItem.findUniqueOrThrow({ where: { id: pulled.id } })).locationId, outgoing.id);

    console.log("Trade received holding: landing, fallback, free stock and put away verified.");
  } finally {
    await cleanup(db, ids, tag).catch(error => console.warn("Fixture cleanup incomplete:", error));
    await db.$disconnect();
  }
}

async function cleanup(db: PrismaClient, ids: string[], tag: string) {
  const trades = await db.trade.findMany({ where: { proposerPlayerId: { in: ids } }, select: { id: true } });
  await db.notificationDeliveryJob.deleteMany({ where: { sourceId: { in: trades.map(trade => trade.id) } } });
  await db.inventoryAuditLog.deleteMany({ where: { OR: [{ changedByUserId: { in: ids } }, { tradeId: { in: trades.map(trade => trade.id) } }] } });
  await db.tradeEvent.deleteMany({ where: { tradeId: { in: trades.map(trade => trade.id) } } });
  await db.trade.deleteMany({ where: { proposerPlayerId: { in: ids } } });
  await db.inventoryItem.deleteMany({ where: { currentOwnerId: { in: ids } } });
  await db.inventoryLocation.deleteMany({ where: { ownerPlayerId: { in: ids } } });
  await db.card.deleteMany({ where: { name: `${tag} card` } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.player.deleteMany({ where: { id: { in: ids } } });
}

main().catch(error => { console.error(error); process.exitCode = 1; });
