import assert from "node:assert/strict";
import test from "node:test";
import { DeckSection } from "@prisma/client";
import {
  createPlaytestHistory,
  createPlaytestState,
  expandPlaytestDeck,
  playtestHistoryReducer,
  playtestReducer,
  playsToGraveyard,
  shufflePlaytestCards,
  startPlaytest,
} from "../lib/playtest";
import type {
  DeckSnapshotCardPrinting,
  DeckSnapshotEntry,
} from "../lib/deck-snapshot";

function printing(
  overrides: Partial<DeckSnapshotCardPrinting> = {},
): DeckSnapshotCardPrinting {
  return {
    id: overrides.id ?? "card",
    scryfallId: overrides.scryfallId ?? "scryfall-card",
    name: overrides.name ?? "Test Card",
    manaCost: "manaCost" in overrides ? (overrides.manaCost ?? null) : "{2}{G}",
    manaValue: "manaValue" in overrides ? (overrides.manaValue ?? null) : 3,
    typeLine: overrides.typeLine ?? "Creature — Test",
    colors: overrides.colors ?? ["G"],
    colorIdentity: overrides.colorIdentity ?? ["G"],
    producedMana:
      "producedMana" in overrides ? (overrides.producedMana ?? null) : [],
    layout: overrides.layout ?? "normal",
    imageUri: overrides.imageUri ?? null,
    imageUris: overrides.imageUris ?? {},
    cardFaces: overrides.cardFaces ?? [],
    setCode: overrides.setCode ?? "tst",
    collectorNumber: overrides.collectorNumber ?? "1",
  };
}

function entry(
  id: string,
  overrides: Partial<DeckSnapshotEntry> = {},
): DeckSnapshotEntry {
  return {
    id,
    cardId: overrides.cardId ?? id,
    cardName: overrides.cardName ?? `Card ${id}`,
    section: overrides.section ?? DeckSection.MAINBOARD,
    quantity: overrides.quantity ?? 1,
    isCommander: overrides.isCommander ?? false,
    card: overrides.card === undefined ? printing({ id }) : overrides.card,
  };
}

function deck() {
  return [
    entry("main-a", { quantity: 3 }),
    entry("main-b", { quantity: 2 }),
    entry("commander", {
      section: DeckSection.COMMANDER,
      isCommander: true,
      card: printing({
        id: "commander",
        layout: "transform",
        cardFaces: [
          {
            name: "Commander Front",
            manaCost: "{2}{G}",
            typeLine: "Legendary Creature",
            imageUris: {},
          },
          {
            name: "Commander Back",
            manaCost: null,
            typeLine: "Legendary Creature",
            imageUris: {},
          },
        ],
      }),
    }),
    entry("side", { quantity: 2, section: DeckSection.SIDEBOARD }),
    entry("maybe", { quantity: 4, section: DeckSection.MAYBEBOARD }),
  ];
}

test("playtest expansion creates distinct instances in the correct initial zones", () => {
  const entries = deck();
  const original = structuredClone(entries);
  const zones = expandPlaytestDeck(entries);

  assert.deepEqual(
    zones.library.map((card) => card.instanceId),
    ["main-a:1", "main-a:2", "main-a:3", "main-b:1", "main-b:2"],
  );
  assert.deepEqual(
    zones.commandZone.map((card) => card.instanceId),
    ["commander:1"],
  );
  assert.deepEqual(
    zones.sideboard.map((card) => card.instanceId),
    ["side:1", "side:2"],
  );
  assert.equal(
    Object.values(zones)
      .flat()
      .some((card) => card.entry.id === "maybe"),
    false,
  );
  assert.deepEqual(entries, original);
});

test("initial library and explicit shuffles are deterministic by seed", () => {
  const first = createPlaytestState(deck(), "repeatable");
  const second = createPlaytestState(deck(), "repeatable");
  const different = createPlaytestState(deck(), "different");
  assert.deepEqual(
    first.zones.library.map((card) => card.instanceId),
    second.zones.library.map((card) => card.instanceId),
  );
  assert.notDeepEqual(
    first.zones.library.map((card) => card.instanceId),
    different.zones.library.map((card) => card.instanceId),
  );
  assert.deepEqual(
    shufflePlaytestCards(first.zones.library, "again").map(
      (card) => card.instanceId,
    ),
    shufflePlaytestCards(first.zones.library, "again").map(
      (card) => card.instanceId,
    ),
  );
});

test("draw, mill, search, and manual movement transition cards between zones", () => {
  let state = createPlaytestState(deck(), "transitions");
  const first = state.zones.library[0]!;
  const second = state.zones.library[1]!;

  state = playtestReducer(state, { type: "DRAW", count: 1 });
  assert.equal(state.zones.hand[0]?.instanceId, first.instanceId);
  state = playtestReducer(state, { type: "MILL", count: 1 });
  assert.equal(state.zones.graveyard[0]?.instanceId, second.instanceId);

  const searched = state.zones.library[0]!;
  state = playtestReducer(state, {
    type: "SEARCH_LIBRARY",
    cardId: searched.instanceId,
    to: "exile",
  });
  assert.equal(state.zones.exile[0]?.instanceId, searched.instanceId);

  const route = [
    ["hand", "battlefield"],
    ["battlefield", "graveyard"],
    ["graveyard", "exile"],
    ["exile", "commandZone"],
    ["commandZone", "sideboard"],
    ["sideboard", "library"],
  ] as const;
  for (const [from, to] of route) {
    state = playtestReducer(state, {
      type: "MOVE_CARD",
      cardId: first.instanceId,
      from,
      to,
      position: to === "library" ? "bottom" : undefined,
    });
    assert.equal(
      state.zones[to].some((card) => card.instanceId === first.instanceId),
      true,
    );
  }
  assert.equal(state.zones.library.at(-1)?.instanceId, first.instanceId);
});

test("battlefield state, life, turn, counters, faces, and commander tax are manual", () => {
  let state = createPlaytestState(deck(), "tabletop");
  const commander = state.zones.commandZone[0]!;
  state = playtestReducer(state, {
    type: "MOVE_CARD",
    cardId: commander.instanceId,
    from: "commandZone",
    to: "battlefield",
  });
  state = playtestReducer(state, {
    type: "SET_TAPPED",
    cardId: commander.instanceId,
  });
  state = playtestReducer(state, {
    type: "ADJUST_COUNTER",
    cardId: commander.instanceId,
    delta: 3,
  });
  state = playtestReducer(state, {
    type: "ADJUST_COUNTER",
    cardId: commander.instanceId,
    delta: -1,
  });
  state = playtestReducer(state, {
    type: "FLIP_CARD",
    cardId: commander.instanceId,
    zone: "battlefield",
  });
  state = playtestReducer(state, { type: "ADJUST_LIFE", delta: -7 });
  state = playtestReducer(state, {
    type: "ADJUST_COMMANDER_TAX",
    cardId: commander.instanceId,
    delta: 2,
  });

  assert.equal(state.life, 33);
  assert.equal(state.commanderTax[commander.instanceId], 2);
  assert.equal(state.zones.battlefield[0]?.tapped, true);
  assert.equal(state.zones.battlefield[0]?.counters, 2);
  assert.equal(state.zones.battlefield[0]?.faceIndex, 1);

  state = playtestReducer(state, { type: "UNTAP_ALL_AND_ADVANCE" });
  assert.equal(state.turn, 2);
  assert.equal(state.zones.battlefield[0]?.tapped, false);
});

test("restart and immutable history support undo and redo for every action", () => {
  const entries = deck();
  let history = { ...createPlaytestHistory(entries, "history"), present: createPlaytestState(entries, "history") };
  const originalOrder = history.present.zones.library.map(
    (card) => card.instanceId,
  );

  history = playtestHistoryReducer(history, { type: "DRAW", count: 2 });
  assert.equal(history.present.zones.hand.length, 2);
  history = playtestHistoryReducer(history, { type: "UNDO" });
  assert.equal(history.present.zones.hand.length, 0);
  assert.deepEqual(
    history.present.zones.library.map((card) => card.instanceId),
    originalOrder,
  );
  history = playtestHistoryReducer(history, { type: "REDO" });
  assert.equal(history.present.zones.hand.length, 2);

  history = playtestHistoryReducer(history, {
    type: "RESTART",
    entries,
    seed: "fresh",
  });
  assert.equal(history.present.turn, 1);
  assert.equal(history.present.life, 40);
  assert.equal(history.present.zones.hand.length, 0);
  assert.equal(history.present.seed, "fresh");
  history = playtestHistoryReducer(history, { type: "UNDO" });
  assert.equal(history.present.zones.hand.length, 2);
});

const sixty = (commander: boolean) => [
  entry("spells", { quantity: 30 }),
  entry("lands", { quantity: 30, card: printing({ typeLine: "Basic Land — Forest" }) }),
  ...(commander ? [entry("boss", { section: DeckSection.COMMANDER, isCommander: true })] : []),
];
const ids = (state: ReturnType<typeof startPlaytest>) =>
  Object.values(state.zones).flat().map((card) => card.instanceId).sort();

test("a game opens with seven cards, and a Commander game's first mulligan is free", () => {
  const start = startPlaytest(sixty(true), "open");
  assert.equal(start.zones.hand.length, 7);
  assert.equal(start.zones.library.length, 53);
  assert.equal(start.life, 40);
  const free = playtestReducer(start, { type: "MULLIGAN" });
  assert.equal(free.zones.hand.length, 7);
  assert.notDeepEqual(free.zones.hand, start.zones.hand);
  assert.deepEqual(free, playtestReducer(startPlaytest(sixty(true), "open"), { type: "MULLIGAN" }));
  assert.equal(playtestReducer(free, { type: "KEEP_HAND" }).opening, undefined);

  const second = playtestReducer(free, { type: "MULLIGAN" });
  assert.equal(playtestReducer(second, { type: "KEEP_HAND" }), second);
  const returned = second.zones.hand[2]!.instanceId;
  const kept = playtestReducer(second, { type: "KEEP_HAND", bottom: [returned] });
  assert.equal(kept.zones.hand.length, 6);
  assert.equal(kept.zones.library.at(-1)!.instanceId, returned);
  assert.deepEqual(ids(kept), ids(start));
  assert.equal(playtestReducer(kept, { type: "MULLIGAN" }), kept);
});

test("other formats start at 20 life and pay for the first mulligan, down to no cards", () => {
  let state = startPlaytest(sixty(false), "sixty");
  assert.equal(state.life, 20);
  for (let count = 1; count <= 7; count += 1) {
    state = playtestReducer(state, { type: "MULLIGAN" });
    assert.equal(playtestReducer(state, { type: "KEEP_HAND" }), state);
  }
  assert.equal(playtestReducer(state, { type: "MULLIGAN" }), state);
  const kept = playtestReducer(state, { type: "KEEP_HAND", bottom: state.zones.hand.map((card) => card.instanceId) });
  assert.equal(kept.zones.hand.length, 0);
  assert.equal(startPlaytest([], "empty").opening, undefined);
});

test("playing a card puts it where it belongs and raises commander tax", () => {
  let state = playtestReducer(startPlaytest(sixty(true), "play"), { type: "KEEP_HAND" });
  const card = state.zones.hand[0]!;
  state = playtestReducer(state, { type: "PLAY_CARD", cardId: card.instanceId });
  assert.equal(state.zones.battlefield[0]!.instanceId, card.instanceId);
  state = playtestReducer(state, { type: "PLAY_CARD", cardId: "boss:1" });
  assert.equal(state.zones.battlefield.length, 2);
  assert.equal(state.commanderTax["boss:1"], 2);
  assert.equal(playtestReducer(state, { type: "PLAY_CARD", cardId: "boss:1" }), state);

  const typed = (typeLine: string, faces: string[] = []) => playsToGraveyard({
    ...card, entry: entry("x", { card: printing({ typeLine, cardFaces: faces.map((line) => ({ name: line, manaCost: null, typeLine: line, imageUris: {} })) }) }),
  });
  assert.equal(typed("Instant"), true);
  assert.equal(typed("Creature — Elf"), false);
  // An Adventure card is a creature first. A double-faced spell follows the side that is up.
  assert.equal(typed("Creature — Giant // Instant — Adventure", ["Creature — Giant", "Instant — Adventure"]), false);
  assert.equal(typed("Sorcery // Land", ["Sorcery", "Land"]), true);
});

test("next turn untaps and draws, and untap all leaves the turn alone", () => {
  let state = playtestReducer(startPlaytest(sixty(true), "turns"), { type: "KEEP_HAND" });
  assert.equal(playtestReducer(state, { type: "UNTAP_ALL" }), state);
  const cardId = state.zones.hand[0]!.instanceId;
  state = playtestReducer(playtestReducer(state, { type: "PLAY_CARD", cardId }), { type: "SET_TAPPED", cardId });
  const untapped = playtestReducer(state, { type: "UNTAP_ALL" });
  assert.equal(untapped.turn, 1);
  assert.equal(untapped.zones.battlefield[0]!.tapped, false);
  const next = playtestReducer(state, { type: "UNTAP_ALL_AND_ADVANCE", draw: true });
  assert.equal(next.turn, 2);
  assert.equal(next.zones.battlefield[0]!.tapped, false);
  assert.equal(next.zones.hand.length, state.zones.hand.length + 1);
});
