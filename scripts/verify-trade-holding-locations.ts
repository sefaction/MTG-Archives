import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { InventoryLocationKind, PrismaClient } from "@prisma/client";
import { deleteUnusedLocation, getLocationsForOwner, updateLocation } from "../lib/inventory-locations";
import { ensureTradeHoldingLocation } from "../lib/trade-holding-locations";
import { ordinaryTradeStock } from "../lib/trade-inventory";

// Trade holding locations (#1401) against a real database: one of each per owner
// even when created concurrently, protected from edits, and never free stock.
async function main() {
  const address = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1"].includes(address.hostname) || address.pathname !== "/import_integrity")
    throw Error("Import integrity fixture database required.");
  const db = new PrismaClient();
  const tag = `holding-${randomUUID()}`;
  try {
    const owner = await db.player.create({ data: { name: tag, displayName: tag } });
    const card = await db.card.create({ data: { name: `${tag} card`, typeLine: "Instant", setCode: "tst", collectorNumber: "1401", rarity: "common" } });

    // Concurrent first use from separate connections yields one row per kind.
    const kinds = [InventoryLocationKind.TRADE_OUTGOING, InventoryLocationKind.TRADE_RECEIVED] as const;
    const results = await Promise.all(
      kinds.flatMap(kind => Array.from({ length: 6 }, () => ensureTradeHoldingLocation(db, owner.id, kind))),
    );
    for (const kind of kinds) {
      const ids = new Set(results.filter(row => row.kind === kind).map(row => row.id));
      assert.equal(ids.size, 1, `${kind} was created more than once`);
    }
    const rows = await db.inventoryLocation.findMany({ where: { ownerPlayerId: owner.id, kind: { in: [...kinds] } } });
    assert.equal(rows.length, 2);
    assert.ok(rows.every(row => row.systemManaged && row.active && row.parentLocationId === null));
    assert.deepEqual(rows.map(row => row.name).sort(), ["Trade outgoing", "Trade received"]);

    // Inside a transaction too, and a repeat call returns the same row.
    const outgoing = await db.$transaction(tx => ensureTradeHoldingLocation(tx, owner.id, "TRADE_OUTGOING"));
    assert.equal(outgoing.id, rows.find(row => row.kind === "TRADE_OUTGOING")!.id);

    // A member can still create an ordinary location with the same display name.
    const own = await db.inventoryLocation.create({ data: { ownerPlayerId: owner.id, name: "Trade received", normalizedName: "trade received" } });

    // Holding locations can't be renamed or deleted through the location tools.
    await assert.rejects(updateLocation(db, { id: outgoing.id, ownerPlayerId: owner.id, name: "Mine now" }), /managed by Archive/);
    await assert.rejects(deleteUnusedLocation(db, outgoing.id), /managed by Archive/);

    // Copies held there are not offered for trades, hunts or matches.
    const held = await db.inventoryItem.create({ data: { cardId: card.id, currentOwnerId: owner.id, originalOpenerId: owner.id, condition: "NM", language: "EN", sourceType: "MANUAL", quantity: 2, locationId: outgoing.id } });
    const free = await db.inventoryItem.create({ data: { cardId: card.id, currentOwnerId: owner.id, originalOpenerId: owner.id, condition: "NM", language: "EN", sourceType: "MANUAL", quantity: 1, locationId: own.id } });
    const loose = await db.inventoryItem.create({ data: { cardId: card.id, currentOwnerId: owner.id, originalOpenerId: owner.id, condition: "NM", language: "EN", sourceType: "MANUAL", quantity: 1 } });
    const tradeable = await db.inventoryItem.findMany({ where: { currentOwnerId: owner.id, ...ordinaryTradeStock }, select: { id: true } });
    assert.deepEqual(tradeable.map(row => row.id).sort(), [free.id, loose.id].sort());
    assert.ok(!tradeable.some(row => row.id === held.id));

    // Pickers built from the owner's locations filter by kind; the rows are still listed for labels.
    const listed = await getLocationsForOwner(db, owner.id);
    assert.ok(listed.some(row => row.id === outgoing.id));
    assert.ok(listed.filter(row => row.kind === "NORMAL" && !row.systemManaged).every(row => row.id !== outgoing.id));

    await db.inventoryItem.deleteMany({ where: { currentOwnerId: owner.id } });
    await db.inventoryLocation.deleteMany({ where: { ownerPlayerId: owner.id } });
    await db.card.delete({ where: { id: card.id } });
    await db.player.delete({ where: { id: owner.id } });
    console.log("Trade holding locations: concurrency, protection and stock exclusion verified.");
  } finally {
    await db.$disconnect();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
