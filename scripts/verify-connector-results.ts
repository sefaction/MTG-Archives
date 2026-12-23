import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import { confirmChange, memberChange, previewChange } from "../lib/archive-connector-confirmation";
import {
  applyGameResult, describeGameResult, gameResultChange, getDeckPerformance, getMatchupStatistics,
} from "../lib/connector-results";

const db = new PrismaClient();
const rollback = new Error("Rollback");
async function verify(tx: Prisma.TransactionClient) {
  const owner = randomUUID(), other = randomUUID(), guest = randomUUID();
  for (const id of [owner, other, guest]) await tx.user.create({ data: {
    id, username: id, displayName: id, passwordHash: randomUUID(), role: id === other ? "ADMIN" : "PLAYER",
  } });
  const { id: deckId } = await tx.deck.create({ data: {
    ownerUserId: owner, name: "Public list", visibility: "PUBLIC", cards: { create: { cardName: "Island", quantity: 2 } },
  } });
  const row = { cardName: "Island", quantity: 2, section: "MAINBOARD" as const, isCommander: false };
  const version = async (name: string, count: number, ownerUserId = owner) =>
    (await tx.deckPlanVersion.create({ data: {
      name, ownerUserId, sourceDeckId: deckId, deckName: "Public list", format: "COMMANDER",
      rows: [{ ...row, quantity: count, id: "land", cardId: null, oracleId: null, scryfallId: null, setCode: null,
        collectorNumber: null, notes: null, requestedFinish: null }],
    } })).id;
  const versionId = await version("First", 2), later = await version("Second", 3);
  const foreign = await version("Other owner's history", 2, other);
  const game = { type: "CASUAL", playerCount: 4, outcome: "WIN", playedOn: "2025-04-20" };
  const casual = { kind: "record_game_result", deckId, versionId, game, turns: 8,
    opponents: [{ commander: "Captain" }, { commander: "Captain" }], notes: "Private owner's note" };
  const review = (input: object, id = owner, confirming = false) =>
    describeGameResult(tx, id, gameResultChange.parse(input), confirming);
  const actor = { id: owner, displayName: "Owner", playerId: null };
  const grant = { id: randomUUID(), scopes: ["archive:read", "archive:write"], leagueScoring: false, securityKey: randomUUID() };
  const preview = (input: object) => previewChange(tx, actor, grant, memberChange.parse(input));
  const confirm = (token: string) => confirmChange(tx, actor, grant, token);
  const save = async (input: object) => {
    const { confirmationToken } = await preview(input);
    const first = await confirm(confirmationToken);
    assert.equal(first.replay, false);
    const second = await confirm(confirmationToken);
    assert.equal(second.replay, true);
    assert.deepEqual(second.result, first.result);
    return z.object({ action: z.literal("record_game_result"), resultId: z.string(), revision: z.number() })
      .strict().parse(first.result);
  };
  await assert.rejects(review(casual, other), /own/);
  await assert.rejects(review({ ...casual, versionId: foreign }), /own/);
  await assert.rejects(review({ ...casual, game: { ...game, playerCount: 2 } }), /seat/);
  await assert.rejects(review({ ...casual, game: { ...game, playedOn: "9999-01-01" } }), /today/);
  await assert.rejects(getDeckPerformance(tx, other, { deckId, historyOffset: 0 }), /own/);
  await assert.rejects(getMatchupStatistics(tx, other, { deckId }), /own/);
  await assert.rejects(getDeckPerformance(tx, owner, { deckId, versionId: foreign }), /own/);
  await review(casual);
  assert.equal((await getDeckPerformance(tx, owner, { deckId })).overall.games, 0);
  const receipt = await save(casual);
  assert.deepEqual(Object.keys(receipt).sort(), ["action", "resultId", "revision"]);
  const correct = { resultId: receipt.resultId, revision: receipt.revision };
  await tx.deckCard.updateMany({ where: { deckId }, data: { quantity: 3 } });
  const history = await getDeckPerformance(tx, owner, { deckId, historyOffset: 0 });
  assert.equal(history.history!.rows[0].versionId, versionId);
  assert.equal(history.history!.rows[0].notes, casual.notes);
  assert.equal((await getMatchupStatistics(tx, owner, { deckId })).groups.rows[0].wins, 1);
  const correction = { ...casual, correct, game: { ...game, outcome: "DRAW" } };
  await assert.rejects(review(correction, other), /own/);
  const pending = await preview(correction);
  assert.equal((await save(correction)).revision, 2);
  await assert.rejects(confirm(pending.confirmationToken), /Refresh/);
  await save({ ...casual, versionId: later, game: { type: "TOURNAMENT", outcome: "INCOMPLETE" } });
  const stats = await getDeckPerformance(tx, owner, { deckId, versionId, compareVersionId: later });
  assert.equal(stats.overall.games, 2);
  assert.equal(stats.comparison!.before.draws, 1);
  assert.equal(stats.comparison!.after.winRate, null);
  assert(!JSON.stringify(stats).includes(casual.notes));

  const simulation = await preview({
    kind: "save_simulation", baseline: { deckId, versionId },
    variant: { edits: [{ type: "set", rowId: "land", quantity: 8 }] },
    scenario: { seed: "history", trials: 100, turns: 3, milestone: { kind: "mana", cost: "{U}" } },
  });
  const { runId } = z.object({ runId: z.string() }).parse((await confirm(simulation.confirmationToken)).result);
  const compared = await getDeckPerformance(tx, owner, { deckId, versionId, simulationIds: [runId] });
  assert.equal(compared.overall.games, 1);
  assert.equal(compared.simulations!.runs[0].lists.length, 1);
  assert.equal(compared.simulations!.runs[0].lists[0].completed, 100);
  assert.equal(compared.simulations!.runs[0].lists[0].byTurn.length, 3);
  await assert.rejects(getDeckPerformance(tx, owner, { deckId, versionId: later, simulationIds: [runId] }), /selected/);

  const league = await tx.commanderLeague.create({ data: {
    name: owner, slug: owner, year: 2025, createdByUserId: other,
    members: { create: [owner, other, guest].map(userId => ({ userId })) },
    rounds: { create: { monthNumber: 4, name: "April", startDate: new Date("2025-04-01"), endDate: new Date("2025-04-30") } },
  }, include: { members: true, rounds: true } });
  const memberId = league.members.find(member => member.userId === owner)!.id;
  const official = await tx.commanderLeagueGame.create({ data: {
    leagueId: league.id, roundId: league.rounds[0].id, status: "DRAFT", playedAt: new Date("2025-04-19"),
    createdByUserId: other, notes: "Official note",
    participants: { create: league.members.map(m => ({
      memberId: m.id, absent: m.userId === guest, result: m.userId === other ? "WIN" : "LOSS",
      pointsAwarded: m.userId === other ? 3 : 0,
      deckSubmission: { create: { deckName: "Submitted", cards: { create: row } } },
    })) },
  } });
  const link = { ...casual, opponents: [], game: { type: "LEAGUE", gameId: official.id } };
  await assert.rejects(review(link), /completed league/);
  await tx.commanderLeagueGame.update({ where: { id: official.id }, data: { status: "COMPLETED" } });
  const seat = { gameId_memberId: { gameId: official.id, memberId } };
  await tx.commanderLeagueGameParticipant.update({ where: seat, data: { absent: true } });
  await assert.rejects(review(link), /completed league/);
  await tx.commanderLeagueGameParticipant.update({ where: seat, data: { absent: false } });
  await assert.rejects(review({ ...link, versionId: later }), /matches/);
  const before = await tx.commanderLeagueGame.findUniqueOrThrow({ where: { id: official.id },
    include: { participants: { orderBy: { id: "asc" } } } });
  const proposal = await review(link);
  assert.equal(proposal.after.outcome, "LOSS");
  assert.equal(proposal.after.playerCount, 2);
  assert(!JSON.stringify(proposal).includes("Official note"));
  const linked = await save(link);
  await assert.rejects(review(link), /already linked/);
  await assert.rejects(applyGameResult(tx, owner, gameResultChange.parse(link), proposal), /Refresh/);
  const stored = await tx.$queryRaw<object[]>`SELECT "playedOn", outcome, "playerCount" FROM "DeckGameResult"
    WHERE "ownerUserId" = ${owner} AND "leagueGameId" = ${official.id}`;
  assert.deepEqual(stored, [{ playedOn: null, outcome: null, playerCount: null }]);
  assert.deepEqual(await tx.commanderLeagueGame.findUniqueOrThrow({ where: { id: official.id },
    include: { participants: { orderBy: { id: "asc" } } } }), before);
  const leagueOnly = () => getDeckPerformance(tx, owner, { deckId, gameType: "LEAGUE", historyOffset: 0 });
  assert.equal((await leagueOnly()).overall.losses, 1);
  const changeLinked = { ...link, turns: 6, correct: { resultId: linked.resultId, revision: linked.revision } };
  const pendingLink = await preview(changeLinked);
  await tx.commanderLeagueGameParticipant.update({ where: seat, data: { result: "DRAW" } });
  await assert.rejects(confirm(pendingLink.confirmationToken), /changed/);
  assert.equal((await leagueOnly()).overall.draws, 1);
  const staleLink = await preview(changeLinked);
  await tx.commanderLeagueMember.update({ where: { id: memberId }, data: { active: false } });
  const revoked = await leagueOnly();
  assert.equal(revoked.overall.games, 0);
  assert.equal(revoked.coverage.unavailableLeagueLinks, 1);
  assert(!JSON.stringify(revoked).includes(official.id));
  await assert.rejects(confirm(staleLink.confirmationToken), /Refresh/);
  await assert.rejects(review(link, owner, true), /completed league/);
  const transfer = await preview(casual);
  await tx.deck.update({ where: { id: deckId }, data: { ownerUserId: other } });
  assert.equal((await getDeckPerformance(tx, other, { deckId })).overall.games, 0);
  await assert.rejects(getDeckPerformance(tx, other, { deckId, simulationIds: [runId] }), /own/);
  await assert.rejects(confirm(transfer.confirmationToken), /own/);
}

async function main() {
  const url = new URL(process.env.DATABASE_URL!);
  assert(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && !url.searchParams.has("host")
    && url.pathname === "/acquisition_results", "Use a migrated, disposable local acquisition_results database.");
  await db.$transaction(async tx => {
    await verify(tx);
    throw rollback;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 30000 })
    .catch(error => { if (error !== rollback) throw error; });
  console.log("PASS signed private game records, replay, corrections, version isolation, league permissions and simulation separation. Fixtures rolled back.");
}

main().catch(error => {
  console.error("Game result verification failed.", error.name, error.code ?? "", error.stack?.split("\n").find((line: string) => line.includes("verify-connector-results.ts")));
  process.exitCode = 1;
}).finally(() => db.$disconnect());
