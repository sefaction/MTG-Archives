import assert from "node:assert/strict";
import test from "node:test";
import { cardViews, parseCardView } from "../lib/card-view";
import { scanLocationHasRoom, scanSectionHasRoom } from "../lib/scan-destination-filter";

test("all three card views round-trip and older accounts can have no preference", () => {
  assert.deepEqual(cardViews.map(parseCardView), ["compact", "table", "binder"]);
  for (const value of [null, undefined, "grid", ""]) assert.equal(parseCardView(value), null);
});

test("the destination filter respects parent and section reservations, including section zero", () => {
  const section = { name: "0", quantity: 2, capacity: 4, pendingQuantity: 1 };
  const box = { id: "a", name: "Box", quantity: 2, capacity: 3, pendingQuantity: 1, sections: [section] };
  assert.equal(scanLocationHasRoom(box), false);
  assert.equal(scanSectionHasRoom(box, section), false);
  assert.equal(scanLocationHasRoom({ ...box, capacity: null }), true);
  assert.equal(scanLocationHasRoom({ ...box, capacity: null, sections: [{ ...section, pendingQuantity: 2 }] }), false);
});
