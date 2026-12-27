import assert from "node:assert/strict";
import test from "node:test";
import { boxPacks, boxShortage, monthTotals, productLabel, readMonthBoxes } from "../lib/league-boxes";

const box = (product: string, boxes: number, packsPerBox: number, packsPerPlayer: number, leftoverToPrizes = true) => ({ product, boxes, packsPerBox, packsPerPlayer, leftoverToPrizes });

test("prize packs are what every product leaves over, unless it is kept out", () => {
  assert.deepEqual(boxPacks(box("rfr", 2, 30, 3), 8), { bought: 60, opened: 24, left: 36, boxesNeeded: 1 });
  assert.deepEqual(monthTotals([box("rfr", 2, 30, 3), box("Mystery Booster", 2, 24, 6)], 8), { setCode: "RFR + Mystery Booster", packsPerPlayer: 9, prizePacks: 36 });
  assert.equal(monthTotals([box("rfr", 2, 30, 3, false)], 8).prizePacks, 0);
  assert.equal(monthTotals([{ ...box("", 2, 30, 3), product: null }], 8).setCode, null);
});

test("too few boxes says how many are needed", () => {
  assert.equal(boxShortage(box("rfr", 2, 30, 7), 8), "", "56 of 60");
  assert.match(boxShortage(box("rfr", 1, 30, 7), 8), /^RFR: 8 players need 56 packs, but 1 box has 30\. You need 2 boxes\.$/);
});

test("a set code is shown in capitals and a name as typed", () => {
  assert.deepEqual([productLabel("rfr"), productLabel("Mystery Booster"), productLabel(null)], ["RFR", "Mystery Booster", "Set not chosen"]);
});

test("every product needs a name and whole numbers, and is listed once", () => {
  const read = (...rows: object[]) => () => readMonthBoxes(JSON.stringify(rows));
  assert.deepEqual(read({ product: " rfr ", boxes: "2", packsPerBox: "30", packsPerPlayer: "0" })(), [box("rfr", 2, 30, 0)]);
  for (const bad of ["", "null", "[]", "{"]) assert.throws(() => readMonthBoxes(bad), /at least one product/);
  assert.throws(read({ ...box("", 2, 30, 3) }), /set code or name/);
  assert.throws(read({ ...box("rfr", 0, 30, 3) }), /boxes bought/);
  assert.throws(read({ ...box("rfr", 2, 30, 3), packsPerBox: "" }), /packs per box/);
  assert.throws(read({ ...box("rfr", 2, 30, 1.5) }), /packs per player/);
  assert.throws(read(box("rfr", 2, 30, 3), box("RFR", 2, 30, 3)), /listed once/);
});
