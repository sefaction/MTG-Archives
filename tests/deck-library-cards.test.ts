import assert from "node:assert/strict";
import test from "node:test";
import { DeckSection } from "@prisma/client";
import { deckLibraryCommittedCount } from "../lib/deck-library-cards";

type Library = Parameters<typeof deckLibraryCommittedCount>[0];

function row(id: string, cardId: string | null, quantity: number, section: DeckSection = DeckSection.MAINBOARD): Library["cards"][number] {
  return {
    id, cardId, oracleId: cardId ? "oracle" : null, quantity, section,
    isCommander: section === DeckSection.COMMANDER,
    cardName: "Sol Ring", card: null,
  };
}

function stack(cardId: string, quantity: number, owner = "owner") {
  return {
    id: "item-" + cardId, currentOwnerId: owner, cardId, quantity,
    card: { id: cardId, name: "Sol Ring", oracleId: "oracle" },
  };
}

function count(cards: Library["cards"], inventoryItems: ReturnType<typeof stack>[]) {
  return deckLibraryCommittedCount({ cards, ownerUser: { playerId: "owner" }, deckLocation: { inventoryItems } });
}

test("deck lists count other printings once across rows, with exact matches in every section first", () => {
  const rows = [
    row("main", "wanted", 2),
    row("leader", "leader", 1, DeckSection.COMMANDER),
    row("side", "actual", 1, DeckSection.SIDEBOARD),
    row("maybe", "other", 1, DeckSection.MAYBEBOARD),
  ];
  assert.equal(count(rows, [stack("actual", 2), stack("other", 1)]), 1);
  assert.equal(count(rows, [stack("leader", 1), stack("alternate", 5)]), 3);
  assert.equal(count(rows, [stack("wanted", 1), stack("leader", 1, "another")]), 1);
  assert.equal(count(rows, [{ ...stack("alternate", 2), card: { ...stack("alternate", 2).card, oracleId: "different" } }]), 0);
});

test("generic rows and assumed basic lands contribute without an exact printing", () => {
  const generic = { ...row("generic", null, 2), cardName: " sol  ring " };
  const land = { ...row("land", "land", 3), oracleId: "forest",
    card: { colorIdentity: [], colors: [], typeLine: "Basic Land", cardFaces: null, imageUris: null, imageUri: null } };
  assert.equal(count([generic, land], [stack("alternate", 1)]), 4);
  assert.equal(deckLibraryCommittedCount({
    cards: [generic, land], ownerUser: { playerId: null }, deckLocation: null,
  }), 3);
});
