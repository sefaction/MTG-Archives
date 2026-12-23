import assert from "node:assert/strict";
import test from "node:test";
import { type AvailableLot, stockCounts } from "../lib/connector-availability-stock";
import { buildFromPoolInput, recentUpgradesInput } from "../lib/connector-build";
import { draftFromLots } from "../lib/connector-build-pool";

function card(id: string, overrides: Partial<AvailableLot["card"]> = {}): AvailableLot {
  return {
    id, cardId: id, identity: "oracle:" + id, quantity: 1, ...stockCounts(1, 0, false, true),
    card: {
      name: id, id, setCode: "tst", collectorNumber: "1", oracleId: id, layout: "normal",
      rarity: "rare", manaCost: "{W}", manaValue: 1, typeLine: "Creature — Human", colors: ["W"],
      colorIdentity: ["W"], games: ["paper"], legalities: { commander: "legal" }, cardFaces: [],
      oracleText: "Draw a card.", keywords: [], digital: false, oversized: false, producedMana: null, ...overrides,
    },
    location: "Box", locationId: "box", section: "A", sectionRank: 0, active: true, deckId: null,
    isBulk: true, finish: "NONFOIL", condition: "NM", language: "EN", sourceType: "MANUAL",
    createdAt: new Date(0), quote: null,
  };
}

const leader = card("Leader", { typeLine: "Legendary Creature — Human" });
const input = buildFromPoolInput.parse({ theme: "human" });

test("an automatic draft excludes banned, duplicate, off-color, unknown and held cards", () => {
  const plan = draftFromLots([
    leader, card("A"), card("B", { name: "A" }), card("Blue", { colorIdentity: ["U"] }),
    card("Unknown", { colorIdentity: null }), card("Banned", { legalities: { commander: "banned" } }),
    { ...card("Held"), ...stockCounts(1, 1, false, true) },
  ], input);
  assert.equal(plan.shortage, 98);
  assert.equal(plan.previewChange, null);
  assert.deepEqual(plan.commanders, ["Leader"]);
  assert.equal(plan.route?.length, 2);
  assert.equal(plan.landShortage, 37);
});

test("chosen commanders must be available, distinct and a supported pair", () => {
  const chosen = buildFromPoolInput.parse({ commanderCardIds: ["Leader", "Second"] });
  assert.equal(draftFromLots([leader], chosen).shortage, 100);
  assert.equal(draftFromLots([leader, card("Second", { typeLine: leader.card.typeLine })], chosen).shortage, 100);
  assert.equal(draftFromLots([leader], { ...input, excludeCardIds: ["Leader"] }).shortage, 100);
  const basic = card("Plains", { name: "Plains", typeLine: "Basic Land — Plains", producedMana: ["W"] });
  const plan = draftFromLots([leader, { ...basic, quantity: 6, ...stockCounts(6, 2, false, true) }], input);
  assert.equal(plan.landShortage, 33);
  assert.equal(plan.route?.find(pick => pick.inventoryItemId === "Plains")?.quantity, 4);
});

test("pool and acquisition requests cannot set an owner or save a deck", () => {
  assert(!buildFromPoolInput.safeParse({ playerId: "other" }).success);
  assert(!buildFromPoolInput.safeParse({ save: true }).success);
  assert(!buildFromPoolInput.safeParse({ commanderCardIds: ["a", "b", "c"] }).success);
  assert(!recentUpgradesInput.safeParse({ acquiredSince: "today" }).success);
  assert(!recentUpgradesInput.safeParse({ scanBatchNumber: 0 }).success);
});
