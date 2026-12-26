import type { CommanderLeagueGameStatus } from "@prisma/client";

export type SeasonRank = {
  memberId: string;
  points: number;
  finishScore: number;
};

export function compareSeasonRank(a: SeasonRank, b: SeasonRank) {
  return b.points - a.points || b.finishScore - a.finishScore;
}

export function podStatusLabel(game: { status: CommanderLeagueGameStatus; outcomeRecorded: boolean }) {
  if (game.status === "COMPLETED") return "Finished";
  if (game.status === "CANCELLED") return "Cancelled";
  return game.outcomeRecorded ? "Result saved, not finished yet" : "Not played yet";
}

/** Asked before a decklist is frozen; says so when the deck is not a full Commander deck. */
export function submitDeckQuestion(whose: string, count: number, month: string) {
  return `Submit ${whose} for ${month}? It has ${count} ${count === 1 ? "card" : "cards"}. ${count === 100 ? "" : "A Commander deck normally has 100. "}It becomes the ${month} deck, is frozen, and cannot be changed or taken back.`;
}

/** The finishing places decide the result: one player alone in first wins, several in first draw. */
export function resultsFromPlaces(places: number[]) {
  const first = places.filter((place) => place === 1).length;
  if (!first) throw new Error("Choose who finished first.");
  return places.map((place) => (place !== 1 ? "LOSS" as const : first === 1 ? "WIN" as const : "DRAW" as const));
}

// Players occupying a tied group's places share their average placement credit.
export function placementGroups(positions: number[]) {
  const sorted = [...positions].sort((a, b) => a - b);
  const groups = new Map<number, number>();
  for (let i = 0; i < sorted.length; ) {
    const place = sorted[i];
    if (place !== i + 1)
      throw new Error(
        "Use the first occupied place for each group, for example 1, 2, 2, 4.",
      );
    let end = i + 1;
    while (sorted[end] === place) end++;
    groups.set(place, end - i);
    i = end;
  }
  return groups;
}

export function topPodChoices(rows: SeasonRank[]) {
  if (rows.length !== 8)
    throw new Error("Assign eight active players before seating the pods.");
  const sorted = [...rows].sort(compareSeasonRank);
  const cutoff = sorted[3];
  const guaranteed = sorted
    .filter((row) => compareSeasonRank(row, cutoff) < 0)
    .map((row) => row.memberId);
  const candidates = sorted
    .filter((row) => compareSeasonRank(row, cutoff) === 0)
    .map((row) => row.memberId);
  return { guaranteed, candidates, seats: 4 - guaranteed.length };
}

export function requireSelection(
  selection: string[],
  candidates: string[],
  seats: number,
) {
  if (
    selection.length !== seats ||
    new Set(selection).size !== seats ||
    selection.some((id) => !candidates.includes(id))
  )
    throw new Error(`Select exactly ${seats} eligible players.`);
}

// Use integer remainders so whole shares can never acquire a rounding pack.
export function seasonPrizes<T extends SeasonRank>(
  rows: T[],
  packs: number,
  rollWinners: string[] = [],
) {
  const total = rows.reduce((sum, row) => sum + row.points, 0);
  const awards = rows.map((row) => {
    const numerator = packs * row.points;
    const base = total ? Math.floor(numerator / total) : 0;
    return {
      ...row,
      base,
      rounded: false,
      exact: total ? numerator / total : 0,
      percent: total ? (100 * row.points) / total : 0,
      fractional: total > 0 && numerator % total !== 0,
    };
  });
  let remaining = packs - awards.reduce((sum, row) => sum + row.base, 0);
  const eligible = awards
    .filter((row) => row.fractional)
    .sort((a, b) => compareSeasonRank(b, a));
  let roll: { candidates: string[]; seats: number } | null = null;
  for (let i = 0; i < eligible.length && remaining > 0; ) {
    let end = i + 1;
    while (
      end < eligible.length &&
      compareSeasonRank(eligible[i], eligible[end]) === 0
    )
      end++;
    const group = eligible.slice(i, end);
    if (remaining >= group.length) {
      for (const row of group) row.rounded = true;
      remaining -= group.length;
    } else {
      roll = { candidates: group.map((row) => row.memberId), seats: remaining };
      if (rollWinners.length) {
        requireSelection(rollWinners, roll.candidates, roll.seats);
        for (const row of group)
          row.rounded = rollWinners.includes(row.memberId);
        remaining = 0;
      }
      break;
    }
    i = end;
  }
  return { awards, roll, remaining, total };
}
