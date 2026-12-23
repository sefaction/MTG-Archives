import assert from "node:assert/strict";
import test from "node:test";
import { leagueGameChange } from "../lib/connector-league-game";
import { validateLeagueResult, type LeagueGameEntry } from "../lib/league-game";

const players = (count: number): LeagueGameEntry[] => Array.from({ length: count }, (_, index) => ({
  memberId: "player-" + index, deckId: "deck-" + index, result: index === 0 ? "WIN" : "LOSS", finishPosition: index + 1,
}));
const game = { kind: "record_league_game", leagueId: "league", roundId: "round", playedAt: "2026-06-03", participants: players(4) };

test("classic league results require a winner with complete unique placements or an unranked draw", () => {
  for (const size of [2, 4, 8]) {
    assert.doesNotThrow(() => validateLeagueResult(players(size)));
    assert.doesNotThrow(() => validateLeagueResult(players(size).map(entry => ({ ...entry, finishPosition: null, result: "DRAW" }))));
  }
  assert.throws(() => validateLeagueResult(players(1)));
  assert.throws(() => validateLeagueResult(players(9)));
  const [first, second] = players(2);
  assert.throws(() => validateLeagueResult([first, first]));
  assert.throws(() => validateLeagueResult([first, { ...second, result: "DRAW" }]));
  assert.throws(() => validateLeagueResult([first, { ...second, result: "WIN" }]));
  assert.throws(() => validateLeagueResult([{ ...first, finishPosition: 2 }, { ...second, finishPosition: 1 }]));
  assert.throws(() => validateLeagueResult(players(2).map(entry => ({ ...entry, result: "DRAW" }))));
  for (const finishPosition of [null, Number.NaN, -1, 0, 1, 1.5, 3])
    assert.throws(() => validateLeagueResult([first, { ...second, finishPosition }]));
});

test("league input cannot turn playtest data, draft statuses or supplied point totals into a scored result", () => {
  assert(leagueGameChange.safeParse(game).success);
  assert(leagueGameChange.safeParse({ ...game, playedAt: "2026-06-03T20:04:00-05:00" }).success);
  for (const extra of [
    { kind: "record_playtest" }, { status: "DRAFT" }, { playedAt: "2026-02-30" }, { playtestId: "sample" },
    { participants: game.participants.map(entry => ({ ...entry, pointsAwarded: 100 })) },
  ]) assert.equal(leagueGameChange.safeParse({ ...game, ...extra }).success, false);
});
