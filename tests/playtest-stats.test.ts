import assert from "node:assert/strict";
import test from "node:test";
import { DeckSection } from "@prisma/client";
import type { DeckSnapshotEntry } from "../lib/deck-snapshot";
import { createPlaytestState, playtestReducer, type PlaytestAction, type PlaytestGameState } from "../lib/playtest";
import { currentStrength, isCreature, mainCounter } from "../lib/playtest-stats";
import { restorePlaytest, serializePlaytest } from "../lib/playtest-storage";

const entry = (id: string, typeLine: string, stats: object = {}, faces: object[] = []): DeckSnapshotEntry => ({
  id, cardId: id, cardName: id, section: DeckSection.MAINBOARD, quantity: 1, isCommander: false,
  card: { id, name: id, typeLine, cardFaces: faces, imageUris: {}, ...stats } as unknown as DeckSnapshotEntry["card"],
});
const entries = [
  entry("walker", "Legendary Planeswalker — Test", { loyalty: "4" }), entry("x", "Legendary Planeswalker — Test", { loyalty: "X" }),
  entry("battle", "Battle — Siege", { defense: "5" }), entry("saga", "Enchantment — Saga"),
  entry("bear", "Creature — Bear", { power: "2", toughness: "2" }), entry("star", "Creature — Ooze", { power: "*", toughness: "1+*" }), entry("land", "Land"),
  entry("sorin", "Legendary Creature // Legendary Planeswalker", {}, [
    { name: "a", typeLine: "Legendary Creature", power: "1", toughness: "4", imageUris: {} }, { name: "b", typeLine: "Legendary Planeswalker", loyalty: "3", imageUris: {} }]),
];
const run = (state: PlaytestGameState, ...actions: PlaytestAction[]) => actions.reduce(playtestReducer, state);
const play = (...ids: string[]) => run(createPlaytestState(entries, "s"), { type: "MOVE_CARDS", cardIds: ids.map((id) => `${id}:1`), to: "battlefield", position: "bottom" });
const on = (state: PlaytestGameState, id: string) => state.zones.battlefield.find((card) => card.instanceId === `${id}:1`)!;
const size = (state: PlaytestGameState, id: string) => { const now = currentStrength(on(state, id)); return now && [now.text, now.change]; };

test("permanents enter with the counters printed on them, every time they enter", () => {
  let state = play("walker", "x", "battle", "saga", "bear");
  assert.deepEqual(state.zones.battlefield.map((card) => card.namedCounters), [{ Loyalty: 4 }, {}, { Defense: 5 }, { Lore: 1 }, {}]);
  state = run(state, { type: "NAMED_COUNTER", cardIds: ["walker:1"], name: "loyalty", delta: -3 });
  assert.deepEqual(on(state, "walker").namedCounters, { Loyalty: 1 });
  state = run(state, { type: "MOVE_CARDS", cardIds: ["walker:1"], to: "hand" });
  assert.deepEqual(state.zones.hand[0]!.namedCounters, {});
  assert.deepEqual(on(run(state, { type: "PLAY_CARD", cardId: "walker:1" }), "walker").namedCounters, { Loyalty: 4 });
});

test("turning a creature into a planeswalker gives it loyalty, and it leaves as its front face", () => {
  const state = run(play("sorin"), { type: "FLIP_CARD", cardId: "sorin:1", zone: "battlefield" });
  assert.deepEqual(on(state, "sorin").namedCounters, { Loyalty: 3 });
  assert.equal(run(state, { type: "MOVE_CARDS", cardIds: ["sorin:1"], to: "graveyard" }).zones.graveyard[0]!.faceIndex, 0);
});

test("the main counter follows what the card is", () => {
  const state = play("walker", "battle", "saga", "bear", "land");
  assert.deepEqual(state.zones.battlefield.map(mainCounter), ["Loyalty", "Defense", "Lore", "+1/+1", null]);
});

test("size adds counters, lasting changes and this turn's effects, which end on the next turn", () => {
  let state = play("bear", "star", "land");
  assert.deepEqual([size(state, "bear"), size(state, "star"), size(state, "land")], [["2/2", 0], ["*/1+*", 0], null]);
  const creatures = state.zones.battlefield.filter(isCreature).map((card) => card.instanceId);
  assert.deepEqual(creatures, ["bear:1", "star:1"]);
  state = run(state, { type: "NAMED_COUNTER", cardIds: ["bear:1"], name: "+1/+1", delta: 2 },
    { type: "EFFECT", cardIds: ["bear:1"], lasts: "stay", power: 1, ability: "Reach" },
    { type: "EFFECT", cardIds: creatures, lasts: "turn", power: 3, toughness: 3, ability: "Trample" },
    { type: "EFFECT", cardIds: creatures, lasts: "turn", ability: "trample" });
  assert.deepEqual([size(state, "bear"), size(state, "star")], [["8/7", 1], ["*+3/1+*+3", 1]]);
  assert.deepEqual(on(state, "bear").turn?.abilities, ["Trample"]);
  assert.equal(on(state, "land").turn, undefined);
  const saved = restorePlaytest(serializePlaytest(state, entries), entries);
  assert.deepEqual(saved.zones.battlefield, state.zones.battlefield);
  state = run(state, { type: "UNTAP_ALL_AND_ADVANCE" });
  assert.deepEqual([size(state, "bear"), size(state, "star")], [["5/4", 1], ["*/1+*", 0]]);
  assert.deepEqual([on(state, "bear").abilities, on(state, "bear").turn], [["Reach"], undefined]);
  assert.equal(run(state, { type: "END_TURN_EFFECTS" }), state);
  const gone = run(state, { type: "MOVE_CARDS", cardIds: ["bear:1"], to: "graveyard" }).zones.graveyard[0]!;
  assert.deepEqual([gone.powerModifier, gone.abilities, gone.namedCounters], [0, undefined, {}]);
});

test("an exact size replaces the printed one, makes a land a creature, and shrinking shows as smaller", () => {
  let state = run(play("bear", "land"), { type: "SET_BASE_PT", cardIds: ["bear:1"], power: 0, toughness: 1 }, { type: "SET_BASE_PT", cardIds: ["land:1"], power: 3, toughness: 3 });
  assert.deepEqual([size(state, "bear"), size(state, "land")], [["0/1", -1], ["3/3", 1]]);
  assert.ok(isCreature(on(state, "land")));
  state = run(state, { type: "NAMED_COUNTER", cardIds: ["land:1"], name: "-1/-1", delta: 1 });
  assert.equal(size(state, "land")![0], "2/2");
});

test("tokens know their size from the deck's token or from the name typed in", () => {
  const state = run(play(), { type: "CREATE_TOKEN", name: "1/1 Soldier" }, { type: "CREATE_TOKEN", name: "Beast", token: { scryfallId: null, type: "Token Creature — Beast", power: "3", toughness: "3" } }, { type: "CREATE_TOKEN", name: "Clue" });
  assert.deepEqual(state.zones.battlefield.map((card) => currentStrength(card)?.text), ["1/1", "3/3", undefined]);
  assert.deepEqual(state.zones.battlefield.map(isCreature), [true, true, false]);
});
