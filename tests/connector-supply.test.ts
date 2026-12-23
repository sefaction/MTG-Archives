import assert from "node:assert/strict";
import test from "node:test";
import { costs, proposePurchases, purchasePrioritiesInput } from "../lib/connector-supply";
import { priceFor } from "../lib/connector-supply-source";

const decks = ["A", "B"].map(deckId => ({ deckId, name: deckId, budgetUsd: null }));
const rows = [
  { deckId: "A", deckCardId: "a", name: "Shared", priority: 0, quantity: 6, proxies: 1, unitUsd: 0.1 },
  { deckId: "B", deckCardId: "b", name: "Shared", priority: 1, quantity: 1, proxies: 0, unitUsd: 0.2 },
];

test("shared card purchases have one beneficiary, budget and remaining quantity per copy", () => {
  const settings = purchasePrioritiesInput.parse({ deckIds: ["A", "B"] });
  assert.equal(settings.limit, 5);
  const cheap = proposePurchases(rows, decks, 0.3, 5, false);
  const spread = proposePurchases(rows, decks, 0.3, 5, true);
  assert.equal(cheap.decksHelped, 1);
  assert.equal(spread.decksHelped, 2);
  assert.deepEqual(cheap.proposals.map(p => p.remainingOverall), [6, 5, 4]);
  assert.deepEqual(spread.proposals.map(p => p.remainingOverall), [6, 5]);
  assert.equal(spread.spentUsd, 0.3);
  assert.equal(proposePurchases(rows, decks, null, 5, false).proposals.length, 5);
  assert.equal(proposePurchases(rows, decks, 0, 5, true).proposals.length, 0);
  assert.equal(proposePurchases(rows, [{ ...decks[0], budgetUsd: 0.1 }, decks[1]], null, 5, false).proposals.length, 2);
  assert.equal(costs(rows, null).knownCostUsd, 0.8);
  assert.equal(costs([{ ...rows[0], unitUsd: null }], null).completeCostUsd, null);
  assert(!purchasePrioritiesInput.safeParse({ deckIds: ["A", "A"] }).success);
});

test("price source, age, currency and finish remain distinct", () => {
  const now = Date.UTC(2026, 11, 20), day = 86_400_000;
  const card = { prices: { usd: "0.25" }, priceLastFetchedAt: new Date(now - day) };
  assert.equal(priceFor(card, "NONFOIL", null, 1, now).status, "current");
  assert.equal(priceFor(card, "FOIL", null, 1, now).status, "missing");
  assert.equal(priceFor(card, "ETCHED", null, 1, now).status, "missing");
  assert.equal(priceFor({ ...card, priceLastFetchedAt: null }, "NONFOIL", null, 1, now).status, "undated");
  assert.equal(priceFor(card, "NONFOIL", null, 1, now + 1).status, "stale");
  const european = { ...card, prices: { mtgjson: { cardmarket: { normal: {
    retail: { EUR: { amount: 2.35, observedDate: new Date(now).toISOString() } },
  } } } } };
  const quote = priceFor(european, "NONFOIL", "cardmarket", 1, now);
  assert.equal(quote.status, "other_currency");
  assert.equal(quote.quote?.provider, "cardmarket");
  assert.equal(quote.quote?.currency, "EUR");
});
