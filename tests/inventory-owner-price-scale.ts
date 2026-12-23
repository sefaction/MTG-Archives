// Serial benchmark on a disposable, migrated PostgreSQL database only.
// MTG_INVENTORY_BENCH=1 node --import tsx tests/inventory-owner-price-scale.ts
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { parseInventoryFilters } from "../lib/inventory-filters";
import { readInventorySqlPage } from "../lib/inventory-sql-page";
import { readInventoryGroupPage } from "../lib/read-inventory-group-page";
import { readInventoryList } from "../lib/inventory-list";
import { prisma } from "../lib/prisma";
import type { CurrentUser } from "../lib/auth";

const url = new URL(process.env.DATABASE_URL!);
assert.equal(process.env.MTG_INVENTORY_BENCH, "1");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
assert.equal(url.pathname, "/inventory_bench");

const db = new PrismaClient();
const owner = "bench-" + randomUUID();
const user = { id: owner, playerId: owner, listPageSize: 50, preferredPriceProvider: "scryfall" } as CurrentUser;
const where = { currentOwnerId: owner, quantity: { gt: 0 } };
const options = { where, grouping: "owner", displayMode: "grouped", sort: "priceUsd",
  direction: "asc", skip: 0, take: 50, preferredProvider: "scryfall", filters: parseInventoryFilters({}) } as const;

async function timed<T>(fn: () => Promise<T>) {
  const start = performance.now();
  const result = await fn();
  return { result, ms: Number((performance.now() - start).toFixed(2)) };
}

async function measure(lots: number) {
  const copies = lots * 1.5;
  const skip = lots / 8 - 100;
  const range = parseInventoryFilters({ priceMin: "5", priceMax: "30" });
  const list = (offset: number) => readInventoryList(new URLSearchParams({
    displayMode: "grouped", sort: "priceUsd", pageSize: "50", page: String(1 + offset / 50),
  }), user, false);
  // A semantically identical AND predicate selects the original general SQL
  // reader. Ask for the same adjacent-page lookahead in both measurements.
  const reference = (offset: number, filters = options.filters) => readInventorySqlPage(db, {
    ...options, filters, skip: offset, where: { AND: [where] },
  }, () => {});
  const invalidate = () => db.$executeRaw`UPDATE "InventoryItem" SET notes=notes WHERE id=${owner + 1}`;
  for (let trial = 0; trial < 3; trial++) {
    if (trial) await invalidate();
    const first = await timed(() => readInventoryGroupPage(db, options));
    assert.equal(first.result.totalCopies, copies);
    assert.equal(first.result.totalGroups, lots / 8);
    const second = await timed(() => readInventoryGroupPage(db, { ...options, skip: 50 }));
    assert.equal(second.result.groups.length, 50);
    const distant = await timed(() => readInventoryGroupPage(db, { ...options, skip }));
    const filtered = await timed(() => readInventoryGroupPage(db, { ...options, filters: range }));
    assert.equal(filtered.result.groups.length, 50);
    assert.ok(filtered.result.totalCopies < copies);
    const general = await timed(() => reference(0));
    const generalDistant = await timed(() => reference(skip));
    const generalRange = await timed(() => reference(0, range));
    assert.deepEqual(first.result, general.result);
    assert.deepEqual(distant.result, generalDistant.result);
    assert.deepEqual(filtered.result, generalRange.result);
    const [blocks] = await db.$queryRaw<{ n: number; bytes: number }[]>`
      SELECT count(*)::int AS n, sum(pg_column_size(entries))::int AS bytes
      FROM inventory_owner_price_block WHERE owner_id=${owner} AND NOT descending`;
    assert.equal(blocks.n, Math.ceil(lots / 8 / 125));
    await invalidate();
    const coldList = await timed(() => list(0));
    const distantList = await timed(() => list(skip));
    const repeated = await timed(() => list(0));
    for (const [result, expected] of [[coldList.result, first.result], [distantList.result, distant.result],
      [repeated.result, first.result]] as const) {
      assert.equal(result.totalMatchingCards, copies);
      assert.equal(result.totalMatchingCount, lots / 8);
      assert.deepEqual(result.rows.map(r => r.cardId), expected.groups.map(g => g.cardId));
    }
    console.log(JSON.stringify({ copies, trial, skip, blocks, firstMs: first.ms, adjacentMs: second.ms,
      distantMs: distant.ms, rangeMs: filtered.ms, generalMs: general.ms, generalDistantMs: generalDistant.ms,
      generalRangeMs: generalRange.ms, coldListMs: coldList.ms, distantListMs: distantList.ms, repeatListMs: repeated.ms }));
  }
}

async function main() {
  await db.player.create({ data: { id: owner, name: owner, displayName: owner } });
  try {
    let previous = 0;
    for (const lots of [10_000, 100_000]) {
      await db.$executeRaw`INSERT INTO "Card" (id, name, "setCode", "collectorNumber", rarity, "typeLine", prices)
        SELECT ${owner} || n, 'Scale card ' || ((n+1)/2), 'tst', n::text, 'common', 'Artifact',
          jsonb_build_object('usd', (1+n%101)::text)
        FROM generate_series(${previous/4+1}::int, ${lots/4}::int) n`;
      await db.$executeRaw`INSERT INTO "InventoryItem" (id, "cardId", "currentOwnerId", quantity, condition, "updatedAt")
        SELECT ${owner} || n, ${owner} || ((n-1)/4+1), ${owner}, 1+n%2, 'NM', now()
        FROM generate_series(${previous+1}::int, ${lots}::int) n`;
      previous = lots;
      await db.$executeRaw`ANALYZE "InventoryItem"`;
      await db.$executeRaw`ANALYZE "Card"`;
      await measure(lots);
    }
  } finally {
    await db.inventoryItem.deleteMany({ where: { currentOwnerId: owner } });
    await db.card.deleteMany({ where: { id: { startsWith: owner } } });
    await db.player.delete({ where: { id: owner } });
  }
}
main().finally(async () => { await db.$disconnect(); await prisma.$disconnect(); })
  .catch(error => { console.error(error); process.exitCode = 1; });
