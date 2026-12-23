import assert from "node:assert/strict";
import test from "node:test";
import { deckPreferences, preferencesChange, proxyBalance, proxyChange } from "../lib/connector-deck-settings";

test("a proxy fills a planned slot without reducing the need for real copies", () => {
  assert.deepEqual(proxyBalance(4, 1, 2), {planned: 4, committed: 1, proxies: 2, unfilled: 1, realNeeded: 3});
  for (let planned = 1; planned <= 8; planned++) {
    for (let held = 0; held <= planned; held++) {
      for (let recorded = 0; recorded <= 8; recorded++) {
        const row = proxyBalance(planned, held, recorded);
        assert.equal(row.committed + row.proxies + row.unfilled, planned);
        assert.equal(row.realNeeded, planned - held);
        assert(row.unfilled >= 0);
      }
    }
  }
});

test("patching a goal leaves hard constraints unchanged", () => {
  const before = deckPreferences.parse({ownedOnly: true, lockedRowIds: ["row"]});
  const {patch} = preferencesChange.parse({kind: "set_deck_preferences", deckId: "one", patch: {goals: ["tokens"]}});
  assert.deepEqual(deckPreferences.parse({...before, ...patch}), {...before, goals: ["tokens"]});
  assert.throws(() => deckPreferences.parse({lockedRowIds: ["row","row"]}));
  assert.throws(() => deckPreferences.parse({budgetUsd: -1}));
  assert.throws(() => proxyChange.parse({kind: "set_deck_proxy", deckId: "one", deckCardId: "row", quantity: -1}));
});
