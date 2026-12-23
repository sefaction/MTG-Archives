import assert from "node:assert/strict";
import test from "node:test";
import {
  deckPerformanceInput, gameResultChange, matchupStatisticsInput, samePlayedList,
} from "../lib/connector-results";
import { selectedVersions, summarizeGames, type Game } from "../lib/connector-results-report";

const deckId = "deck", versionId = "before";
const manual = { type: "CASUAL", playedOn: "2024-02-29", playerCount: 4, outcome: "WIN" };
const change = { kind: "record_game_result", deckId, versionId, game: manual };
const game = (data: Partial<Game> = {}): Game => ({
  resultId: "game", revision: 1, versionId, versionName: "Before", gameType: "CASUAL", leagueGameId: null,
  playedOn: "2024-02-29", playerCount: 4, outcome: "WIN", turns: 7, notes: "private", opponents: [], ...data,
});

test("only real games with a saved version and well-formed optional details can be reviewed", () => {
  for (const outcome of ["WIN", "LOSS", "DRAW", "INCOMPLETE", null, undefined])
    assert(gameResultChange.safeParse({ ...change, game: { ...manual, outcome } }).success);
  assert(gameResultChange.safeParse({ ...change, game: { type: "TOURNAMENT" } }).success);
  assert(gameResultChange.safeParse({ ...change, game: { type: "LEAGUE", gameId: "official" } }).success);
  for (const game of [
    { type: "SIMULATION" }, { ...manual, simulationId: "run" }, { ...manual, outcome: "WON" },
    { ...manual, playedOn: "2025-02-29" }, { ...manual, playedOn: "0000-01-01" }, { ...manual, playerCount: 1 },
    { ...manual, playerCount: 2.5 }, { ...manual, gameId: "official" }, { type: "LEAGUE" },
    { type: "LEAGUE", gameId: "official", outcome: "WIN" }, { type: "LEAGUE", gameId: "official", pointsAwarded: 5 },
  ]) assert(!gameResultChange.safeParse({ ...change, game }).success);
  for (const invalid of [
    { versionId: undefined }, { ownerUserId: "other" }, { turns: -1 }, { notes: "x".repeat(2001) },
    { opponents: [{ memberId: "secret" }] }, { opponents: [{ commander: " " }] }, { correct: { resultId: "old" } },
  ]) assert(!gameResultChange.safeParse({ ...change, ...invalid }).success);
});

test("league links require the same list, including commander, quantities and sideboard", () => {
  const land = { cardName: "Island", quantity: 1, section: "MAINBOARD", isCommander: false };
  const commander = { ...land, cardName: "Captain", isCommander: true };
  const rows = [commander, { ...land, quantity: 2 }, { ...land, section: "MAYBEBOARD" }];
  assert(samePlayedList(rows, [land, { ...land, cardName: "island" }, { ...commander, section: "COMMANDER" }]));
  assert(!samePlayedList([], []));
  assert(!samePlayedList(rows, [commander, land]));
  assert(!samePlayedList(rows, [commander, land, { ...land, section: "SIDEBOARD" }]));
  assert(!samePlayedList(rows, [{ ...commander, isCommander: false }, land, land]));
});

test("new decks, unknown outcomes and incomplete games never imply a zero win rate", () => {
  const empty = summarizeGames([], { deckId }, "version");
  assert.equal(empty.overall.games, 0);
  assert.equal(empty.overall.winRate, null);
  assert.equal(empty.groups.total, 0);
  const { overall } = summarizeGames([
    game({ outcome: null, playedOn: null, playerCount: null, turns: null }),
    game({ outcome: "INCOMPLETE" }),
  ], { deckId }, "month");
  assert.equal(overall.winRate, null);
  assert.equal(overall.winRateWilson95, null);
  assert.equal(overall.incomplete, 1);
  assert.deepEqual(overall.missing, { outcome: 1, playedOn: 1, playerCount: 1, turns: 1, commander: 2, archetype: 2 });
  assert.deepEqual(overall.turns, [{ turns: 7, games: 1 }]);
});

test("one multiplayer game counts once per distinct label, with overlap and a missing seat", () => {
  const source = [
    game({ opponents: [
      { commander: "Captain", archetype: "Big   Mana" }, { commander: "captain", archetype: "big mana" },
      { commander: "Queen", archetype: "Tempo" },
    ] }),
    game({ resultId: "other", opponents: [{ commander: "Captain" }], outcome: "LOSS" }),
  ];
  const { overall, groups } = summarizeGames(source, { deckId }, "commander");
  assert.equal(overall.games, 2);
  assert.equal(overall.missing.commander, 1);
  assert.deepEqual(groups.rows.map(row => [row.key, row.games]), [["captain", 2], ["queen", 1], [null, 1]]);
  assert.equal(groups.rows[1].winRate, 1);
  assert(groups.rows[1].winRateWilson95!.lower < 0.21);
  const archetypes = summarizeGames(source, { deckId }, "archetype");
  assert.deepEqual(archetypes.groups.rows.map(row => [row.key, row.games]), [["big mana", 1], ["tempo", 1], [null, 1]]);
  const match = (archetype: string) => summarizeGames(source, { deckId, commander: "Captain", archetype }, "version");
  assert.equal(match("Big Mana").overall.games, 1);
  assert.equal(match("Tempo").overall.games, 0);
  assert(!JSON.stringify(archetypes).includes("private"));
});

test("before/after uses completed games including draws and reports denominators for each matchup", () => {
  const input = { deckId, versionId, compareVersionId: "after" };
  const source = [game(), game({ outcome: "LOSS" }), game({ outcome: "DRAW", turns: 3 }),
    game({ outcome: "INCOMPLETE", turns: null }), game({ versionId: "after" })];
  const { overall, comparison, groups } = summarizeGames(source, input, "commander");
  assert.equal(overall.games, 5);
  assert.equal(overall.completed, 4);
  assert.equal(overall.winRate, 0.5);
  assert.deepEqual(overall.turns, [{ turns: 3, games: 1 }, { turns: 7, games: 3 }]);
  assert.equal(comparison!.before.winRate, 1 / 3);
  assert.equal(comparison!.after.winRate, 1);
  assert.equal(comparison!.winRateDifference, 1 - 1 / 3);
  assert.deepEqual(groups.rows[0].comparison, comparison);
  assert.equal(summarizeGames([game()], input, "version").comparison!.winRateDifference, null);
  assert.throws(() => selectedVersions({ deckId, compareVersionId: "after" }));
  assert.throws(() => selectedVersions({ ...input, compareVersionId: versionId }));
});

test("inclusive time filters and table size distinguish undated and unknown seats", () => {
  const source = [game(), game({ playerCount: null, playedOn: null }), game({ playedOn: "2024-03-01", gameType: "LEAGUE" })];
  const input = { deckId, from: "2024-02-29", through: "2024-02-29" };
  const month = summarizeGames(source, input, "month");
  assert.equal(month.overall.games, 1);
  assert.equal(month.groups.rows[0].key, "2024-02");
  assert.equal(month.coverage.undatedBeforeFilters, 1);
  assert.equal(month.coverage.excludedByFilters, 2);
  assert.equal(summarizeGames(source, { deckId, playerCount: null }, "month").overall.games, 1);
  assert.equal(summarizeGames(source, { deckId, gameType: "LEAGUE" }, "playerCount").groups.rows[0].key, 4);
  const four = summarizeGames(source, { deckId, playerCount: 4 }, "gameType");
  assert.equal(four.groups.total, 2);
  assert.deepEqual(four.overall.byGameType, { casual: 1, tournament: 0, linkedLeague: 1 });
  assert.throws(() => selectedVersions({ ...input, from: "2024-03-01" }));
});

test("only explicit owner history requests include private details and paging leaves totals intact", () => {
  const source = Array.from({ length: 21 }, (_, i) => game({ resultId: String(i), versionId: "v" + i }));
  const input = deckPerformanceInput.parse({ deckId, historyOffset: 0 });
  const first = summarizeGames(source, input, "version");
  assert.equal(first.history!.nextOffset, 20);
  assert.equal(first.groups.nextOffset, 20);
  assert.equal(first.history!.rows[0].notes, "private");
  const last = summarizeGames(source, { ...input, historyOffset: 20, groupOffset: 20 }, "version");
  assert.equal(last.overall.games, 21);
  assert.equal(last.groups.total, 21);
  assert.equal(last.groups.rows.length, 1);
  assert.equal(last.history!.rows[0].resultId, "20");
  assert.equal(last.history!.nextOffset, null);
  assert(!matchupStatisticsInput.safeParse(input).success);
});
