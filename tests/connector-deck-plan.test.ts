import assert from "node:assert/strict";
import test from "node:test";
import type { Prisma } from "@prisma/client";
import { formatDecklistText } from "../lib/deck-export";
import { importedPlanRows, reviewDeckImport } from "../lib/connector-deck-plan-import";
import {
  alignPlanRows, checkPlanEdits, diffPlanRows, editPlanRows, printingFields, type PlanRow,
} from "../lib/connector-deck-plan-rows";

const first = { id: "one", name: "Lightning Bolt", setCode: "m10", collectorNumber: "146",
  oracleId: "bolt", scryfallId: "s-one", prices: { usd: "5" } };
const other = { ...first, id: "other", setCode: "2x2", collectorNumber: "117", prices: { usd: "1" } };
const double = { ...first, id: "both", name: "Fire // Ice", oracleId: "both" };
const snow = { ...first, id: "snow", name: "Ice", oracleId: "snow" };
const card = (id: string, quantity: number): PlanRow => ({
  ...printingFields(first), id, section: "MAINBOARD", quantity, requestedFinish: null, notes: "Keep this note", isCommander: false,
});
const tx = {
  user: { findUniqueOrThrow: async () => ({ playerId: "mine" }) },
  card: { findMany: async () => [other, first, snow, double] },
  inventoryItem: { groupBy: async (query: { where: { currentOwnerId: string } }) => {
    assert.equal(query.where.currentOwnerId, "mine");
    return [{ cardId: first.id, _sum: { quantity: 1 } }];
  } },
} as unknown as Prisma.TransactionClient;

test("a dry run separates ambiguous and unknown lines without accepting mismatched manual choices", async () => {
  const text = "\nDeck\n1 Ice\n2 Unknown\n1 Lightning Bolt (M10) 999\n0 Lightning Bolt";
  const review = await reviewDeckImport(tx, "member", { text, policy: "owned-then-cheapest" });
  assert.deepEqual(review.ambiguous.map(line => line.lineNumber), [3]);
  assert.deepEqual(review.rejected.map(line => line.lineNumber), [4, 5, 6]);
  assert.throws(() => importedPlanRows(review), /3, 4, 5, 6/);
  const selected = (cardId: string) => reviewDeckImport(tx, "member", {
    text: "1 Ice", policy: "owned-then-cheapest", selections: [{ lineNumber: 1, cardId }],
  });
  assert.equal((await selected("snow")).resolved[0].row.cardId, "snow");
  assert.equal((await selected("one")).rejected.length, 1);
});

test("per-import owner policies use owned quantity or cheapest playable printing and honor exact hints", async () => {
  const text = "2 Lightning Bolt\n1 Lightning Bolt (2X2) 117";
  const byOwner = await reviewDeckImport(tx, "member", { text, policy: "owned-then-cheapest" });
  assert.deepEqual(byOwner.resolved.map(line => line.row.cardId), ["one", "other"]);
  const cheapest = await reviewDeckImport(tx, "member", { text, policy: "cheapest-only" });
  assert.deepEqual(cheapest.resolved.map(line => line.row.cardId), ["other", "other"]);
  assert.equal((await reviewDeckImport(tx, "member", { text: "1 Fire", policy: "owned-only" })).rejected.length, 1);
});

test("repeated rows combine within a section and finish, exported requests round-trip without stock", async () => {
  const text = "Commander\n1 Lightning Bolt (M10) 146 *E*\nDeck\n2 Lightning Bolt *F*\n1 Lightning Bolt *F*\n1 Lightning Bolt\nSideboard\n1 Lightning Bolt";
  const parse = async (text: string) => importedPlanRows(await reviewDeckImport(tx, "member", { text, policy: "owned-then-cheapest" }));
  const rows = await parse(text);
  const fields = (row: PlanRow) => [row.section, row.quantity, row.cardId, row.requestedFinish, row.isCommander];
  assert.deepEqual(rows.map(fields), [
    ["COMMANDER", 1, "one", "ETCHED", true], ["MAINBOARD", 3, "one", "FOIL", false],
    ["MAINBOARD", 1, "one", null, false], ["SIDEBOARD", 1, "one", null, false],
  ]);
  const exported = formatDecklistText(rows.map(row => ({ ...row, card: first })));
  assert.deepEqual((await parse(exported)).map(fields), rows.map(fields));
});

test("row edits preserve untargeted printings, commanders and notes, and reject duplicate or foreign IDs", () => {
  const commander = { ...card("a", 1), isCommander: true, section: "COMMANDER" as const };
  const rows = [commander, card("b", 2), { ...card("c", 1), ...printingFields(other) }];
  const next = editPlanRows(rows, [
    { type: "remove", rowId: "c" },
    { type: "set", rowId: "b", quantity: 1, section: "SIDEBOARD" },
    { type: "add", cardId: "snow", quantity: 2, section: "MAINBOARD" },
  ], [snow]);
  const diff = diffPlanRows(rows, next);
  assert.deepEqual(next[0], commander);
  assert.equal(diff.removed[0].cardId, other.id);
  assert.equal(diff.moved[0].after.notes, "Keep this note");
  assert.equal(diff.added[0].cardName, "Ice");
  assert.equal(diff.after.deckQuantity, 3);
  assert.equal(diff.after.sections.SIDEBOARD, 1);
  for (const rowIds of [["invalid"], ["b", "b"]])
    assert.throws(() => editPlanRows(rows, rowIds.map(rowId => ({ type: "remove", rowId })), []), /each current/);
});

test("a cut, swap or move cannot strand commitments or erase a locked or proxy row", () => {
  const before = [card("source", 2)];
  const settings = { lockedRowIds: [] as string[], excludedCardIds: [] as string[] };
  for (const after of [[], [card("source", 1)], [{ ...before[0], ...printingFields(other) }],
    [{ ...before[0], section: "MAYBEBOARD" as const }]]) {
    const diff = diffPlanRows(before, after);
    assert.throws(() => checkPlanEdits(diff, settings, new Map(), new Map([["source", 2]])), /uncommit_deck_card/);
    assert.throws(() => checkPlanEdits(diff, { ...settings, lockedRowIds: ["source"] }, new Map(), new Map()), /locked/);
    assert.throws(() => checkPlanEdits(diff, settings, new Map([["source", 1]]), new Map()), /proxy/);
  }
  assert.throws(() => checkPlanEdits(diffPlanRows([], before), { ...settings, excludedCardIds: ["one"] }, new Map(), new Map()), /excluded/);
  assert.doesNotThrow(() => checkPlanEdits(diffPlanRows(before, [card("source", 1)]), settings, new Map(), new Map([["source", 1]])));
});

test("comparing a clone matches distinct IDs and distinguishes changes, removals, additions and moves", () => {
  const before = [card("a", 2), { ...card("b", 1), ...printingFields(other) }, { ...card("c", 1), ...printingFields(double) }];
  const after = [card("x", 1), { ...before[1], id: "y", section: "SIDEBOARD" as const }, { ...card("z", 1), ...printingFields(snow) }];
  const diff = diffPlanRows(before, after, true);
  assert.equal(diff.changed[0].after.id, "x");
  assert.equal(diff.changed[0].after.quantity, 1);
  assert.equal(diff.moved[0].after.section, "SIDEBOARD");
  assert.equal(diff.removed[0].cardId, "both");
  assert.equal(diff.added[0].cardId, "snow");
  assert.equal(alignPlanRows(before, [{ ...card("new", 1), notes: null }], true)[0].notes, before[0].notes);
});
