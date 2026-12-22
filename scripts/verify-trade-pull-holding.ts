import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient, TradeStatus } from "@prisma/client";
import { bulkReservations } from "../lib/inventory-reservations";
import { completeTradeInTransaction } from "../lib/trade-exchange";
import { pullTradeLineIntoHolding, putBackTradeLine } from "../lib/trade-pull-holding";

// Pulling trade lines into Trade outgoing (#1401) against a real database:
// stacks split with their holds intact, put back merges or falls back, pulls
// race safely, and the exchange consumes the held copies.
async function main() {
  const address = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1"].includes(address.hostname) || address.pathname !== "/import_integrity")
    throw Error("Import integrity fixture database required.");
  const db = new PrismaClient();
  const tag = `pull-${randomUUID()}`;
  const ids = [`${tag}-giver`, `${tag}-taker`];
  try {
    for (const id of ids) {
      await db.player.create({ data: { id, name: id, displayName: id } });
      await db.user.create({ data: { id, username: id, displayName: id, playerId: id, passwordHash: "fixture-not-login" } });
    }
    const [giver, taker] = ids;
    const actor = { userId: giver, playerId: giver };
    const card = await db.card.create({ data: { name: `${tag} card`, typeLine: "Instant", setCode: "tst", collectorNumber: "1401", rarity: "common" } });
    const box = await db.inventoryLocation.create({ data: { ownerPlayerId: giver, name: `${tag} box`, normalizedName: `${tag} box` } });
    const stack = (quantity: number) => db.inventoryItem.create({ data: { cardId: card.id, currentOwnerId: giver, originalOpenerId: giver,
      condition: "NM", language: "EN", sourceType: "MANUAL", quantity, locationId: box.id, locationSection: "Row 2" } });
    const trade = async (itemId: string, quantity: number, status: TradeStatus = TradeStatus.ACCEPTED_PENDING_EXCHANGE) => {
      const created = await db.trade.create({ data: { proposerPlayerId: giver, receiverPlayerId: taker, status, acceptedAt: new Date(),
        lines: { create: [{ side: "PROPOSER", inventoryItemId: itemId, quantity, snapshotJson: {} }] } }, include: { lines: true } });
      return { trade: created, line: created.lines[0] };
    };
    const pull = (lineId: string, who = actor) => db.$transaction(tx => pullTradeLineIntoHolding(tx, lineId, who));
    const putBack = (lineId: string) => db.$transaction(tx => putBackTradeLine(tx, lineId, actor));

    // A partial line splits the stack: the rest stays put, each lot carries its own hold.
    const origin = await stack(3);
    const first = await trade(origin.id, 2);
    const pulled = await pull(first.line.id);
    assert.notEqual(pulled.heldItemId, origin.id);
    const held = await db.inventoryItem.findUniqueOrThrow({ where: { id: pulled.heldItemId }, include: { location: true } });
    assert.equal(held.quantity, 2);
    assert.equal(held.location?.kind, "TRADE_OUTGOING");
    assert.equal(held.locationSection, null);
    assert.equal((await db.inventoryItem.findUniqueOrThrow({ where: { id: origin.id } })).quantity, 1);
    assert.equal((await db.tradeLine.findUniqueOrThrow({ where: { id: first.line.id } })).inventoryItemId, held.id);
    const holds = await db.$transaction(tx => bulkReservations(tx, [origin.id, held.id]));
    assert.equal(holds.get(origin.id) ?? 0, 0);
    assert.equal(holds.get(held.id), 2);
    const progress = await db.tradePullProgress.findUniqueOrThrow({ where: { tradeLineId: first.line.id } });
    assert.deepEqual([progress.originItemId, progress.originLocationId, progress.originSection], [origin.id, box.id, "Row 2"]);
    assert.equal((await pull(first.line.id)).moved, 0, "a second pull moves nothing");

    // The other side of the trade cannot pull or put back these copies.
    await assert.rejects(pull(first.line.id, { userId: taker, playerId: taker }), /not on your side/);

    // Put back merges into the original stack and returns its hold.
    assert.deepEqual(await putBack(first.line.id), { destination: `${box.name} / Row 2`, reason: "original" });
    assert.equal((await db.inventoryItem.findUniqueOrThrow({ where: { id: origin.id } })).quantity, 3);
    assert.equal(await db.inventoryItem.count({ where: { id: held.id } }), 0);
    assert.equal((await db.tradeLine.findUniqueOrThrow({ where: { id: first.line.id } })).inventoryItemId, origin.id);
    assert.equal(await db.tradePullProgress.count({ where: { tradeLineId: first.line.id } }), 0);
    await db.trade.update({ where: { id: first.trade.id }, data: { status: TradeStatus.CANCELLED } });

    // A whole stack moves as itself and goes back to its section.
    const whole = await stack(2);
    const second = await trade(whole.id, 2);
    assert.equal((await pull(second.line.id)).heldItemId, whole.id);
    await putBack(second.line.id);
    const returned = await db.inventoryItem.findUniqueOrThrow({ where: { id: whole.id } });
    assert.deepEqual([returned.locationId, returned.locationSection, returned.quantity], [box.id, "Row 2", 2]);

    // After the trade is cancelled the copies can still go back; with the box inactive and nowhere else, Unassigned.
    await pull(second.line.id);
    await db.trade.update({ where: { id: second.trade.id }, data: { status: TradeStatus.CANCELLED } });
    await assert.rejects(pull(second.line.id), /no longer waiting/);
    await db.inventoryLocation.update({ where: { id: box.id }, data: { active: false } });
    const fallback = await putBack(second.line.id);
    assert.deepEqual(fallback, { destination: "Unassigned", reason: "unassigned" });
    const unassigned = await db.inventoryItem.findUniqueOrThrow({ where: { id: whole.id }, include: { location: true } });
    assert.equal(unassigned.location?.name, "Unassigned");
    await db.inventoryLocation.update({ where: { id: box.id }, data: { active: true } });

    // Simultaneous pulls of one line move its copies exactly once.
    const racing = await stack(5);
    const third = await trade(racing.id, 3);
    await Promise.all(Array.from({ length: 6 }, () => pull(third.line.id)));
    const after = await db.inventoryItem.findMany({ where: { cardId: card.id, currentOwnerId: giver, location: { kind: "TRADE_OUTGOING" } } });
    assert.deepEqual(after.map(row => row.quantity), [3]);
    assert.equal((await db.inventoryItem.findUniqueOrThrow({ where: { id: racing.id } })).quantity, 2);

    // The exchange consumes the held copies; the rest of the stack stays in the box.
    await db.trade.update({ where: { id: third.trade.id }, data: { proposerCommittedAt: new Date(), receiverCommittedAt: new Date() } });
    await db.$transaction(tx => completeTradeInTransaction(tx, third.trade.id, giver));
    assert.equal((await db.trade.findUniqueOrThrow({ where: { id: third.trade.id } })).status, TradeStatus.COMPLETED);
    assert.equal(await db.inventoryItem.count({ where: { currentOwnerId: giver, location: { kind: "TRADE_OUTGOING" } } }), 0);
    assert.equal((await db.inventoryItem.findUniqueOrThrow({ where: { id: racing.id } })).quantity, 2);
    const received = await db.inventoryItem.aggregate({ where: { currentOwnerId: taker, cardId: card.id }, _sum: { quantity: true } });
    assert.equal(received._sum.quantity, 3);
    await assert.rejects(putBack(third.line.id), /already changed hands/);

    console.log("Trade pull holding: split, put back, fallback, races and exchange verified.");
  } finally {
    await cleanup(db, ids, tag).catch(error => console.warn("Fixture cleanup incomplete:", error));
    await db.$disconnect();
  }
}

async function cleanup(db: PrismaClient, ids: string[], tag: string) {
  {
    await db.inventoryAuditLog.deleteMany({ where: { changedByUserId: { in: ids } } });
    await db.trade.deleteMany({ where: { proposerPlayerId: { in: ids } } });
    await db.inventoryItem.deleteMany({ where: { currentOwnerId: { in: ids } } });
    await db.inventoryLocation.deleteMany({ where: { ownerPlayerId: { in: ids } } });
    await db.card.deleteMany({ where: { name: `${tag} card` } });
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.player.deleteMany({ where: { id: { in: ids } } });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
