import { DeckSection } from "@prisma/client";
import type { DeckSnapshotEntry } from "./deck-snapshot";
import { tokenImage } from "./deck-tokens";
import { withStartingCounters } from "./playtest-stats";
import { createSeededRandom } from "./sample-hands";

export const PLAYTEST_ZONES = [
  "library",
  "hand",
  "battlefield",
  "graveyard",
  "exile",
  "commandZone",
  "sideboard",
] as const;

export type PlaytestZone = (typeof PLAYTEST_ZONES)[number];
export const MAX_PLAYTEST_CARDS = 1000;
export const MAX_PLAYTEST_HISTORY = 100;

export type PlaytestOpponent = {
  id: string;
  name: string;
  life: number;
  // Manual named sources allow tracking other players' commanders as well.
  damage: Record<string, number>;
};

export type PlaytestCard = {
  instanceId: string;
  copyNumber: number;
  entry: DeckSnapshotEntry;
  tapped: boolean;
  faceIndex: 0 | 1;
  counters: number;
  origin: "deck" | "token" | "copy";
  namedCounters: Record<string, number>;
  powerModifier: number;
  toughnessModifier: number;
  /** Power and toughness set by hand, in place of the printed ones. */
  basePt?: { power: number; toughness: number };
  abilities?: string[];
  /** What wears off when the turn ends. */
  turn?: { power: number; toughness: number; abilities: string[] };
  group: string;
  position: PlaytestPosition | null;
};

export type PlaytestPosition = { x: number; y: number };
export type PlaytestTokenArt = { scryfallId: string | null; type: string; power?: string | null; toughness?: string | null; loyalty?: string | null };

export type PlaytestGameState = {
  seed: string;
  shuffleCount: number;
  turn: number;
  life: number;
  zones: Record<PlaytestZone, PlaytestCard[]>;
  commanderTax: Record<string, number>;
  opponents: PlaytestOpponent[];
  nextId: number;
  randomCount: number;
  randomResult: string;
  /** Present until the opening hand is kept. */
  opening?: PlaytestOpening;
};

export type PlaytestOpening = {
  mulligans: number;
  /** A Commander game's first mulligan costs nothing. */
  freeFirst: boolean;
};

/** Cards to put on the bottom of the library when keeping this hand. */
export function cardsToBottom(opening: PlaytestOpening | undefined) {
  return opening ? Math.max(0, opening.mulligans - (opening.freeFirst ? 1 : 0)) : 0;
}

export type PlaytestAction =
  | {
      type: "MOVE_CARD";
      cardId: string;
      from: PlaytestZone;
      to: PlaytestZone;
      /** "bottom" also means last in the hand or on the battlefield. */
      position?: "top" | "bottom";
    }
  | {
      type: "SEARCH_LIBRARY";
      cardId: string;
      to: Exclude<PlaytestZone, "library">;
    }
  | { type: "DRAW"; count?: number }
  | { type: "MILL"; count?: number }
  | { type: "SHUFFLE_LIBRARY"; seed?: string }
  | { type: "SET_TAPPED"; cardId: string; tapped?: boolean }
  | { type: "UNTAP_ALL_AND_ADVANCE"; draw?: boolean }
  | { type: "UNTAP_ALL" }
  | { type: "PLAY_CARD"; cardId: string; at?: PlaytestPosition }
  | { type: "MULLIGAN" }
  | { type: "KEEP_HAND"; bottom?: string[] }
  | { type: "NEW_GAME"; entries: DeckSnapshotEntry[]; seed: string }
  | { type: "FLIP_CARD"; cardId: string; zone: PlaytestZone }
  | { type: "ADJUST_COUNTER"; cardId: string; delta: number }
  | { type: "ADJUST_LIFE"; delta: number }
  | { type: "ADJUST_COMMANDER_TAX"; cardId: string; delta: number }
  | {
      type: "MOVE_CARDS";
      cardIds: string[];
      to: PlaytestZone;
      position?: "top" | "bottom";
      /** Where the cards land on the free table. */
      at?: PlaytestPosition;
    }
  | { type: "LINE_UP" }
  | { type: "POSITION_CARD"; cardId: string; x: number; y: number }
  | { type: "GROUP_CARD"; cardId: string; group: string }
  | { type: "NAMED_COUNTER"; cardIds: string[]; name: string; delta: number }
  /** Adds power, toughness or abilities, for this turn or until the card leaves the battlefield. */
  | { type: "EFFECT"; cardIds: string[]; lasts: "turn" | "stay"; power?: number; toughness?: number; ability?: string }
  | { type: "REMOVE_ABILITY"; cardIds: string[]; ability: string }
  | { type: "SET_BASE_PT"; cardIds: string[]; power: number; toughness: number }
  | { type: "END_TURN_EFFECTS" }
  | { type: "CREATE_TOKEN"; name: string; token?: PlaytestTokenArt }
  | { type: "COPY_CARD"; cardId: string }
  | { type: "REMOVE_TEMPORARY"; cardId: string }
  | { type: "SHUFFLE_SELECTED"; cardIds: string[] }
  | { type: "RANDOM"; sides: number }
  | { type: "ADD_OPPONENT"; name: string }
  | { type: "UPDATE_OPPONENT"; id: string; name?: string; life?: number }
  | { type: "REMOVE_OPPONENT"; id: string }
  | { type: "COMMANDER_DAMAGE"; id: string; source: string; delta: number }
  /** `fresh` starts the undo history over, for a game loaded with the page. */
  | { type: "RESTORE"; state: PlaytestGameState; fresh?: boolean }
  | { type: "RESTART"; entries: DeckSnapshotEntry[]; seed: string };

export type PlaytestHistoryAction =
  PlaytestAction | { type: "UNDO" } | { type: "REDO" };

export type PlaytestHistoryState = {
  past: PlaytestGameState[];
  present: PlaytestGameState;
  future: PlaytestGameState[];
};

function emptyZones(): Record<PlaytestZone, PlaytestCard[]> {
  return {
    library: [],
    hand: [],
    battlefield: [],
    graveyard: [],
    exile: [],
    commandZone: [],
    sideboard: [],
  };
}

function normalizedQuantity(entry: DeckSnapshotEntry) {
  return Number.isFinite(entry.quantity)
    ? Math.max(0, Math.floor(entry.quantity))
    : 0;
}

function runtimeCard(
  entry: DeckSnapshotEntry,
  copyNumber: number,
): PlaytestCard {
  return {
    instanceId: `${entry.id}:${copyNumber}`,
    copyNumber,
    entry,
    tapped: false,
    faceIndex: 0,
    counters: 0,
    origin: "deck",
    namedCounters: {},
    powerModifier: 0,
    toughnessModifier: 0,
    group: "",
    position: null,
  };
}

export function expandPlaytestDeck(entries: DeckSnapshotEntry[]) {
  const zones = emptyZones();
  let count = 0;

  for (const entry of entries) {
    const isCommander =
      entry.section === DeckSection.COMMANDER || entry.isCommander;
    let zone: PlaytestZone | null = null;
    if (isCommander) zone = "commandZone";
    else if (entry.section === DeckSection.MAINBOARD) zone = "library";
    else if (entry.section === DeckSection.SIDEBOARD) zone = "sideboard";
    if (!zone) continue;

    for (
      let copyNumber = 1;
      copyNumber <= normalizedQuantity(entry);
      copyNumber += 1
    ) {
      if (++count > MAX_PLAYTEST_CARDS)
        throw new Error(
          `Playtest supports up to ${MAX_PLAYTEST_CARDS} runtime cards.`,
        );
      zones[zone].push(runtimeCard(entry, copyNumber));
    }
  }

  return zones;
}

export function shufflePlaytestCards(cards: PlaytestCard[], seed: string) {
  const shuffled = cards.slice();
  const random = createSeededRandom(seed);
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [
      shuffled[swapIndex]!,
      shuffled[index]!,
    ];
  }
  return shuffled;
}

export function searchPlaytestLibrary(cards: PlaytestCard[], search: string) {
  const query = search.trim().toLowerCase();
  return cards
    .filter(
      (card) => !query || card.entry.cardName.toLowerCase().includes(query),
    )
    .sort((a, b) => a.entry.cardName.localeCompare(b.entry.cardName))
    .slice(0, 50);
}

export function createPlaytestState(
  entries: DeckSnapshotEntry[],
  seed: string,
): PlaytestGameState {
  const zones = expandPlaytestDeck(entries);
  zones.library = shufflePlaytestCards(zones.library, seed);
  return {
    seed,
    shuffleCount: 0,
    turn: 1,
    life: 40,
    opponents: [],
    nextId: 1,
    randomCount: 0,
    randomResult: "",
    zones,
    commanderTax: Object.fromEntries(
      zones.commandZone.map((card) => [card.instanceId, 0]),
    ),
  };
}

const OPENING_HAND = 7;

/** A new game with its opening hand drawn, waiting for keep or mulligan. */
export function startPlaytest(entries: DeckSnapshotEntry[], seed: string): PlaytestGameState {
  const state = createPlaytestState(entries, seed);
  const commander = state.zones.commandZone.length > 0;
  const ready = commander ? state : { ...state, life: 20 };
  if (!state.zones.library.length) return ready;
  return { ...moveLibraryCards(ready, OPENING_HAND, "hand"), opening: { mulligans: 0, freeFirst: commander } };
}

/** Instants and sorceries go to the graveyard when played. Everything else stays on the battlefield. */
export function playsToGraveyard(card: PlaytestCard) {
  const type = card.entry.card?.cardFaces[card.faceIndex]?.typeLine || card.entry.card?.typeLine.split("//")[0] || "";
  return /\b(instant|sorcery)\b/i.test(type);
}

export function createPlaytestHistory(
  entries: DeckSnapshotEntry[],
  seed: string,
): PlaytestHistoryState {
  return {
    past: [],
    present: startPlaytest(entries, seed),
    future: [],
  };
}

function withZones(
  state: PlaytestGameState,
  zones: Partial<Record<PlaytestZone, PlaytestCard[]>>,
) {
  return { ...state, zones: { ...state.zones, ...zones } };
}

/** A card that leaves the battlefield keeps nothing it had there. */
function leaveBattlefield({ basePt: _basePt, abilities: _abilities, turn: _turn, ...card }: PlaytestCard): PlaytestCard {
  return { ...card, tapped: false, position: null, faceIndex: 0, counters: 0, namedCounters: {}, powerModifier: 0, toughnessModifier: 0 };
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const bounded = (value: number) => Math.max(-9999, Math.min(9999, Math.trunc(value)));

function moveCard(
  state: PlaytestGameState,
  cardId: string,
  from: PlaytestZone,
  to: PlaytestZone,
  position: "top" | "bottom" = "top",
) {
  if (!PLAYTEST_ZONES.includes(from) || !PLAYTEST_ZONES.includes(to))
    return state;
  if (from === to && to !== "library") return state;
  const card = state.zones[from].find(
    (candidate) => candidate.instanceId === cardId,
  );
  if (!card) return state;
  if (from === to) {
    const remaining = state.zones.library.filter(
      (item) => item.instanceId !== cardId,
    );
    return withZones(state, {
      library:
        position === "bottom" ? [...remaining, card] : [card, ...remaining],
    });
  }
  const moved = to === "battlefield" ? withStartingCounters(card) : from === "battlefield" ? leaveBattlefield(card) : { ...card, tapped: false, position: null };
  const destination =
    position === "bottom"
      ? [...state.zones[to], moved]
      : [moved, ...state.zones[to]];
  return withZones(state, {
    [from]: state.zones[from].filter(
      (candidate) => candidate.instanceId !== cardId,
    ),
    [to]: destination,
  });
}

function moveLibraryCards(
  state: PlaytestGameState,
  count: number,
  to: "hand" | "graveyard",
) {
  const quantity = Math.min(
    Math.max(0, Math.floor(count)),
    state.zones.library.length,
  );
  if (!quantity) return state;
  const moved = state.zones.library.slice(0, quantity);
  return withZones(state, {
    library: state.zones.library.slice(quantity),
    [to]: [...state.zones[to], ...moved],
  });
}

function updateCard(
  state: PlaytestGameState,
  cardId: string,
  update: (card: PlaytestCard) => PlaytestCard,
) {
  for (const zone of PLAYTEST_ZONES) {
    const index = state.zones[zone].findIndex(
      (card) => card.instanceId === cardId,
    );
    if (index < 0) continue;
    const cards = state.zones[zone].slice();
    cards[index] = update(cards[index]!);
    return withZones(state, { [zone]: cards });
  }
  return state;
}

/** Changes several cards in one step. Returns the same state when nothing changed. */
function updateCards(state: PlaytestGameState, ids: string[], update: (card: PlaytestCard) => PlaytestCard) {
  const wanted = new Set(ids);
  let next = state;
  for (const zone of PLAYTEST_ZONES) {
    const cards = state.zones[zone].map((card) => (wanted.has(card.instanceId) ? update(card) : card));
    if (cards.some((card, index) => card !== state.zones[zone][index])) next = withZones(next, { [zone]: cards });
  }
  return next;
}

/** A permanent that turns into a planeswalker gets its loyalty. */
function turnOver(card: PlaytestCard, zone: PlaytestZone): PlaytestCard {
  const turned: PlaytestCard = { ...card, faceIndex: card.faceIndex === 0 ? 1 : 0 };
  return zone === "battlefield" ? withStartingCounters(turned) : turned;
}

/** Puts cards at one place on the free table, stepping each one aside so all can be seen. */
function placeCards(state: PlaytestGameState, ids: string[], at: PlaytestPosition) {
  return ids.reduce((next, cardId, index) => next.zones.battlefield.some((card) => card.instanceId === cardId)
    ? playtestReducer(next, { type: "POSITION_CARD", cardId, x: at.x + index * 3, y: at.y + index * 2 }) : next, state);
}

/** What a token shows. The art comes only from a token its own deck makes. */
export function tokenEntry(id: string, name: string, token?: PlaytestTokenArt): DeckSnapshotEntry {
  const image = tokenImage(token?.scryfallId ?? null);
  return {
    id, cardId: null, cardName: name, section: DeckSection.MAINBOARD, quantity: 1, isCommander: false,
    card: token ? {
      id, scryfallId: token.scryfallId, name, manaCost: null, manaValue: null, typeLine: token.type, colors: [], colorIdentity: [],
      producedMana: null, layout: "token", power: token.power, toughness: token.toughness, loyalty: token.loyalty, imageUri: image, imageUris: image ? { normal: image } : {}, cardFaces: [], setCode: "", collectorNumber: "",
    } : null,
  };
}

export function playtestReducer(
  state: PlaytestGameState,
  action: PlaytestAction,
): PlaytestGameState {
  switch (action.type) {
    case "RESTORE":
      return action.state;
    case "NEW_GAME":
      return startPlaytest(action.entries, action.seed);
    case "MULLIGAN": {
      if (!state.opening) return state;
      const opening = { ...state.opening, mulligans: state.opening.mulligans + 1 };
      if (cardsToBottom(opening) > state.zones.hand.length) return state;
      const returned = withZones(state, { library: [...state.zones.library, ...state.zones.hand], hand: [] });
      return { ...moveLibraryCards(playtestReducer(returned, { type: "SHUFFLE_LIBRARY" }), OPENING_HAND, "hand"), opening };
    }
    case "KEEP_HAND": {
      if (!state.opening) return state;
      const bottom = [...new Set(action.bottom)].filter((id) => state.zones.hand.some((card) => card.instanceId === id));
      if (bottom.length !== Math.min(cardsToBottom(state.opening), state.zones.hand.length)) return state;
      const kept = playtestReducer(state, { type: "MOVE_CARDS", cardIds: bottom, to: "library", position: "bottom" });
      const { opening: _opening, ...playing } = kept;
      return playing;
    }
    case "PLAY_CARD": {
      const from = (["hand", "commandZone"] as const).find((zone) => state.zones[zone].some((card) => card.instanceId === action.cardId));
      if (!from) return state;
      const card = state.zones[from].find((item) => item.instanceId === action.cardId)!;
      const to = playsToGraveyard(card) ? "graveyard" : "battlefield";
      const placed = withStartingCounters(action.at ? { ...card, position: action.at } : card);
      const played = withZones(state, {
        [from]: state.zones[from].filter((item) => item !== card),
        [to]: to === "battlefield" ? [...state.zones.battlefield, placed] : [card, ...state.zones.graveyard],
      });
      return from === "commandZone" ? playtestReducer(played, { type: "ADJUST_COMMANDER_TAX", cardId: card.instanceId, delta: 2 }) : played;
    }
    case "MOVE_CARDS": {
      let next = state;
      // Reverse top insertion so the selected cards keep their supplied order.
      const ids = [...new Set(action.cardIds)];
      if (action.position !== "bottom") ids.reverse();
      for (const id of ids) {
        const from = PLAYTEST_ZONES.find((zone) =>
          next.zones[zone].some((card) => card.instanceId === id),
        );
        if (from) next = moveCard(next, id, from, action.to, action.position);
      }
      return action.at ? placeCards(next, ids, action.at) : next;
    }
    case "LINE_UP":
      return state.zones.battlefield.some((card) => card.position)
        ? withZones(state, { battlefield: state.zones.battlefield.map((card) => ({ ...card, position: null })) })
        : state;
    case "POSITION_CARD":
      if (!Number.isFinite(action.x) || !Number.isFinite(action.y))
        return state;
      return updateCard(state, action.cardId, (card) => ({
        ...card,
        position: {
          x: Math.max(0, Math.min(100, action.x)),
          y: Math.max(0, Math.min(100, action.y)),
        },
      }));
    case "GROUP_CARD":
      return updateCard(state, action.cardId, (card) => ({
        ...card,
        group: action.group.slice(0, 60),
      }));
    case "NAMED_COUNTER": {
      const typed = action.name.trim().slice(0, 40);
      if (
        !typed ||
        Object.hasOwn(Object.prototype, typed) ||
        typed === "prototype" ||
        !Number.isFinite(action.delta)
      )
        return state;
      return updateCards(state, action.cardIds, (card) => {
        const known = Object.keys(card.namedCounters);
        const name = known.find((item) => same(item, typed)) ?? typed;
        if (!known.includes(name) && (known.length >= 12 || action.delta < 0)) return card;
        const namedCounters = {
          ...card.namedCounters,
          [name]: Math.max(
            0,
            Math.min(
              9999,
              (card.namedCounters[name] ?? 0) + Math.trunc(action.delta),
            ),
          ),
        };
        if (!namedCounters[name]) delete namedCounters[name];
        return { ...card, namedCounters };
      });
    }
    case "EFFECT": {
      const power = action.power ?? 0, toughness = action.toughness ?? 0, ability = action.ability?.trim().slice(0, 40) ?? "";
      if (!Number.isFinite(power) || !Number.isFinite(toughness) || (!power && !toughness && !ability)) return state;
      const add = (abilities: string[] = []) =>
        ability && abilities.length < 12 && !abilities.some((item) => same(item, ability)) ? [...abilities, ability] : abilities;
      return updateCards(state, action.cardIds, (card) => action.lasts === "turn"
        ? { ...card, turn: { power: bounded((card.turn?.power ?? 0) + power), toughness: bounded((card.turn?.toughness ?? 0) + toughness), abilities: add(card.turn?.abilities) } }
        : { ...card, powerModifier: bounded(card.powerModifier + power), toughnessModifier: bounded(card.toughnessModifier + toughness), abilities: add(card.abilities) });
    }
    case "REMOVE_ABILITY": {
      const keep = (item: string) => !same(item, action.ability);
      return updateCards(state, action.cardIds, (card) => ({
        ...card,
        abilities: card.abilities?.filter(keep),
        turn: card.turn && { ...card.turn, abilities: card.turn.abilities.filter(keep) },
      }));
    }
    case "SET_BASE_PT":
      if (!Number.isFinite(action.power) || !Number.isFinite(action.toughness)) return state;
      return updateCards(state, action.cardIds, (card) => ({
        ...card, basePt: { power: bounded(action.power), toughness: bounded(action.toughness) }, powerModifier: 0, toughnessModifier: 0,
      }));
    case "END_TURN_EFFECTS":
      return state.zones.battlefield.some((card) => card.turn)
        ? withZones(state, { battlefield: state.zones.battlefield.map(({ turn: _turn, ...card }) => card) })
        : state;
    case "CREATE_TOKEN":
    case "COPY_CARD": {
      const all = Object.values(state.zones).flat();
      if (all.length >= MAX_PLAYTEST_CARDS || state.nextId >= 1_000_000)
        return state;
      const source =
        action.type === "COPY_CARD"
          ? all.find((card) => card.instanceId === action.cardId)
          : null;
      if (action.type === "COPY_CARD" && !source) return state;
      const name =
        action.type === "CREATE_TOKEN" ? action.name.trim().slice(0, 120) : "";
      if (action.type === "CREATE_TOKEN" && !name) return state;
      const id = `temporary:${state.nextId}`;
      const entry = source?.entry ?? tokenEntry(id, name, action.type === "CREATE_TOKEN" ? action.token : undefined);
      const card = withStartingCounters({
        ...runtimeCard(entry, 1),
        instanceId: id,
        origin: source ? ("copy" as const) : ("token" as const),
        faceIndex: source?.faceIndex ?? 0,
      });
      return {
        ...withZones(state, {
          battlefield: [...state.zones.battlefield, card],
        }),
        nextId: state.nextId + 1,
      };
    }
    case "REMOVE_TEMPORARY":
      return withZones(
        state,
        Object.fromEntries(
          PLAYTEST_ZONES.map((zone) => [
            zone,
            state.zones[zone].filter(
              (card) =>
                card.instanceId !== action.cardId || card.origin === "deck",
            ),
          ]),
        ),
      );
    case "SHUFFLE_SELECTED": {
      const moved = playtestReducer(state, {
        type: "MOVE_CARDS",
        cardIds: action.cardIds,
        to: "library",
      });
      return playtestReducer(moved, { type: "SHUFFLE_LIBRARY" });
    }
    case "RANDOM": {
      if (
        !Number.isInteger(action.sides) ||
        action.sides < 2 ||
        action.sides > 1000
      )
        return state;
      const randomCount = state.randomCount + 1;
      const result =
        1 +
        Math.floor(
          createSeededRandom(`${state.seed}:random:${randomCount}`)() *
            action.sides,
        );
      return {
        ...state,
        randomCount,
        randomResult:
          action.sides === 2
            ? result === 1
              ? "Heads"
              : "Tails"
            : `d${action.sides}: ${result}`,
      };
    }
    case "ADD_OPPONENT":
      if (
        state.opponents.length >= 7 ||
        !action.name.trim() ||
        state.nextId >= 1_000_000
      )
        return state;
      return {
        ...state,
        nextId: state.nextId + 1,
        opponents: [
          ...state.opponents,
          {
            id: `player:${state.nextId}`,
            name: action.name.trim().slice(0, 60),
            life: 40,
            damage: {},
          },
        ],
      };
    case "UPDATE_OPPONENT":
      return {
        ...state,
        opponents: state.opponents.map((opponent) =>
          opponent.id === action.id
            ? {
                ...opponent,
                name: action.name?.slice(0, 60) || opponent.name,
                life:
                  action.life !== undefined && Number.isFinite(action.life)
                    ? Math.max(-99999, Math.min(99999, Math.trunc(action.life)))
                    : opponent.life,
              }
            : opponent,
        ),
      };
    case "REMOVE_OPPONENT":
      return {
        ...state,
        opponents: state.opponents.filter(
          (opponent) => opponent.id !== action.id,
        ),
      };
    case "COMMANDER_DAMAGE": {
      const source = action.source.trim().slice(0, 60);
      if (
        !source ||
        Object.hasOwn(Object.prototype, source) ||
        source === "prototype" ||
        !Number.isFinite(action.delta)
      )
        return state;
      return {
        ...state,
        opponents: state.opponents.map((opponent) => {
          if (
            opponent.id !== action.id ||
            (!(source in opponent.damage) &&
              Object.keys(opponent.damage).length >= 16)
          )
            return opponent;
          const damage = {
            ...opponent.damage,
            [source]: Math.max(
              0,
              Math.min(
                9999,
                (opponent.damage[source] ?? 0) + Math.trunc(action.delta),
              ),
            ),
          };
          if (!damage[source]) delete damage[source];
          return { ...opponent, damage };
        }),
      };
    }
    case "MOVE_CARD":
      return moveCard(
        state,
        action.cardId,
        action.from,
        action.to,
        action.position,
      );
    case "SEARCH_LIBRARY":
      return moveCard(state, action.cardId, "library", action.to);
    case "DRAW":
      return moveLibraryCards(state, action.count ?? 1, "hand");
    case "MILL":
      return moveLibraryCards(state, action.count ?? 1, "graveyard");
    case "SHUFFLE_LIBRARY": {
      if (state.zones.library.length < 2) return state;
      const shuffleCount = state.shuffleCount + 1;
      const seed =
        action.seed?.trim() || `${state.seed}:shuffle:${shuffleCount}`;
      return {
        ...state,
        shuffleCount,
        zones: {
          ...state.zones,
          library: shufflePlaytestCards(state.zones.library, seed),
        },
      };
    }
    case "SET_TAPPED":
      return updateCard(state, action.cardId, (card) => ({
        ...card,
        tapped: action.tapped ?? !card.tapped,
      }));
    case "UNTAP_ALL":
      return state.zones.battlefield.some((card) => card.tapped)
        ? withZones(state, { battlefield: state.zones.battlefield.map((card) => ({ ...card, tapped: false })) })
        : state;
    case "UNTAP_ALL_AND_ADVANCE": {
      const ended = playtestReducer(state, { type: "END_TURN_EFFECTS" });
      const next = { ...playtestReducer(ended, { type: "UNTAP_ALL" }), turn: state.turn + 1 };
      return action.draw ? moveLibraryCards(next, 1, "hand") : next;
    }
    case "FLIP_CARD":
      return withZones(state, {
        [action.zone]: state.zones[action.zone].map((card) =>
          card.instanceId === action.cardId
            ? turnOver(card, action.zone)
            : card,
        ),
      });
    case "ADJUST_COUNTER":
      if (!Number.isFinite(action.delta)) return state;
      return updateCard(state, action.cardId, (card) => ({
        ...card,
        counters: Math.max(
          0,
          Math.min(9999, card.counters + Math.trunc(action.delta)),
        ),
      }));
    case "ADJUST_LIFE":
      return Number.isFinite(action.delta)
        ? {
            ...state,
            life: Math.max(
              -99999,
              Math.min(99999, state.life + Math.trunc(action.delta)),
            ),
          }
        : state;
    case "ADJUST_COMMANDER_TAX":
      if (!(action.cardId in state.commanderTax)) return state;
      return {
        ...state,
        commanderTax: {
          ...state.commanderTax,
          [action.cardId]: Math.max(
            0,
            state.commanderTax[action.cardId]! + action.delta,
          ),
        },
      };
    case "RESTART":
      return createPlaytestState(action.entries, action.seed);
  }
}

export function playtestHistoryReducer(
  history: PlaytestHistoryState,
  action: PlaytestHistoryAction,
): PlaytestHistoryState {
  if (action.type === "UNDO") {
    const previous = history.past.at(-1);
    if (!previous) return history;
    return {
      past: history.past.slice(0, -1),
      present: previous,
      future: [history.present, ...history.future],
    };
  }
  if (action.type === "REDO") {
    const next = history.future[0];
    if (!next) return history;
    return {
      past: [...history.past, history.present],
      present: next,
      future: history.future.slice(1),
    };
  }

  const present = playtestReducer(history.present, action);
  if (present === history.present) return history;
  if (action.type === "RESTORE" && action.fresh) return { past: [], present, future: [] };
  return {
    past: [...history.past, history.present].slice(-MAX_PLAYTEST_HISTORY),
    present,
    future: [],
  };
}
