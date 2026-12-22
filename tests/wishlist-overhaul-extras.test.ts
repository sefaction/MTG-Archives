import assert from "node:assert/strict";
import test from "node:test";
import { deckShortageRequests } from "../lib/deck-shortage-requests";
import { suggestBalance, tradeGap } from "../lib/trade-balance";
import { wishCategoryCsv } from "../lib/wish-category-csv";

const match = (over: Record<string, unknown>) => ({
  kind: "matches" as const, direction: "want" as const, memberPlayerId: "p1", requested: false, inventoryItemId: "i1",
  available: 2, member: "Ana", reasons: [{ label: "Deck needs", quantity: 3 }], ...over,
});

test("deck shortages ask the member with the most spare copies, once per card", () => {
  const result = deckShortageRequests([
    { name: "Bolt", wish: match({ inventoryItemId: "a", available: 1, member: "Ana" }) },
    { name: "bolt", wish: match({ inventoryItemId: "b", available: 4, member: "Ben", memberPlayerId: "p2" }) },
    { name: "Sol Ring", wish: match({ inventoryItemId: "c", reasons: [{ label: "Manual wishes", quantity: 1 }] }) },
    { name: "Ponder", wish: match({ inventoryItemId: "d", memberPlayerId: null }) },
    { name: "Opt", wish: match({ inventoryItemId: "e" }) },
    { name: "Opt", wish: match({ inventoryItemId: "f", requested: true }) },
  ]);
  // Bolt goes to Ben for the 3-copy shortage; non-deck, unlinked and already requested cards are skipped.
  assert.deepEqual(result, { requests: [{ inventoryItemId: "b", quantity: 3 }], copies: 3, members: 1 });
});

test("the trade gap counts known value only", () => {
  assert.equal(tradeGap({ offered: [{ id: "a", quantity: 2, priceAmount: 1 }],
    requested: [{ id: "b", quantity: 1, priceAmount: 10 }, { id: "c", quantity: 1, priceAmount: null }] }), 8);
});

test("balance suggestions close the gap without overshooting and skip unpriced or drafted cards", () => {
  const candidates = [
    { key: "big", id: "1", priceAmount: 20, maxQuantity: 1 },
    { key: "mid", id: "2", priceAmount: 3, maxQuantity: 4 },
    { key: "free", id: "3", priceAmount: null, maxQuantity: 1 },
    { key: "drafted", id: "4", priceAmount: 5, maxQuantity: 1 },
  ];
  assert.deepEqual(suggestBalance(10, candidates, new Set(["4"])), { picks: [{ key: "mid", quantity: 3 }], total: 9 });
  assert.deepEqual(suggestBalance(0.4, candidates, new Set()), { picks: [], total: 0 });
  assert.deepEqual(suggestBalance(-5, candidates, new Set()), { picks: [], total: 0 });
});

test("category CSVs carry the tab's own columns and neutralise formulas", () => {
  const base = { id: "x", cardId: "c", quantity: 2, currentOwnerId: "", currentOwner: "", setCode: "ABC", collectorNumber: "7",
    foilStatus: "FOIL" as const, preferredPriceLabel: "$1.00" };
  const csv = wishCategoryCsv("matches", [{ ...base, cardName: "=Bolt", categoryWish: { kind: "matches", id: "m",
    direction: "want", member: "Ana", memberPlayerId: "p", inventoryItemId: "i", available: 2,
    reasons: [{ label: "Deck needs", quantity: 3 }], suggested: 2, finish: "foil", printingLabel: "", inventoryHref: "",
    requested: true } } as never]);
  assert.equal(csv, "Card Name,Set,Collector Number,Finish,Member,Available,Wanted For,Requested,Price\n'=Bolt,ABC,7,foil,Ana,2,Deck needs x 3,Yes,$1.00\n");
  const members = wishCategoryCsv("members", [{ ...base, cardName: "Opt", categoryWish: { kind: "members", id: "w", quantity: 2,
    memberName: "Ben", memberPlayerId: "p", notes: "@trade", printingLabel: "" } } as never]);
  assert.match(members, /^Card Name,Set,Collector Number,Finish,Wanted,Member,Notes,Price\nOpt,ABC,7,foil,2,Ben,'@trade,\$1\.00\n$/);
});
