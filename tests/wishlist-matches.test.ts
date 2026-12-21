import assert from "node:assert/strict";
import test from "node:test";
import { deckShortages } from "../lib/wishlist-matches";

test("a deck only needs the copies missing across all acceptable printings", () => {
  const cardIds = ["first", "second"];
  const demand = [{ cardIds, quantity: 4 }];
  const stock = new Map([["first", 1], ["second", 2], ["unrelated", 20]]);
  assert.deepEqual(deckShortages(demand, stock), new Map([["first", 1], ["second", 1]]));
  assert.equal(stock.get("first"), 1);
  stock.set("first", 2);
  assert.equal(deckShortages(demand, stock).size, 0);
  stock.set("first", 5);
  assert.equal(deckShortages(demand, stock).size, 0);
});

test("a spare cannot cover two decks or be spent again by a name-only row", () => {
  const demand = [
    { cardIds: ["a", "b"], quantity: 2 },
    { cardIds: ["a", "b"], quantity: 2 },
    { cardIds: ["a", "b", "c"], quantity: 1 },
  ];
  assert.deepEqual(deckShortages(demand, new Map([["a", 3]])), new Map([["a", 2], ["b", 2], ["c", 1]]));
  assert.deepEqual(deckShortages(demand, new Map([["b", 3], ["c", 1]])), new Map([["a", 1], ["b", 1]]));
  assert.deepEqual(deckShortages(demand, new Map()), new Map([["a", 5], ["b", 5], ["c", 1]]));
});
