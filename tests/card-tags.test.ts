import assert from "node:assert/strict";
import test from "node:test";
import { cleanCardTags, splitTags } from "../lib/card-tags";
import { formatDecklistText } from "../lib/deck-export";
import { buildDeckGroups, type DeckViewRow } from "../lib/deck-view";

test("tags survive a trip through the text editor", () => {
  const line = formatDecklistText([{ cardName: "Sol Ring", quantity: 1, section: "MAINBOARD", tags: ["Ramp", "Mana rock"], card: null }]).trim().split("\n").at(-1)!;
  assert.equal(line, "1 Sol Ring #Ramp #Mana rock");
  assert.deepEqual(splitTags(line), { line: "1 Sol Ring", tags: ["Ramp", "Mana rock"] });
  assert.deepEqual(splitTags("1 Sol Ring #12"), { line: "1 Sol Ring #12", tags: [] });
  assert.deepEqual(cleanCardTags(["Ramp", "RAMP", "", "a#b"]), ["Ramp", "a b"]);
});

test("a card shows under each of its tags", () => {
  const row = { id: "a", cardName: "A", section: "MAINBOARD", quantity: 1, tags: ["Ramp", "Draw"], card: null } as unknown as DeckViewRow;
  const plain = { ...row, id: "b", cardName: "B", tags: [] };
  assert.deepEqual(buildDeckGroups([row, plain], "tag", "name").map((group) => [group.label, group.quantity]), [["Draw", 1], ["Ramp", 1], ["Untagged", 1]]);
});
