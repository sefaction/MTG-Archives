import assert from "node:assert/strict";
import test from "node:test";
import { availableCardsInput, crossDeckDemandInput, proxyReplacementsInput, type AvailableLot, type DeckNeed } from "../lib/connector-availability";
import { matchesSearch, totals } from "../lib/connector-availability-search";
import { playablePaper, stockCounts } from "../lib/connector-availability-stock";
import { planReplacements, spareStock } from "../lib/connector-availability-decks";

function lot(id: string, quantity = 1): AvailableLot {
  return {
    id, cardId: id, identity: "oracle:one", quantity, ...stockCounts(quantity, 0, false, true),
    card: {
      id, name: "Fire // Ice", setCode: "tst", collectorNumber: "1", oracleId: "one", rarity: "rare",
      manaCost: null, oracleText: null, typeLine: "Instant // Instant", manaValue: 4, layout: "split",
      games: ["paper"], digital: false, oversized: false, producedMana: null, colors: ["U", "R"],
      keywords: [], colorIdentity: ["U", "R"], legalities: { modern: "legal" },
      cardFaces: [{ name: "Ice", type_line: "Instant", oracle_text: "Tap target permanent.", mana_cost: "{1}{U}" }],
    },
    location: "Box", locationId: "box", section: "Top", sectionRank: 0, isBulk: false, deckId: null, active: true,
    language: "EN", condition: "NM", finish: "NONFOIL", sourceType: "MANUAL", createdAt: new Date(0),
    quote: { amount: 3.45, currency: "USD", provider: "scryfall", observedAt: "2026-01-01T00:00:00Z" },
  };
}

function need(deck: string, cardId: string): DeckNeed {
  return {
    deckId: deck, deckName: deck, deckCardId: deck + "-row", identity: "oracle:one",
    cardId, name: "Fire // Ice", section: "MAINBOARD", quantity: 1, missing: 1,
    proxies: 1, committed: 0, unfilled: 0, locked: false,
  };
}

test("physical counts are disjoint even on reserved deck copies and over-reserved stacks", () => {
  const item = lot("one");
  assert.deepEqual(totals([
    { ...item, ...stockCounts(1, 1, true, false) },
    { ...item, ...stockCounts(1, 10, false, true) },
    { ...item, ...stockCounts(1, 0, false, false) },
    lot("free", 3),
  ]), { owned: 6, committed: 1, reserved: 1, reservedInDeck: 1, restricted: 1, usable: 3 });
});

test("split and modal face text is searchable, with card-wide identity, mana value and legality", () => {
  const { card } = lot("one");
  const query = availableCardsInput.parse({ rulesText: "tap target", manaCost: "{U}", name: "ice",
    typeLine: "instant", maxManaValue: 4, colorIdentity: ["R", "U"], format: "Modern" });
  assert(matchesSearch(card, query));
  assert(!matchesSearch(card, { ...query, colorIdentity: ["U"] }));
  assert(!matchesSearch({ ...card, manaValue: null }, query));
  assert(!matchesSearch({ ...card, legalities: null }, query));
  assert(matchesSearch({ ...card, layout: "modal_dfc", typeLine: "Creature", cardFaces: [
    { name: "Back", typeLine: "Land", oracleText: "Add one mana" },
  ] }, availableCardsInput.parse({ typeLine: "land", rulesText: "add one" })));
  for (const variant of [{ layout: "token" }, { typeLine: "Token Artifact" }, { games: ["arena"] }, { digital: true }])
    assert(!playablePaper({ ...card, ...variant }));
  assert(!availableCardsInput.safeParse({ playerId: "unauthorized" }).success);
  assert(!crossDeckDemandInput.safeParse({ limit: 101 }).success);
  assert(!proxyReplacementsInput.safeParse({ priorityDeckIds: Array(101).fill("a") }).success);
});

test("exact printings win ties, deck priority can override, and conflicts cannot reuse a copy", () => {
  const requests = [need("A", "other"), need("B", "exact")];
  const stock = [lot("exact")];
  const exact = planReplacements(requests, stock, [], false);
  assert.equal(exact[0].blocked, "Competing proxy request");
  assert.equal(exact[1].picks[0].exact, true);
  const preferred = planReplacements(requests, stock, ["A"], false);
  assert.equal(preferred[0].picks[0].exact, false);
  assert.equal(preferred[1].allocated, 0);
  assert.equal(planReplacements(requests, stock, ["A"], true)[0].blocked, "Only alternate printings available");
  assert.equal(planReplacements([{ ...requests[0], locked: true }], stock, [], false)[0].allocated, 0);
  assert.equal(planReplacements(requests, [{ ...stock[0], ...stockCounts(1, 0, true, false) }], [], false)[0].blocked, "Committed elsewhere");
  assert.equal(planReplacements([{ ...requests[0], proxies: 0 }], stock, [], false).length, 0);
});

test("price ranking uses only dated USD and no copy is spare while meeting a plan", () => {
  const stock = spareStock([lot("exact", 2), { ...lot("other"), quote: null },
    { ...lot("undated"), quote: { ...lot("x").quote!, observedAt: null } }], [need("A", "exact")]);
  assert.equal(stock.unused, 4);
  assert.equal(stock.planned, 1);
  assert.equal(stock.spare, 3);
  assert.equal(stock.knownSpareValueUsd, 3.45);
  assert.equal(stock.unpricedSpare, 2);
});
