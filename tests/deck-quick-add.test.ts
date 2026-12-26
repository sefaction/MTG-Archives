import assert from "node:assert/strict";
import test from "node:test";
import { DeckSection } from "@prisma/client";
import { isPendingRow, parseQuickAdd, withQuickAddition, type QuickAddOption } from "../lib/deck-quick-add-rows";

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
