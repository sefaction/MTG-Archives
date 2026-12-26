import assert from "node:assert/strict";
import test from "node:test";
import type { PrismaClient } from "@prisma/client";
import { leagueDeckCards } from "../lib/league-deck-cards";
import { resultsFromPlaces, submitDeckQuestion } from "../lib/league-season-rules";

const card = (name: string, typeLine: string, colorIdentity: string[] = []) =>
  ({ name, typeLine, colorIdentity, manaCost: null, imageUri: null, cardFaces: null });
const entry = (cardId: string, cardName: string, quantity: number, section: "MAINBOARD" | "MAYBEBOARD" = "MAINBOARD") =>
  ({ cardId, cardName, quantity, section, card: null });

test("a player's League cards are one row per name, only theirs, with deck counts and basic lands apart", async () => {
  let where: unknown;
  const db = {
    inventoryItem: { findMany: async (query: { where: unknown }) => {
      where = query.where;
      return [
        { cardId: "elf-a", quantity: 1, card: card("Elf", "Creature — Elf", ["G"]) },
        { cardId: "elf-b", quantity: 2, card: card("Elf", "Creature — Elf", ["G"]) },
        { cardId: "forest-pack", quantity: 1, card: card("Forest", "Basic Land — Forest", ["G"]) },
        { cardId: "ring", quantity: 1, card: card("Sol Ring", "Artifact") },
      ];
    } },
    card: { findMany: async () => [{ id: "forest-new", name: "Forest" }, { id: "island-new", name: "Island" }] },
  } as unknown as Pick<PrismaClient, "inventoryItem" | "card">;
  const { cards, lands } = await leagueDeckCards(db, "league", "player", [
    entry("elf-b", "Elf", 1), entry("ring", "Sol Ring", 1, "MAYBEBOARD"), entry("forest-old", "Forest", 9),
  ]);
  assert.deepEqual(where, {
    quantity: { gt: 0 }, location: { commanderLeagueLinks: { some: { leagueId: "league" } } }, currentOwnerId: "player",
  });
  assert.deepEqual(cards.map(({ name, owned, inDeck }) => [name, owned, inDeck]), [["Elf", 3, 1], ["Sol Ring", 1, 0]]);
  // The printing already in the deck is reused, and a land missing from the catalog is left out.
  assert.deepEqual(lands, [
    { cardId: "island-new", name: "Island", inDeck: 0 },
    { cardId: "forest-old", name: "Forest", inDeck: 9 },
  ]);
});

test("finishing places decide wins and draws", () => {
  assert.deepEqual(resultsFromPlaces([2, 1, 4, 3]), ["LOSS", "WIN", "LOSS", "LOSS"]);
  assert.deepEqual(resultsFromPlaces([1, 1, 3, 4]), ["DRAW", "DRAW", "LOSS", "LOSS"]);
  assert.throws(() => resultsFromPlaces([2, 2, 3, 4]), /finished first/);
});

test("submitting an unfinished deck says so", () => {
  assert.doesNotMatch(submitDeckQuestion("Elves", 100, "January"), /normally/);
  assert.match(submitDeckQuestion("Elves", 2, "January"), /Submit Elves for January\? It has 2 cards\. A Commander deck normally has 100/);
});
