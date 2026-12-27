import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { MemberInputError } from "./connector-input-error";
import { getPlaytestHistory } from "./connector-simulations";
import {
  deckPerformanceInput, gameDate, matchupStatisticsInput, opponent, resultId, selectedVersions,
  summarizeGames, tableSize, type Game, type ReportInput,
} from "./connector-results-report";
import { credentialDigest } from "./scan-connector-policy";

export { deckPerformanceInput, matchupStatisticsInput };
type Tx = Prisma.TransactionClient;
const manual = {
  playedOn: gameDate.nullish(), playerCount: tableSize.nullish(),
  outcome: z.enum(["WIN", "LOSS", "DRAW", "INCOMPLETE"]).nullish(),
};
export const gameResultChange = z.object({
  kind: z.literal("record_game_result"), deckId: resultId, versionId: resultId,
  correct: z.object({ resultId, revision: z.number().int().positive().max(2_147_483_647) }).strict().optional(),
  game: z.discriminatedUnion("type", [
    z.object({ type: z.literal("CASUAL"), ...manual }).strict(),
    z.object({ type: z.literal("TOURNAMENT"), ...manual }).strict(),
    z.object({ type: z.literal("LEAGUE"), gameId: resultId }).strict(),
  ]),
  turns: z.number().int().min(1).max(10000).nullish(),
  opponents: z.array(opponent).max(31).optional(),
  notes: z.string().trim().max(2000).nullish(),
}).strict();
type Change = z.infer<typeof gameResultChange>;

const unavailable = () => new MemberInputError("Choose a saved version of an ordinary deck you own.");
const stale = () => new MemberInputError("Refresh your private game history and request a new preview.");

async function requireDeck(tx: Tx, actorId: string, deckId: string, lock = false) {
  const [deck] = await tx.$queryRaw<{ name: string }[]>`
    SELECT d.name FROM "Deck" d WHERE d.id = ${deckId} AND d."ownerUserId" = ${actorId} AND d."mainDeckId" IS NULL
      AND NOT EXISTS (SELECT 1 FROM "CommanderLeagueDeck" ld WHERE ld."archiveDeckId" = d.id)
    ${lock ? Prisma.sql`FOR SHARE OF d` : Prisma.empty}`;
  if (!deck) throw unavailable();
  return deck;
}

// Both recording and reading a link require the actor's actual, non-absent
// seat and current membership. Never select another player's deck or notes.
function leagueFacts(actorId: string, gameId: Prisma.Sql, lock = false) {
  return Prisma.sql`
    SELECT to_char(g."playedAt", 'YYYY-MM-DD') AS "playedOn", p.result::text AS outcome, s.id AS "submissionId",
      (SELECT count(*)::int FROM "CommanderLeagueGameParticipant" seats
       WHERE seats."gameId" = g.id AND NOT seats.absent) AS "playerCount"
    FROM "CommanderLeagueGame" g
    JOIN "CommanderLeagueRound" r ON r.id = g."roundId" AND r."leagueId" = g."leagueId"
    JOIN "CommanderLeagueMember" m ON m."leagueId" = g."leagueId" AND m."userId" = ${actorId} AND m.active
    JOIN "CommanderLeagueGameParticipant" p ON p."gameId" = g.id AND p."memberId" = m.id AND NOT p.absent
    JOIN "CommanderLeagueDeckSubmission" s ON s."participantId" = p.id
    WHERE g.id = ${gameId} AND g.status = 'COMPLETED'
    ${lock ? Prisma.sql`FOR SHARE OF g, m, p, s` : Prisma.empty}`;
}

const card = z.object({
  cardName: z.string().trim().min(1), section: z.enum(["MAINBOARD", "COMMANDER", "SIDEBOARD", "MAYBEBOARD"]),
  isCommander: z.boolean(), quantity: z.number().int().positive(),
});

// Compare the submitted playable list, including sideboard and commander
// designation. Split printings and private maybeboard ideas don't change it.
export function samePlayedList(version: unknown, submission: unknown) {
  function list(input: unknown) {
    const counts = new Map<string, number>();
    for (const row of z.array(card).parse(input)) {
      if (row.section === "MAYBEBOARD") continue;
      const section = row.isCommander ? "COMMANDER" : row.section;
      const key = JSON.stringify([section, row.cardName.toLowerCase()]);
      counts.set(key, (counts.get(key) ?? 0) + row.quantity);
    }
    return counts;
  }
  const a = list(version), b = list(submission);
  return !!a.size && a.size === b.size && [...a].every(([key, count]) => b.get(key) === count);
}

async function linkedGame(tx: Tx, actorId: string, gameId: string, rows: unknown,
  correcting: string | undefined, lock: boolean) {
  type Official = { playedOn: string; outcome: "WIN" | "LOSS" | "DRAW"; playerCount: number; submissionId: string };
  const [official] = await tx.$queryRaw<Official[]>(leagueFacts(actorId, Prisma.sql`${gameId}`, lock));
  if (!official || official.playerCount < 2)
    throw new MemberInputError("Choose a completed league game you played as a current member.");
  const cards = await tx.commanderLeagueDeckSnapshotCard.findMany({
    where: { submissionId: official.submissionId },
    select: { cardName: true, section: true, isCommander: true, quantity: true },
  });
  if (!samePlayedList(rows, cards))
    throw new MemberInputError("Choose the saved version that matches your submitted league deck.");
  const [existing] = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "DeckGameResult" WHERE "ownerUserId" = ${actorId} AND "leagueGameId" = ${gameId}`;
  if (existing && existing.id !== correcting)
    throw new MemberInputError("You already linked this game. Correct the existing record instead.");
  return { playedOn: official.playedOn, outcome: official.outcome, playerCount: official.playerCount, leagueGameId: gameId };
}

async function records(tx: Tx, actorId: string, deckId: string, versions: string[], includeNotes: boolean,
  correction?: Change["correct"], lock = false) {
  const rows = await tx.$queryRaw<Game[]>`
    SELECT h.id AS "resultId", h.revision, h."versionId", v.name AS "versionName", h."gameType", h."leagueGameId",
      coalesce(to_char(h."playedOn", 'YYYY-MM-DD'), official."playedOn") AS "playedOn",
      coalesce(h."playerCount", official."playerCount") AS "playerCount",
      coalesce(h.outcome, official.outcome) AS outcome, h.turns, h.opponents,
      ${includeNotes ? Prisma.sql`h.notes` : Prisma.sql`NULL::text`} AS notes
    FROM "DeckGameResult" h
    JOIN "DeckPlanVersion" v ON v.id = h."versionId" AND v."ownerUserId" = h."ownerUserId"
      AND v."sourceDeckId" = h."sourceDeckId"
    LEFT JOIN LATERAL (${leagueFacts(actorId, Prisma.sql`h."leagueGameId"`)}) official ON true
    WHERE h."ownerUserId" = ${actorId} AND h."sourceDeckId" = ${deckId}
      ${versions.length ? Prisma.sql`AND h."versionId" IN (${Prisma.join(versions)})` : Prisma.empty}
      ${correction ? Prisma.sql`AND h.id = ${correction.resultId} AND h.revision = ${correction.revision}` : Prisma.empty}
    ORDER BY "playedOn" DESC NULLS LAST, h."createdAt" DESC, h.id
    ${lock ? Prisma.sql`FOR UPDATE OF h` : Prisma.empty}`;
  const available = rows.filter(g => g.gameType !== "LEAGUE" || (g.outcome && g.playerCount && g.playerCount >= 2));
  return { available, unavailableLeagueLinks: rows.length - available.length };
}

export async function describeGameResult(tx: Tx, actorId: string, change: Change, confirming = false) {
  const { deckId, versionId, game, correct, opponents = [] } = change;
  const deck = await requireDeck(tx, actorId, deckId, confirming);
  const [version] = await tx.$queryRaw<{ name: string; rows: Prisma.JsonValue }[]>`
    SELECT name, rows FROM "DeckPlanVersion"
    WHERE id = ${versionId} AND "ownerUserId" = ${actorId} AND "sourceDeckId" = ${deckId}
    ${confirming ? Prisma.sql`FOR SHARE` : Prisma.empty}`;
  if (!version) throw unavailable();
  const before = correct
    ? (await records(tx, actorId, deckId, [], true, correct, confirming)).available[0]
    : null;
  if (correct && !before) throw stale();
  if (before?.leagueGameId && (game.type !== "LEAGUE" || game.gameId !== before.leagueGameId))
    throw new MemberInputError("Keep the original league link. Only the version and private details can be corrected.");
  const facts = game.type === "LEAGUE"
    ? await linkedGame(tx, actorId, game.gameId, version.rows, correct?.resultId, confirming)
    : { leagueGameId: null, playedOn: game.playedOn ?? null, playerCount: game.playerCount ?? null, outcome: game.outcome ?? null };
  if (facts.playedOn && facts.playedOn > new Date().toISOString().slice(0, 10))
    throw new MemberInputError("Choose a game date no later than today.");
  if (facts.playerCount && opponents.length >= facts.playerCount)
    throw new MemberInputError("Enter at most one opponent per other seat at the table.");
  return {
    action: change.kind, deckId, deckName: deck.name, versionId, versionName: version.name,
    listRevision: credentialDigest(JSON.stringify(version.rows)), before,
    after: { gameType: game.type, ...facts, turns: change.turns ?? null, opponents, notes: change.notes || null },
    confirmation: "Save this real game privately. A correction replaces all reviewed details. League scores and decklists stay unchanged.",
  };
}

type Summary = Awaited<ReturnType<typeof describeGameResult>>;

// Called only after the signed preview has been re-read and compared in the
// serializable confirmation transaction. Keep the shared audit receipt opaque.
export async function applyGameResult(tx: Tx, actorId: string, change: Change, summary: Summary) {
  const { correct, deckId, versionId } = change;
  const { gameType, leagueGameId, turns, opponents, notes } = summary.after;
  const playedOn = leagueGameId ? null : summary.after.playedOn;
  const playerCount = leagueGameId ? null : summary.after.playerCount;
  const outcome = leagueGameId ? null : summary.after.outcome;
  const values = Prisma.sql`${versionId}, ${gameType}, ${leagueGameId}, ${playedOn}::date,
    ${playerCount}, ${outcome}, ${turns}, ${JSON.stringify(opponents)}::jsonb, ${notes}, CURRENT_TIMESTAMP`;
  const query = correct ? Prisma.sql`
    UPDATE "DeckGameResult" SET revision = revision + 1, ("versionId", "gameType", "leagueGameId", "playedOn", "playerCount", outcome,
      turns, opponents, notes, "updatedAt") = (${values})
    WHERE id = ${correct.resultId} AND "ownerUserId" = ${actorId} AND "sourceDeckId" = ${deckId}
      AND revision = ${correct.revision}
    RETURNING id, revision`
    : Prisma.sql`
    INSERT INTO "DeckGameResult" (id, "ownerUserId", "sourceDeckId", "versionId", "gameType", "leagueGameId",
      "playedOn", "playerCount", outcome, turns, opponents, notes, "updatedAt")
    VALUES (${randomUUID()}, ${actorId}, ${deckId}, ${values})
    ON CONFLICT ("ownerUserId", "leagueGameId") DO NOTHING RETURNING id, revision`;
  const [saved] = await tx.$queryRaw<{ id: string; revision: number }[]>(query);
  if (!saved) throw stale();
  return { action: change.kind, resultId: saved.id, revision: saved.revision };
}

async function report(tx: Tx, actorId: string, input: ReportInput, groupBy: NonNullable<ReportInput["groupBy"]>) {
  const versions = selectedVersions(input);
  const deck = await requireDeck(tx, actorId, input.deckId);
  if (versions.length) {
    const owned = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "DeckPlanVersion" WHERE "ownerUserId" = ${actorId} AND "sourceDeckId" = ${input.deckId}
        AND id IN (${Prisma.join(versions)})`;
    if (owned.length !== versions.length) throw unavailable();
  }
  const { available, unavailableLeagueLinks } = await records(tx, actorId, input.deckId, versions, "historyOffset" in input);
  const result = summarizeGames(available, input, groupBy);
  return {
    deckId: input.deckId, deckName: deck.name, versionIds: versions.length ? versions : null, ...result,
    coverage: { ...result.coverage, unavailableLeagueLinks, simulatedGamesIncluded: 0 },
  };
}

export async function getDeckPerformance(tx: Tx, actorId: string, input: z.infer<typeof deckPerformanceInput>) {
  const performance = await report(tx, actorId, input, input.groupBy ?? "version");
  if (!input.simulationIds?.length) return { ...performance, simulations: null };
  const versions = selectedVersions(input);
  // A proposed edit can retain the baseline's version ID. Only actual saved
  // lists qualify, and neither scenario metrics nor trial counts enter tally().
  const runs = await Promise.all(input.simulationIds.map(async runId => {
    const run = await getPlaytestHistory(tx, actorId, { runId, limit: 10 });
    if (!("summary" in run)) throw unavailable();
    const { baseline, variant, modelVersion, scenario, assumptions } = run.summary;
    const lists = [baseline, variant].flatMap(list => {
      if (!list || list.deckId !== input.deckId || !list.versionId || list.proposal
        || (versions.length && !versions.includes(list.versionId))) return [];
      const { versionId, revision, completed, incomplete, byTurn } = list;
      return [{ versionId, revision, completed, incomplete, byTurn }];
    });
    if (!lists.length) throw new MemberInputError("Choose simulations of the selected saved versions.");
    return { runId, modelVersion, currentModel: run.currentModel, scenario, assumptions, lists };
  }));
  return { ...performance, simulations: {
    runs,
    interpretation: "Modeled milestones only. Real-game filters do not apply to trials. Check model versions, assumptions, scenarios and incomplete trials before comparing.",
  } };
}

export async function getMatchupStatistics(tx: Tx, actorId: string, input: z.infer<typeof matchupStatisticsInput>) {
  return report(tx, actorId, input, input.groupBy ?? "commander");
}
