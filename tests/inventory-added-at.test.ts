import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { addedAtBefore, addedAtWhere, newestAddedAt } from "../lib/inventory-added-at";
import { buildInventoryWhereFromFilters, INVENTORY_FILTER_PARAM_KEYS, parseInventoryFilters, removeInventoryFilterParams } from "../lib/inventory-filters";
import { newestStackDate } from "../lib/inventory-row-facts";
import { buildPublicInventoryWhere } from "../lib/public-collection";

const now = Date.parse("2026-12-30T15:42:10Z");

test("a period counts back from now in whole hours, so repeated reads match", () => {
  const filters = parseInventoryFilters({ added: "7", addedFrom: "2020-01-01" });
  assert.deepEqual(addedAtWhere(filters, now), { gte: new Date("2026-12-23T15:00:00Z") });
  assert.deepEqual(addedAtWhere(filters, now + 60_000), addedAtWhere(filters, now));
  assert.equal(filters.addedFrom, undefined);
});

test("chosen days start and end at midnight where the viewer is, both days included", () => {
  const range = (params: Record<string, string>) => addedAtWhere(parseInventoryFilters(params), now);
  assert.deepEqual(range({ addedFrom: "2026-12-01", addedTo: "2026-12-01", addedZone: "America/Chicago" }),
    { gte: new Date("2026-12-01T06:00:00Z"), lt: new Date("2026-12-02T06:00:00Z") });
  // The day the clocks go forward is 23 hours long.
  assert.deepEqual(range({ addedFrom: "2026-03-08", addedTo: "2026-03-08", addedZone: "America/Chicago" }),
    { gte: new Date("2026-03-08T06:00:00Z"), lt: new Date("2026-03-09T05:00:00Z") });
  assert.deepEqual(range({ addedFrom: "2026-12-01", addedZone: "Asia/Tokyo" }), { gte: new Date("2026-11-30T15:00:00Z") });
  assert.deepEqual(range({ addedTo: "2026-12-31" }), { lt: new Date("2027-01-01T00:00:00Z") });
});

test("nonsense in the address filters nothing", () => {
  for (const params of [{ added: "9999" }, { added: "dates" }, { addedFrom: "2026-02-31" }, { addedTo: "soon" }, { addedZone: "Nowhere/Here" }] as Record<string, string>[]) {
    const filters = parseInventoryFilters(params);
    assert.equal(addedAtWhere(filters, now), undefined, JSON.stringify(params));
    assert.equal("addedAt" in buildInventoryWhereFromFilters(filters, { playerId: "p" }), false);
  }
});

test("clearing filters clears every date field", () => {
  const params = removeInventoryFilterParams(new URLSearchParams("added=7&addedFrom=2026-01-01&addedTo=2026-01-02&addedZone=UTC&sort=addedAt"));
  assert.equal(params.toString(), "sort=addedAt");
  assert.ok(INVENTORY_FILTER_PARAM_KEYS.includes("added"));
});

test("public pages neither filter by nor sort by when an owner got a card", () => {
  const params = { added: "7", addedFrom: "2026-01-01" };
  assert.doesNotMatch(JSON.stringify(buildPublicInventoryWhere(params as never)), /addedAt/);
  assert.doesNotMatch(JSON.stringify(buildInventoryWhereFromFilters(parseInventoryFilters(params), { publicOnly: true, playerId: "p" })), /addedAt/);
  for (const file of ["lib/public-collection.ts", "components/PublicInventoryPage.tsx"])
    assert.match(readFileSync(file, "utf8"), /sort !== "addedAt"/, file);
  assert.doesNotMatch(readFileSync("lib/public-inventory-response.ts", "utf8"), /addedAt/);
});

test("combined stacks and undone additions keep the right date", () => {
  const old = new Date("2026-06-06T00:00:00Z"), recent = new Date("2026-12-01T00:00:00Z");
  assert.deepEqual(newestAddedAt(old, recent), recent);
  assert.deepEqual(addedAtBefore({ addedAt: old.toISOString() }), old);
  for (const before of [null, { quantity: 0 }, { addedAt: "bad" }, []]) assert.equal(addedAtBefore(before), undefined);
  assert.equal(newestStackDate([{ addedAt: old }, { locationBreakdown: [{ addedAt: recent.toISOString() }, {}] }]), recent.toISOString());
  assert.equal(newestStackDate([{ locationBreakdown: [{}] }]), undefined);
});

test("every place that adds copies to an existing stack also decides its date", () => {
  const files = readdirSync("lib", { recursive: true }).map(String).filter(name => /\.tsx?$/.test(name));
  let checked = 0;
  for (const name of files) {
    const source = readFileSync(join("lib", name), "utf8");
    for (const match of source.matchAll(/inventoryItem\.update\(\{[\s\S]*?\}\s*\)/g)) {
      if (!/quantity:\s*\{\s*increment/.test(match[0])) continue;
      checked++;
      assert.match(match[0], /addedAt/, `${name}: ${match[0].slice(0, 200)}`);
    }
  }
  assert.ok(checked >= 10, String(checked));
});
