import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { readInventoryList } from "../../lib/inventory-list";
import { getBulkContext } from "../../lib/bulk-cleanup-service";
import { inventoryBrowseRevision } from "../../lib/inventory-browse-revision";
import { readInventorySqlPage } from "../../lib/inventory-sql-page";
import { readInventoryGroupPage } from "../../lib/read-inventory-group-page";
import { parseInventoryFilters } from "../../lib/inventory-filters";

export async function verifyBrowseScale() {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.pathname, "/inventory_delete_fixture");
  const id = "browse-" + randomUUID();
  const db = new PrismaClient({ log: [{ emit: "event", level: "query" }] });
  let scans = 0;
  db.$on("query", e => {
    if (e.query.includes("WITH grouped AS MATERIALIZED") || e.query.includes('FROM "public"."TradeLine"')) scans++;
  });
  const user = await db.user.create({ data: { id, username: id, displayName: id, passwordHash: "fixture",
    bulkCleanupEnabled: true, player: { create: { id, name: id, displayName: id } } }, include: { player: true } });
  const options = { where: { currentOwnerId: id, quantity: { gt: 0 } }, grouping: "owner", displayMode: "grouped",
    filters: parseInventoryFilters({}), sort: "priceUsd", direction: "asc", skip: 0, take: 50 } as const;
  const params = new URLSearchParams({ displayMode: "grouped", sort: "priceUsd", pageSize: "50" });
  try {
    let previous = 0;
    for (const lots of [10_000, 100_000]) {
      await db.$executeRaw`INSERT INTO "Card" (id, name, "setCode", "collectorNumber", rarity, "typeLine", prices)
        SELECT ${id} || n, 'Scale card ' || ((n+1)/2), 'tst', n::text, 'common', 'Artifact',
          jsonb_build_object('usd', (1+n%101)::text)
        FROM generate_series(${previous/4+1}::int, ${lots/4}::int) n`;
      await db.$executeRaw`INSERT INTO "InventoryItem" (id, "cardId", "currentOwnerId", quantity, condition, "updatedAt")
        SELECT ${id} || n, ${id} || ((n-1)/4+1), ${id}, 1+n%2, 'NM', now()
        FROM generate_series(${previous+1}::int, ${lots}::int) n`;
      previous = lots;
      const coldStart = performance.now();
      const page = await readInventoryGroupPage(db, options);
      console.log("Inventory", lots * 1.5, "copies, cold grouped price page ms", Math.round(performance.now() - coldStart));
      assert.equal(page.totalCopies, lots * 1.5);
      const afterPage = scans;
      assert.ok(afterPage > 0);
      assert.deepEqual(await readInventoryGroupPage(db, options), page);
      assert.equal(scans, afterPage, "a repeated grouped page must skip the rollup");
      for (const filters of [options.filters, parseInventoryFilters({ priceMin: "5", priceMax: "30" })]) {
        const firstOptions = { ...options, filters };
        const start = performance.now();
        const firstPage = await readInventoryGroupPage(db, firstOptions);
        const firstMs = Math.round(performance.now() - start);
        const beforeNext = scans;
        const nextOptions = { ...firstOptions, skip: firstOptions.take };
        const nextStart = performance.now();
        const nextPage = await readInventoryGroupPage(db, nextOptions);
        const nextMs = Math.round(performance.now() - nextStart);
        assert.equal(scans, beforeNext, "first access to page two must reuse the preceding rollup");
        assert.equal(nextPage.groups.length, options.take);
        assert.equal(nextPage.totalCopies, firstPage.totalCopies);
        assert.notEqual(nextPage.groups[0].cardId, firstPage.groups[0].cardId);
        assert.deepEqual(nextPage, await readInventorySqlPage(db, nextOptions));
        console.log("Inventory", lots * 1.5, "copies", filters.priceMin ? "price range" : "all",
          "first page ms", firstMs, "adjacent page ms", nextMs);
      }
      // This fixture is entirely nonfoil. Exercise the worst case (no
      // reduction in row count) with a finish and with a finish + USD range.
      // Wrapping the identical predicate in AND forces the general SQL path.
      for (const range of [{}, { priceMin: "5", priceMax: "30" }]) {
        const filters = parseInventoryFilters({ finish: "nonfoil", ...range });
        const where = { ...options.where, foilStatus: { in: filters.finishes } };
        const filtered = { ...options, where, filters };
        const start = performance.now();
        const first = await readInventoryGroupPage(db, filtered);
        const firstMs = Math.round(performance.now() - start);
        const beforeNext = scans;
        const next = await readInventoryGroupPage(db, { ...filtered, skip: options.take });
        assert.equal(scans, beforeNext, "finish-filtered page two must reuse the first read");
        assert.equal(next.groups.length, options.take);
        const generalStart = performance.now();
        const reference = await readInventorySqlPage(db, { ...filtered, where: { AND: [where] } }, () => {});
        const generalMs = Math.round(performance.now() - generalStart);
        assert.deepEqual(first, reference);
        assert.deepEqual(next, await readInventorySqlPage(db, { ...filtered, where: { AND: [where] }, skip: options.take }));
        console.log("Inventory", lots * 1.5, "copies, nonfoil", filters.priceMin ? "with range" : "only",
          "first ms", firstMs, "general SQL ms", generalMs);
      }
      const foil = parseInventoryFilters({ finish: "foil" });
      assert.equal((await readInventoryGroupPage(db, {
        ...options, filters: foil, where: { ...options.where, foilStatus: { in: foil.finishes } },
      })).totalCopies, 0, "the unfiltered blocks must not leak into a finish selection");
      const timings: number[] = [];
      for (let i = 0; i < 4; i++) {
        const start = performance.now();
        const result = await readInventoryList(params, user, false);
        timings.push(Math.round(performance.now() - start));
        assert.equal(result.totalMatchingCards, lots * 1.5);
        assert.equal(result.rows.length, 50);
      }
      const beforeBulk = scans;
      const first = await getBulkContext(db, id);
      assert.equal(first.plan!.totalCopies, lots / 2);
      const count = scans;
      assert.ok(count > beforeBulk);
      const before = performance.now();
      const second = await getBulkContext(db, id, { page: 2 });
      assert.equal(second.plan!.page, 2);
      const row = first.plan!.items[0];
      const pinned = await getBulkContext(db, id, { scope: { held: [{ id: row.id, stamp: row.stamp, quantity: 1 }] } });
      assert.equal(pinned.marked![0].id, row.id);
      assert.equal(scans, count, "paging and marking must skip full reservation reads");
      console.log("Inventory scale", lots * 1.5, "copies, full grouped price list ms", timings.join(","),
        "bulk next page and mark ms", Math.round(performance.now() - before));
    }
    const revision = await inventoryBrowseRevision(db);
    const change = { where: { id: id + 1 }, data: { quantity: { increment: 1 } } };
    await assert.rejects(db.$transaction(async tx => {
      await tx.inventoryItem.update(change);
      assert.equal(await inventoryBrowseRevision(prisma), null, "uncommitted changes prevent reuse");
      throw new Error("roll back");
    }), /roll back/);
    const rolledBack = await inventoryBrowseRevision(db);
    assert.notEqual(rolledBack, revision, "a rollback conservatively invalidates the cache");
    assert.equal((await readInventoryGroupPage(db, options)).totalCopies, 150000);
    await prisma.inventoryItem.update(change);
    assert.notEqual(await inventoryBrowseRevision(db), rolledBack);
    assert.equal((await readInventoryGroupPage(db, { ...options, skip: options.take })).totalCopies, 150001);
    assert.equal((await readInventoryGroupPage(db, options)).totalCopies, 150001);
    assert.equal((await getBulkContext(db, id)).plan!.totalCopies, 50001);
  } finally {
    await db.inventoryItem.deleteMany({ where: { currentOwnerId: id } });
    await db.card.deleteMany({ where: { id: { startsWith: id } } });
    await db.user.delete({ where: { id } });
    await db.player.delete({ where: { id } });
    await db.$disconnect();
    await prisma.$disconnect();
  }
}
