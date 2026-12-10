import assert from "node:assert/strict";
import test from "node:test";
import {
  placementGroups,
  seasonPrizes,
  topPodChoices,
  requireSelection,
} from "../lib/league-season-rules";
import { buildLeagueStandings } from "../lib/commander-league";

const rank = (memberId: string, points: number, finishScore = 0) => ({
  memberId,
  points,
  finishScore,
});
test("simultaneous eliminations share credit for occupied places", () => {
  const places = [2, 4, 1, 2],
    groups = placementGroups(places);
  const rows = buildLeagueStandings(
    places.map((place, i) => ({
      memberId: String(i),
      displayName: String(i),
      result: place === 1 ? "WIN" : "LOSS",
      finishPosition: place,
      finishGroupSize: groups.get(place),
      pointsAwarded: 0,
      participantCount: 4,
    })),
  );
  assert.deepEqual(
    rows.map((r) => r.finishScore),
    [4, 2.5, 2.5, 1],
  );
  assert.throws(() => placementGroups([1, 2, 2, 3]));
});
test("only the tied fourth-place boundary seats depend on dice", () => {
  const rows = [6, 5, 4, 3, 3, 3, 2, 1].map((n, i) => rank(String(i), n));
  const choices = topPodChoices(rows);
  assert.deepEqual(choices, {
    guaranteed: ["0", "1", "2"],
    candidates: ["3", "4", "5"],
    seats: 1,
  });
  assert.throws(() => requireSelection(["7"], choices.candidates, 1));
  rows[4].finishScore = 1;
  assert.deepEqual(topPodChoices(rows).candidates, ["4"]);
});
test("whole prize shares stay whole and the lowest fractional standings round first", () => {
  const rows = [rank("A", 6), rank("B", 3), rank("C", 2), rank("D", 1)];
  const result = seasonPrizes(rows, 10);
  assert.deepEqual(
    result.awards.map((a) => a.base + Number(a.rounded)),
    [5, 2, 2, 1],
  );
  assert.equal(result.remaining, 0);
});
test("a prize at an exact standings tie requires a recorded roll and preserves standings", () => {
  const rows = [rank("A", 5), rank("B", 2), rank("C", 2), rank("D", 1)];
  const preview = seasonPrizes(rows, 4);
  assert.deepEqual(preview.roll, { candidates: ["B", "C"], seats: 1 });
  assert.equal(preview.remaining, 1);
  assert.throws(() => seasonPrizes(rows, 4, ["D"]));
  const awarded = seasonPrizes(rows, 4, ["C"]);
  assert.deepEqual(
    awarded.awards.map((a) => a.base + Number(a.rounded)),
    [2, 0, 1, 1],
  );
  assert.equal(awarded.remaining, 0);
  assert.equal(seasonPrizes([rank("A", 0)], 3).remaining, 3);
});
