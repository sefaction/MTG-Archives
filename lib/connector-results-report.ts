import { z } from "zod";
import { MemberInputError } from "./connector-input-error";
import { interval } from "./connector-simulation-engine";

export const resultId = z.string().trim().min(1).max(200);
export const tableSize = z.number().int().min(2).max(32);
export const gameDate = z.string().date().refine(value => !value.startsWith("0000-"));
const label = z.string().trim().min(1).max(160);
export const opponent = z.object({ commander: label.nullish(), archetype: label.nullish() }).strict();
const gameType = z.enum(["CASUAL", "TOURNAMENT", "LEAGUE"]);
const offset = z.number().int().nonnegative().max(2_147_483_647);
const filters = {
  deckId: resultId, versionId: resultId.optional(), compareVersionId: resultId.optional(),
  from: gameDate.optional(), through: gameDate.optional(), playerCount: tableSize.nullable().optional(),
  gameType: gameType.optional(), commander: label.optional(), archetype: label.optional(),
  groupOffset: offset.optional(),
};

export const deckPerformanceInput = z.object({
  ...filters, groupBy: z.enum(["version", "month", "playerCount", "gameType"]).optional(),
  historyOffset: offset.optional(), simulationIds: z.array(resultId).min(1).max(4)
    .refine(ids => new Set(ids).size === ids.length, "Choose each simulation once.").optional(),
}).strict();
export const matchupStatisticsInput = z.object({
  ...filters, groupBy: z.enum(["commander", "archetype"]).optional(),
}).strict();
export type ReportInput = z.infer<typeof deckPerformanceInput> | z.infer<typeof matchupStatisticsInput>;
export type Game = {
  resultId: string; revision: number; versionId: string; versionName: string;
  gameType: z.infer<typeof gameType>; leagueGameId: string | null;
  playedOn: string | null; playerCount: number | null; outcome: "WIN" | "LOSS" | "DRAW" | "INCOMPLETE" | null;
  turns: number | null; opponents: z.infer<typeof opponent>[]; notes: string | null;
};

export function selectedVersions(input: ReportInput) {
  if (input.from && input.through && input.from > input.through)
    throw new MemberInputError("Choose a start date on or before the end date.");
  if (input.compareVersionId && (!input.versionId || input.versionId === input.compareVersionId))
    throw new MemberInputError("Choose two different saved versions as versionId (before) and compareVersionId (after).");
  return [input.versionId, input.compareVersionId].filter((value): value is string => !!value);
}

const normalize = (text: string) => text.trim().replace(/\s+/g, " ").toLowerCase();

// One row per seat. Unknown labels are a real group, distinct from a literal
// label like "Unknown". Repeated labels in a pod still contribute only once.
function matchupKeys(game: Game, field: "commander" | "archetype") {
  const keys = new Set(game.opponents.map(seat => seat[field] ? normalize(seat[field]) : null));
  if (!game.opponents.length || (game.playerCount && game.opponents.length < game.playerCount - 1)) keys.add(null);
  return keys;
}

function matches(game: Game, input: ReportInput) {
  if ((input.from && (!game.playedOn || game.playedOn < input.from))
    || (input.through && (!game.playedOn || game.playedOn > input.through))
    || (input.playerCount !== undefined && game.playerCount !== input.playerCount)
    || (input.gameType && game.gameType !== input.gameType)) return false;
  // A combined filter describes one opponent, not two different seats.
  return !(input.commander || input.archetype) || game.opponents.some(seat =>
    (!input.commander || normalize(seat.commander ?? "") === normalize(input.commander))
    && (!input.archetype || normalize(seat.archetype ?? "") === normalize(input.archetype)));
}

function wilson95(wins: number, completed: number) {
  if (!completed) return null;
  const [lower, upper] = interval(wins, completed);
  return { lower, upper };
}

function tally(games: Game[]) {
  const count = (test: (game: Game) => boolean) => games.filter(test).length;
  const wins = count(g => g.outcome === "WIN"), losses = count(g => g.outcome === "LOSS");
  const draws = count(g => g.outcome === "DRAW"), incomplete = count(g => g.outcome === "INCOMPLETE");
  const completed = wins + losses + draws;
  const turns = new Map<number, number>();
  for (const game of games)
    if (game.turns !== null) turns.set(game.turns, (turns.get(game.turns) ?? 0) + 1);
  return {
    games: games.length, completed, wins, losses, draws, incomplete,
    byGameType: { casual: count(g => g.gameType === "CASUAL"), tournament: count(g => g.gameType === "TOURNAMENT"),
      linkedLeague: count(g => g.gameType === "LEAGUE") },
    winRate: completed ? wins / completed : null, winRateWilson95: wilson95(wins, completed),
    turns: [...turns].sort(([a], [b]) => a - b).map(([turns, games]) => ({ turns, games })),
    missing: {
      outcome: games.length - completed - incomplete, playedOn: count(g => !g.playedOn),
      playerCount: count(g => !g.playerCount), turns: count(g => g.turns === null),
      commander: count(g => matchupKeys(g, "commander").has(null)),
      archetype: count(g => matchupKeys(g, "archetype").has(null)),
    },
  };
}

function page<T>(rows: T[], start: number) {
  return { total: rows.length, rows: rows.slice(start, start + 20), nextOffset: rows.length > start + 20 ? start + 20 : null };
}

export function summarizeGames(
  source: Game[], input: ReportInput, groupBy: NonNullable<ReportInput["groupBy"]>,
) {
  const games = source.filter(game => matches(game, input));
  const groups = new Map<string | number | null, Game[]>();
  for (const game of games) {
    const keys = groupBy === "commander" || groupBy === "archetype" ? matchupKeys(game, groupBy)
      : [groupBy === "version" ? game.versionId : groupBy === "month" ? game.playedOn?.slice(0, 7) ?? null : game[groupBy]];
    for (const key of keys) {
      const existing = groups.get(key);
      if (existing) existing.push(game);
      else groups.set(key, [game]);
    }
  }
  const compare = (rows: Game[]) => {
    if (!input.compareVersionId) return;
    const before = tally(rows.filter(g => g.versionId === input.versionId));
    const after = tally(rows.filter(g => g.versionId === input.compareVersionId));
    return {
      before: { versionId: input.versionId, ...before }, after: { versionId: input.compareVersionId, ...after },
      winRateDifference: before.winRate === null || after.winRate === null ? null : after.winRate - before.winRate,
    };
  };
  const grouped = page([...groups], input.groupOffset ?? 0);
  return {
    overall: tally(games), comparison: compare(games), groupBy,
    groups: { ...grouped, rows: grouped.rows.map(([key, rows]) => ({
      key, versionName: groupBy === "version" ? rows[0].versionName : undefined,
      ...tally(rows), comparison: groupBy === "version" ? undefined : compare(rows),
    })) },
    history: "historyOffset" in input && input.historyOffset !== undefined ? page(games, input.historyOffset) : undefined,
    coverage: { availableBeforeFilters: source.length, excludedByFilters: source.length - games.length,
      undatedBeforeFilters: source.filter(g => !g.playedOn).length },
    interpretation: [
      "Win rate is wins divided by wins, losses and draws. Turn counts cover all logged games with a known length.",
      "Each game counts once overall and once per distinct matchup label. Groups may overlap. A null matchup includes unreported seats or labels. Missing counts are numbers of games.",
      "Wilson 95% intervals assume independent games. Small samples, repeated opponents, table size, player skill, changing play groups and selective logging can skew comparisons. Differences do not establish cause.",
    ],
  };
}
