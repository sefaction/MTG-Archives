import assert from "node:assert/strict";
import test from "node:test";
import {
  aggregatePublicLocationBreakdown,
  publicLocationPartKey,
  publicLocationSummary,
} from "../lib/public-inventory-locations";

test("public stacks preserve sections, quantities and source IDs across printing groups", () => {
  const a = {
    locationId: "box",
    name: "Owner — Vault",
    section: "0",
    quantity: 2,
    inventoryItemIds: ["a"],
  };
  const b = { ...a, section: "1", quantity: 3, inventoryItemIds: ["b"] };
  const c = { ...a, quantity: 4, inventoryItemIds: ["c"] };
  const result = aggregatePublicLocationBreakdown([a, b, c]);
  assert.deepEqual(result, [
    { ...a, quantity: 6, inventoryItemIds: ["a", "c"] },
    b,
  ]);
  assert.equal(
    result.reduce((sum, part) => sum + part.quantity, 0),
    9,
  );
  assert.equal(
    publicLocationSummary(result),
    "Owner — Vault / 0: 6 · Owner — Vault / 1: 3",
  );
  assert.equal(
    a.quantity,
    2,
    "aggregation must not mutate an exact printing's source stack",
  );
  assert.deepEqual(a.inventoryItemIds, ["a"]);
});

test("stack identity separates boxes and sections, including missing sections and delimiter text", () => {
  const a = {
    locationId: "box",
    name: "Owner — Vault",
    section: null,
    quantity: 1,
  };
  assert.equal(
    publicLocationPartKey(a),
    publicLocationPartKey({ ...a, section: "" }),
  );
  for (const change of [
    { section: "0" },
    { section: "A / B" },
    { locationId: "other" },
    { locationId: null },
  ])
    assert.notEqual(
      publicLocationPartKey(a),
      publicLocationPartKey({ ...a, ...change }),
    );
  assert.notEqual(
    publicLocationPartKey({ ...a, locationId: null }),
    publicLocationPartKey({ ...a, locationId: null, name: "Other — Vault" }),
  );
  assert.equal(publicLocationSummary([a]), "Owner — Vault: 1");
  assert.equal(publicLocationSummary([]), "Public collection");
});
