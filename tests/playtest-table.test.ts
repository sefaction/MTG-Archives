import assert from "node:assert/strict";
import test from "node:test";
import { DeckSection } from "@prisma/client";
import type { DeckSnapshotEntry } from "../lib/deck-snapshot";
import { deckTokens, tokenImage } from "../lib/deck-tokens";
import { createPlaytestState, playtestReducer, type PlaytestCard } from "../lib/playtest";
import { boardSpots, cardHeight, spotAt } from "../lib/playtest-layout";
import { restorePlaytest, serializePlaytest } from "../lib/playtest-storage";

const ELF = "1145be5c-62f5-43ef-8dea-3a1e85ad9b72";
const entry = (id: string, quantity: number, isCommander = false): DeckSnapshotEntry => ({
  id, cardId: null, cardName: id, section: isCommander ? DeckSection.COMMANDER : DeckSection.MAINBOARD, quantity, isCommander, card: null,
});
const entries = [entry("a", 20), entry("boss", 1, true)];
const board = { width: 1000, height: 640, card: 120 };

test("deck tokens are listed once with every card that makes them", () => {
  const part = (over: object) => ({ id: ELF, component: "token", name: "Elf Warrior", type_line: "Token Creature — Elf Warrior", ...over });
  const tokens = deckTokens([
    { cardName: "One", card: { allParts: [part({}), part({}), { component: "combo_piece", name: "One" }] } },
    { cardName: "Two", card: { allParts: [part({}), part({ id: "../evil", name: "Beast" })] } },
    { cardName: "None", card: null },
    { cardName: "Odd", card: { allParts: "text" } },
  ]);
  assert.deepEqual(tokens.map(({ name, makers, scryfallId }) => [name, makers, scryfallId]), [["Beast", ["Two"], null], ["Elf Warrior", ["One", "Two"], ELF]]);
  assert.equal(tokenImage(ELF), `https://cards.scryfall.io/normal/front/1/1/${ELF}.jpg`);
  assert.equal(tokenImage("../evil"), null);
});

test("a saved token keeps its art only when the deck makes that token", () => {
  const token = { name: "Elf Warrior", type: "Token Creature — Elf Warrior", scryfallId: ELF, makers: ["a"] };
  let state = playtestReducer(createPlaytestState(entries, "t"), { type: "CREATE_TOKEN", name: token.name, token });
  state = playtestReducer(state, { type: "COPY_CARD", cardId: state.zones.battlefield[0]!.instanceId });
  const saved = serializePlaytest(state, entries);
  assert.equal(saved.includes("https:"), false);
  assert.deepEqual(restorePlaytest(saved, entries, [token]).zones.battlefield.map((card) => card.entry.card?.imageUri), [tokenImage(ELF), tokenImage(ELF)]);
  assert.deepEqual(restorePlaytest(saved, entries, []).zones.battlefield.map((card) => [card.entry.cardName, card.entry.card]), [["Elf Warrior", null], ["Elf Warrior", null]]);
  assert.throws(() => restorePlaytest(saved.replace(ELF, "https://example.com/x.png"), entries, [token]), /Invalid/);
});

test("dropping cards places them in one undoable step, and leaving the table forgets the place", () => {
  const start = createPlaytestState(entries, "drop");
  let state = playtestReducer(start, { type: "MOVE_CARDS", cardIds: ["a:1", "a:2"], to: "battlefield", position: "bottom", at: { x: 40, y: 99 } });
  assert.deepEqual(state.zones.battlefield.map((card) => [card.instanceId, card.position]), [["a:1", { x: 40, y: 99 }], ["a:2", { x: 43, y: 100 }]]);
  state = playtestReducer(state, { type: "PLAY_CARD", cardId: "boss:1", at: { x: 5, y: 5 } });
  assert.deepEqual(state.zones.battlefield[2]!.position, { x: 5, y: 5 });
  assert.equal(state.commanderTax["boss:1"], 2);
  const lined = playtestReducer(state, { type: "LINE_UP" });
  assert.ok(lined.zones.battlefield.every((card) => !card.position));
  assert.equal(playtestReducer(lined, { type: "LINE_UP" }), lined);
  const back = playtestReducer(state, { type: "MOVE_CARDS", cardIds: ["a:1"], to: "hand", position: "bottom" });
  assert.equal(back.zones.hand.at(-1)!.position, null);
});

test("cards without a place fill gaps, with lands at the bottom", () => {
  const card = (id: string, typeLine = "Creature", position: PlaytestCard["position"] = null) => ({
    instanceId: id, position, faceIndex: 0, entry: { card: { typeLine, cardFaces: [] } },
  }) as unknown as PlaytestCard;
  const spots = boardSpots([card("dragged", "Creature", { x: 0, y: 0 }), card("one"), card("land", "Basic Land — Forest")], board);
  assert.deepEqual(spots.get("dragged"), { x: 0, y: 0 });
  assert.ok(spots.get("one")!.x > 0 && spots.get("one")!.y === 0);
  assert.deepEqual(spots.get("land"), { x: 0, y: 100 });
  const many = Array.from({ length: 200 }, (_, index) => card(`c${index}`));
  const crowded = [...boardSpots(many, board).values()];
  assert.equal(crowded.length, 200);
  assert.ok(crowded.every(({ x, y }) => x >= 0 && x <= 100 && y >= 0 && y <= 100));
  // The first full round never overlaps: 7 columns of 3 rows.
  assert.equal(new Set(crowded.slice(0, 21).map(({ x, y }) => `${x.toFixed(2)}|${y.toFixed(2)}`)).size, 21);
  assert.ok(boardSpots(many.slice(0, 3), { width: 50, height: 20, card: 120 }).size === 3);
});

test("a drop position is a share of the room, kept on the board", () => {
  assert.deepEqual(spotAt(440, (640 - cardHeight(120)) / 2, board), { x: 50, y: 50 });
  assert.deepEqual(spotAt(-30, 9999, board), { x: 0, y: 100 });
  assert.deepEqual(spotAt(10, 10, { width: 100, height: 100, card: 120 }), { x: 0, y: 0 });
});
