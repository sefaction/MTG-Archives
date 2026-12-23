// Run only on a disposable PostgreSQL database with all migrations applied.
// MTG_INVENTORY_BENCH=1 node --import tsx tests/inventory-owner-price-postgres.ts
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient, type Prisma } from "@prisma/client";
import { readInventoryOwnerPage } from "../lib/inventory-owner-page";
import { parseInventoryFilters } from "../lib/inventory-filters";
import { readInventoryGroupPage, readInventoryGroupPageInApplication } from "../lib/read-inventory-group-page";
import { readInventorySqlPage, type InventoryGroupPage } from "../lib/inventory-sql-page";

const url = new URL(process.env.DATABASE_URL!);
assert.equal(process.env.MTG_INVENTORY_BENCH, "1");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
assert.equal(url.pathname, "/inventory_bench");
const db = new PrismaClient({ log: [{ level: "query", emit: "event" }] });
let scans = 0, indexed = 0;
db.$on("query", e => {
  if (e.query.includes("WITH grouped AS MATERIALIZED")) scans++;
  if (e.query.includes("FROM inventory_owner_price_block h")) indexed++;
});
const owner = "price-" + randomUUID(), other = owner + "-other";
const where = { currentOwnerId: owner, quantity: { gt: 0 } };
const options = { where, filters: parseInventoryFilters({}), displayMode: "grouped", grouping: "owner",
  sort: "priceUsd", direction: "asc", skip: 0, take: 50 } as const;
type Options = Parameters<typeof readInventorySqlPage>[1];

function comparable(page: InventoryGroupPage) {
  return { ...page, groups: page.groups.map(g => [g.cardId, g.cardIds, g.foilStatus, g._sum.quantity, g._count._all]) };
}

async function compare(input: Options) {
  const page = await readInventoryGroupPage(db, input);
  const expected = await readInventoryGroupPageInApplication(db, input);
  assert.deepEqual(comparable(page), comparable(expected));
  return page;
}

async function main() {
  await db.player.createMany({ data: [owner, other].map(id => ({ id, name: id, displayName: id })) });
  try {
    const unusual: Prisma.InputJsonObject[] = [
      { usd: "0", usd_foil: "0.05", usd_etched: "11" }, { usd: "1e-2", usd_foil: 0.1 },
      { usd: null, usd_etched: ".5" }, {}, { usd: " 2.25 " }, { usd: "-1", usd_foil: "3" },
      { usd: "3", mtgjson: { market: { normal: { retail: { EUR: 0.1 } } } } },
    ];
    const names = ["Land  2", "LAND\u00a02", "  land\uFEFF2 ", "Land 2", "Oracle 1", "Oracle 2", "Land 02"];
    const rows = Array.from({ length: 520 }, (_, i) => ({
      id: owner + (i === 7 ? "08" : i), name: names[i] ?? "Card " + i, setCode: "tst",
      collectorNumber: String(i), rarity: "common", typeLine: "Land",
      oracleId: i === 4 || i === 5 ? "shared" : i === 2 ? "" : null,
      prices: unusual[i] ?? { usd: i >= 320 || i % 8 === 0 ? null : (i % 3).toString(), usd_foil: "1" },
    }));
    await db.card.createMany({ data: rows });
    const lot = (cardId: string, id: string, quantity: number) => ({ id, currentOwnerId: owner, cardId, quantity, condition: "NM" });
    await db.inventoryItem.createMany({ data: [
      ...rows.map(({ id }, i) => lot(id, id, i + 1)),
      { ...lot(rows[0].id, owner + "more", 2), condition: "LP" },
      { ...lot(rows[0].id, owner + "foil", 3), foilStatus: "FOIL" },
      { ...lot(rows[0].id, owner + "etched", 4), foilStatus: "ETCHED" },
      { ...lot(rows[1].id, owner + "foil2", 5), foilStatus: "FOIL" },
      { ...lot(rows[8].id, owner + "foil8", 5), foilStatus: "FOIL" },
      { ...lot(rows[9].id, owner + "zero", 0) },
      { ...lot(rows[5].id, owner + "private", 1000), currentOwnerId: other },
    ] });
    for (const direction of ["asc", "desc"] as const) {
      const input = { ...options, direction };
      const before = scans;
      await compare(input);
      assert.equal(scans, before + 1);
      const probes = indexed;
      await compare({ ...input, skip: 50 });
      assert.equal(indexed, probes, "the adjacent page stays in the application cache");
      for (const [skip, take] of [[124, 125], [126, 126], [105, 250], [275, 50], [410, 50], [515, 50], [999, 10]]) {
        await compare({ ...input, sort: "preferredPriceLabel", skip, take });
      }
      assert.equal(indexed, probes + 7, "all unseen offsets probed the blocks");
      assert.equal(scans, before + 1, "all unseen offsets reused the order");
      for (const range of [{ priceMin: "0", priceMax: "1" }, { priceMax: "0.03" }, { priceMin: "80" }]) {
        await compare({ ...input, filters: parseInventoryFilters(range) });
      }
    }
    // Losing the preceding block shifts the local offset, even if enough
    // subsequent rows remain to fill this page. Rebuild the incomplete order.
    await db.$executeRaw`DELETE FROM inventory_owner_price_block
      WHERE owner_id=${owner} AND NOT descending AND block_no=1`;
    const beforeGap = scans;
    await compare({ ...options, skip: 250 });
    assert.equal(scans, beforeGap + 1);
    const probes = indexed;
    await compare({ ...options, preferredProvider: "market" });
    await compare({ ...options, where: { ...where, condition: "LP" } });
    await compare({ ...options, filters: parseInventoryFilters({ colorIdentity: "C" }) });
    await compare({ ...options, grouping: "public", where: { ...where, condition: "NM" } });
    await compare({ ...options, where: { ...where, currentOwnerId: { in: [owner, other] } } });
    assert.equal(indexed, probes, "additional constraints and providers never used personal USD blocks");
    await compare({ ...options, where: { ...where, currentOwnerId: other } });
    const first = await compare(options);
    const exact = await readInventoryOwnerPage(db, owner, "quantity", "asc", 0, 50);
    assert.equal(exact?.totalCopies, first.totalCopies);
    // An edited price invalidates the order, but the existing printing totals
    // are still valid. A competing builder must leave the live reader usable.
    await db.card.update({ where: { id: rows[2].id }, data: { prices: { usd: "0.001" } } });
    await db.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('inventory-price:'||${owner},0))`;
      await compare({ ...options, skip: 4 });
    });
    const beforeBuild = scans;
    await compare(options);
    assert.equal(scans, beforeBuild + 1, "another reader's build lock prevented the prior fill");
    await compare({ ...options, skip: 300 });
    assert.equal(scans, beforeBuild + 1);
    await db.inventoryItem.update({ where: { id: rows[8].id }, data: { currentOwnerId: other } });
    const changed = await compare({ ...options, skip: 203 });
    assert.equal(changed.totalCopies, first.totalCopies - 9);
    await db.card.update({ where: { id: rows[0].id }, data: { prices: { usd: "9" }, name: "Different", oracleId: "shared" } });
    await compare(options);
    await compare({ ...options, skip: 124, take: 125 });
    const rollback = new Error("roll back");
    await assert.rejects(db.$transaction(async tx => {
      await tx.inventoryItem.update({ where: { id: rows[0].id }, data: { quantity: 999 } });
      const pending = await readInventorySqlPage(tx, options);
      assert.equal(pending?.totalCopies, changed.totalCopies + 998);
      assert.equal((await readInventoryGroupPage(db, options)).totalCopies, changed.totalCopies);
      throw rollback;
    }), e => e === rollback);
    await compare(options);
    await db.$transaction(async tx => {
      await tx.$executeRawUnsafe("SET TRANSACTION READ ONLY");
      const page = await readInventorySqlPage(tx, options);
      assert.equal(page?.totalCopies, changed.totalCopies);
    });
    // Exactly one block of ties is ordered at read time. A larger tie must
    // already be in final order, even when a page straddles both price bands.
    for (const [start, count, usd] of [[40, 125, "420"], [165, 126, "421"]] as const) {
      const updated = await db.card.updateMany({
        where: { id: { in: rows.slice(start, start + count).map(row => row.id) } },
        data: { prices: { usd } },
      });
      assert.equal(updated.count, count);
    }
    for (const direction of ["asc", "desc"] as const) {
      const input = { ...options, direction, take: 17 };
      await compare(input);
      const beforeTies = scans;
      for (const skip of [105, 121, 127, 190, 241, 252, 293]) {
        await compare({ ...input, skip });
      }
      assert.equal(scans, beforeTies, "equal-price pages reuse the same ordering");
    }
    await db.card.update({ where: { id: rows[0].id }, data: { prices: { usd: "0x10" } } });
    assert.equal(await readInventorySqlPage(db, options), null);
    await compare(options);
    await db.inventoryItem.deleteMany({ where: { currentOwnerId: owner } });
    assert.equal((await compare(options)).totalGroups, 0);
    const [remaining] = await db.$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM inventory_owner_price_block WHERE owner_id=${owner} AND NOT descending`;
    assert.equal(remaining.n, 0n);
    await db.player.delete({ where: { id: owner } });
    const [afterDelete] = await db.$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM inventory_owner_price_block WHERE owner_id=${owner}`;
    assert.equal(afterDelete.n, 0n);
    console.log("Grouped price blocks, ties, finishes, ranges, scope, invalidation, rollback and fallback passed.");
  } finally {
    await db.inventoryItem.deleteMany({ where: { currentOwnerId: { in: [owner, other] } } });
    await db.card.deleteMany({ where: { id: { startsWith: owner } } });
    await db.player.deleteMany({ where: { id: { in: [owner, other] } } });
  }
}

main().finally(() => db.$disconnect()).catch(error => { console.error(error); process.exitCode = 1; });
