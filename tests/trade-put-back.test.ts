import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { placeRoom, recommendPutBack, reservePutBack, UNASSIGNED, type Place } from "../lib/trade-put-back";

function place(id: string, options: Partial<Place> & { usedBy?: Record<string, number> } = {}): Place {
  const { usedBy = {}, ...rest } = options;
  return { id, name: id, label: id, parentId: "shelf", legal: true, bulk: false, unassigned: false, capacity: null, sections: [],
    used: Object.values(usedBy).reduce((sum, n) => sum + n, 0), usedBySection: new Map(Object.entries(usedBy)), ...rest };
}
const map = (...places: Place[]) => new Map(places.map(p => [p.id, p]));
const rows = [{ name: "Row 1", capacity: 10 }, { name: "Row 2", capacity: 10 }];

test("the original spot wins when it is legal and has room", () => {
  const spot = recommendPutBack(map(place("box", { sections: rows, usedBy: { "row 2": 6 } })), { locationId: "box", section: "Row 2" }, 4);
  assert.deepEqual([spot.locationId, spot.section, spot.reason, spot.label], ["box", "Row 2", "original", "box / Row 2"]);
});

test("a full original section moves to another section of the same box", () => {
  const spot = recommendPutBack(map(place("box", { sections: rows, usedBy: { "row 1": 9 } })), { locationId: "box", section: "Row 1" }, 2);
  assert.deepEqual([spot.locationId, spot.section, spot.reason], ["box", "Row 2", "same-location"]);
});

test("then sibling locations in storage order, skipping bulk and Unassigned", () => {
  const places = map(
    place("box 1", { capacity: 5, usedBy: { "": 5 } }),
    place("box 10", { capacity: 50 }),
    place("box 2", { capacity: 50, usedBy: { "": 49 } }),
    place("box 3", { capacity: 50 }),
    place("bulk", { bulk: true }),
    place("other shelf", { parentId: "elsewhere" }),
  );
  const spot = recommendPutBack(places, { locationId: "box 1", section: null }, 3);
  assert.deepEqual([spot.locationId, spot.reason], ["box 3", "nearby"]);
});

test("then the owner's bulk storage, then Unassigned", () => {
  const full = place("box", { capacity: 1, usedBy: { "": 1 } });
  const bulk = recommendPutBack(map(full, place("bulk", { bulk: true, parentId: null, sections: rows, usedBy: { "row 1": 10 } })), { locationId: "box", section: null }, 2);
  assert.deepEqual([bulk.locationId, bulk.section, bulk.reason], ["bulk", "Row 2", "bulk"]);
  const nowhere = recommendPutBack(map(full, place("Unassigned", { unassigned: true, parentId: null })), { locationId: "box", section: null }, 2);
  assert.deepEqual([nowhere.locationId, nowhere.reason], ["Unassigned", "unassigned"]);
  assert.equal(recommendPutBack(map(full), { locationId: "box", section: null }, 2).locationId, UNASSIGNED);
});

test("an illegal original spot is never recommended, even with room", () => {
  const places = map(place("box", { legal: false }), place("next box"));
  const spot = recommendPutBack(places, { locationId: "box", section: null }, 1);
  assert.deepEqual([spot.locationId, spot.reason], ["next box", "nearby"]);
});

test("recommendations in one list never overfill a section", () => {
  const places = map(place("box", { sections: [{ name: "Row 1", capacity: 5 }, { name: "Row 2", capacity: 5 }], usedBy: { "row 1": 1 } }));
  const first = recommendPutBack(places, { locationId: "box", section: "Row 1" }, 3);
  reservePutBack(places, first, 3);
  const second = recommendPutBack(places, { locationId: "box", section: "Row 1" }, 3);
  assert.equal(first.section, "Row 1");
  assert.equal(second.section, "Row 2");
  assert.equal(placeRoom(places.get("box")!, "Row 1"), 1);
});

test("a location capacity limits every section", () => {
  const box = place("box", { capacity: 12, sections: rows, usedBy: { "row 1": 5, "row 2": 5 } });
  assert.equal(placeRoom(box, "Row 1"), 2);
  assert.equal(placeRoom(place("open"), null), null);
});

test("room is checked again under the location lock when cards move", () => {
  const source = readFileSync("lib/trade-put-back.ts", "utf8");
  assert.match(source, /lockAndReadInventoryCapacity\(tx/);
  assert.match(source, /capacity\.remaining < quantity/);
  const holding = readFileSync("lib/trade-pull-holding.ts", "utf8");
  assert.match(holding, /claimPutBackSpot\(tx, actor\.playerId, spot, held\.quantity\)/);
});
