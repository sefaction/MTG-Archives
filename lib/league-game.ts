import { CommanderLeagueResult, Prisma } from "@prisma/client";
import { pointsForResult } from "./commander-league";
import { lockDeckOwners, lockDeckRows } from "./deck-write-fence";

type Tx = Prisma.TransactionClient;
export type LeagueGameEntry = {
  memberId: string;
  deckId: string;
  result: CommanderLeagueResult;
  finishPosition: number | null;
};
export type LeagueGameInput = {
  leagueId: string;
  roundId: string;
  playedAt: Date;
  notes: string | null;
  participants: LeagueGameEntry[];
};
export class LeagueGameError extends Error {}

export function validateLeagueResult(entries: LeagueGameEntry[]) {
  const participantCount = entries.length;
  if (participantCount < 2 || participantCount > 8)
    throw new LeagueGameError("A Commander game needs between 2 and 8 players.");
  if (entries.some(entry => !Object.values(CommanderLeagueResult).includes(entry.result)))
    throw new LeagueGameError("Select a valid result for every player.");
  if (new Set(entries.map(entry => entry.memberId)).size !== participantCount)
    throw new LeagueGameError("Each game participant must be unique.");
  if (entries.every(entry => entry.result === "DRAW")) {
    if (entries.some(entry => entry.finishPosition !== null))
      throw new LeagueGameError("Drawn games should not include an elimination order.");
    return;
  }
  const winners = entries.filter(entry => entry.result === "WIN");
  const positions = entries.map(entry => entry.finishPosition);
  if (winners.length !== 1 || winners[0].finishPosition !== 1 ||
      entries.some(entry => entry.result === "DRAW") ||
      positions.some(position => !Number.isInteger(position) || !position || position < 1 || position > participantCount) ||
      new Set(positions).size !== participantCount)
    throw new LeagueGameError("Completed games need one winner in first place and a unique elimination finish for every player.");
}

// Classic monthly games use the same authorization, scoring, deck selection
// and immutable snapshot for the site form and for a confirmed connector write.
export async function prepareLeagueGame(tx: Tx, actorId: string, input: LeagueGameInput, lock: boolean) {
  const { leagueId, roundId, playedAt, participants } = input;
  if (!Number.isFinite(playedAt.getTime())) throw new LeagueGameError("Enter a valid game date.");
  validateLeagueResult(participants);
  if (lock) {
    await tx.$queryRaw`SELECT id FROM "CommanderLeague" WHERE id=${leagueId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "CommanderLeagueRound" WHERE id=${roundId} AND "leagueId"=${leagueId} FOR SHARE`;
    await tx.$queryRaw`SELECT id FROM "CommanderLeagueMember" WHERE "leagueId"=${leagueId}
      AND ("userId"=${actorId} OR id IN (${Prisma.join(participants.map(p => p.memberId))})) ORDER BY id FOR SHARE`;
  }
  const league = await tx.commanderLeague.findFirst({
    where: { id: leagueId, members: { some: { userId: actorId, active: true, role: "ADMIN" } } },
    select: {
      id: true, name: true, status: true, seasonLocationTypeId: true, winPoints: true, drawPoints: true, lossPoints: true,
      rounds: { where: { id: roundId }, select: { id: true, name: true, startDate: true, endDate: true,
        _count: { select: { games: { where: { leagueId, status: "COMPLETED" } } } } } },
      members: { where: { active: true, id: { in: participants.map(p => p.memberId) } },
        select: { id: true, userId: true, user: { select: { displayName: true } } } },
    },
  });
  if (!league) throw new LeagueGameError("League administrator access is required.");
  if (league.seasonLocationTypeId) throw new LeagueGameError("Use the season workspace for this League.");
  const round = league.rounds[0];
  if (!round) throw new LeagueGameError("Select a league round.");
  if (playedAt < round.startDate || playedAt > round.endDate)
    throw new LeagueGameError("The game date must fall within the selected monthly round.");
  if (league.members.length !== participants.length)
    throw new LeagueGameError("Every participant must be an active league player.");

  const where = { leagueId, id: { in: participants.map(p => p.deckId) }, memberId: { in: league.members.map(m => m.id) } };
  if (lock) {
    const selected = await tx.commanderLeagueDeck.findMany({ where, select: { archiveDeckId: true } });
    await lockDeckOwners(tx, league.members.map(member => member.userId));
    await lockDeckRows(tx, selected.map(deck => deck.archiveDeckId));
  }
  const decks = await tx.commanderLeagueDeck.findMany({
    where, select: { id: true, memberId: true, roundId: true,
      archiveDeck: { select: { id: true, name: true, ownerUserId: true, cards: {
        orderBy: { id: "asc" }, select: { cardId: true, scryfallId: true, oracleId: true, cardName: true,
          section: true, quantity: true, isCommander: true },
      } } },
    },
  });
  const played = await tx.commanderLeagueDeck.findMany({
    where: { leagueId, roundId, memberId: { in: league.members.map(m => m.id) } },
    select: { id: true, memberId: true, archiveDeck: { select: { name: true } } },
  });
  const prepared = participants.map(entry => {
    const member = league.members.find(row => row.id === entry.memberId)!;
    const deck = decks.find(candidate => candidate.memberId === member.id && candidate.id === entry.deckId);
    if (!deck || deck.archiveDeck.ownerUserId !== member.userId)
      throw new LeagueGameError(`Select a deck owned by ${member.user.displayName}.`);
    if (deck.roundId && deck.roundId !== roundId)
      throw new LeagueGameError(`${deck.archiveDeck.name} was already played in another month. Select another deck for ${member.user.displayName}.`);
    // One deck per player each month; a draft takes the month when it is first played.
    const other = played.find(row => row.memberId === member.id && row.id !== deck.id);
    if (other)
      throw new LeagueGameError(`${member.user.displayName} already played ${other.archiveDeck.name} in ${round.name}. Select that deck.`);
    return { entry, deck, displayName: member.user.displayName, pointsAwarded: pointsForResult(entry.result, league) };
  });
  return { league, round, prepared };
}

export async function recordLeagueGame(tx: Tx, actorId: string, input: LeagueGameInput) {
  const { prepared } = await prepareLeagueGame(tx, actorId, input, true);
  await tx.commanderLeagueDeck.updateMany({
    where: { id: { in: prepared.map(({ deck }) => deck.id) }, roundId: null }, data: { roundId: input.roundId },
  });
  const game = await tx.commanderLeagueGame.create({
    data: {
      leagueId: input.leagueId, roundId: input.roundId, playedAt: input.playedAt, notes: input.notes,
      createdByUserId: actorId, status: "COMPLETED",
      participants: { create: prepared.map(({ entry, deck, pointsAwarded }) => ({
        memberId: entry.memberId, result: entry.result, finishPosition: entry.finishPosition, pointsAwarded,
        deckSubmission: { create: { sourceLeagueDeckId: deck.id, deckName: deck.archiveDeck.name,
          cards: { create: deck.archiveDeck.cards } } },
      })) },
    },
  });
  return game;
}
