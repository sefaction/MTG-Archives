import assert from "node:assert/strict";
import test from "node:test";
import { DeckSection } from "@prisma/client";
import { deckShortcut, isPendingRow, parseQuickAdd, pendingRowKey, withQuickAddition, withRowEdit, type QuickAddOption } from "../lib/deck-quick-add-rows";

const option = (cardId: string, name: string, typeLine: string, owned = 0) =>
  ({ cardId, name, owned, card: { id: cardId, name, typeLine } }) as QuickAddOption;

test("quick add reads a leading count and leaves numbers in names alone", () => {
  assert.deepEqual(parseQuickAdd("Sol Ring"), { quantity: 1, name: "Sol Ring" });
  assert.deepEqual(parseQuickAdd(" 4 Forest "), { quantity: 4, name: "Forest" });
  assert.deepEqual(parseQuickAdd("12x Forest"), { quantity: 12, name: "Forest" });
  assert.deepEqual(parseQuickAdd("1996 World Champion"), { quantity: 1, name: "1996 World Champion" });
  assert.deepEqual(parseQuickAdd("+2 Mace"), { quantity: 1, name: "+2 Mace" });
  assert.equal(parseQuickAdd("0 Forest").quantity, 1);
});

test("quick add shows at once, joins the same printing in the same section and marks unsaved rows", () => {
  const ring = option("ring", "Sol Ring", "Artifact", 1);
  const one = withQuickAddition([], { option: ring, quantity: 1, section: DeckSection.MAINBOARD });
  assert.ok(isPendingRow(one[0].id));
  assert.equal(one[0].missing, 0);
  const saved = [{ ...one[0], id: "saved" }];
  const two = withQuickAddition(saved, { option: ring, quantity: 2, section: DeckSection.MAINBOARD });
  assert.deepEqual(two.map((row) => [row.id, row.quantity]), [["saved", 3]]);
  const side = withQuickAddition(saved, { option: ring, quantity: 1, section: DeckSection.SIDEBOARD });
  assert.equal(side.length, 2);
  const forest = withQuickAddition([], { option: option("f", "Forest", "Basic Land — Forest"), quantity: 9, section: DeckSection.MAINBOARD });
  assert.equal(forest[0].missing, 0);
});

test("quick edits show at once, join matching entries and follow unsaved rows", () => {
  const add = (section: DeckSection, quantity: number) =>
    withQuickAddition([], { option: option("ring", "Sol Ring", "Artifact", 1), quantity, section })[0];
  const main = { ...add(DeckSection.MAINBOARD, 2), id: "main" }, side = { ...add(DeckSection.SIDEBOARD, 1), id: "side" };
  const count = (by: 1 | -1) => ({ rowId: "main", change: { kind: "count" as const, by } });
  assert.deepEqual(withRowEdit([main, side], count(1)).map((row) => [row.id, row.quantity, row.missing]), [["main", 3, 2], ["side", 1, 0]]);
  const one = withRowEdit([main, side], count(-1));
  assert.deepEqual([one[0].quantity, one[0].missing], [1, 0]);
  assert.deepEqual(withRowEdit(one, count(-1)).map((row) => row.id), ["side"], "one fewer than one removes the entry");
  const moved = withRowEdit([main, side], { rowId: "main", change: { kind: "section", section: DeckSection.SIDEBOARD } });
  assert.deepEqual(moved.map((row) => [row.id, row.quantity]), [["side", 3]]);
  const commander = withRowEdit([main], { rowId: "main", change: { kind: "section", section: DeckSection.COMMANDER } });
  assert.equal(commander[0].isCommander, true);
  const unsaved = withRowEdit([add(DeckSection.MAINBOARD, 1)], { rowId: "pending:MAINBOARD:ring", change: { kind: "section", section: DeckSection.SIDEBOARD } });
  assert.deepEqual(pendingRowKey(unsaved[0].id), { section: "SIDEBOARD", cardId: "ring" });
  assert.equal(pendingRowKey("saved"), null);
  assert.deepEqual(withRowEdit([main], { rowId: "gone", change: { kind: "remove" } }), [main]);
});

test("deck shortcuts ignore keys that mean nothing here", () => {
  assert.equal(deckShortcut("="), "more");
  assert.equal(deckShortcut("S"), "SIDEBOARD");
  assert.equal(deckShortcut("Delete"), "remove");
  for (const key of ["Backspace", "Enter", "x", "toString", "constructor"]) assert.equal(deckShortcut(key), undefined);
});
