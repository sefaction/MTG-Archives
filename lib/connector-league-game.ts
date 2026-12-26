import type { Prisma, ScanConnectorGrant } from "@prisma/client";
import { z } from "zod";
import { MemberInputError } from "./connector-input-error";
import { buildLeagueStandings } from "./commander-league";
import { LeagueGameError, prepareLeagueGame, recordLeagueGame } from "./league-game";
import { credentialDigest } from "./scan-connector-policy";

type Tx = Prisma.TransactionClient;
const id = z.string().min(1).max(200);
export const leagueGameChange = z.object({
  kind: z.literal("record_league_game"),
  leagueId: id,
  roundId: id,
  playedAt: z.union([z.string().date(), z.string().datetime({ offset: true })]),
  notes: z.string().trim().max(2000).optional(),
  participants: z.array(z.object({
    memberId: id, deckId: id, result: z.enum(["WIN", "LOSS", "DRAW"]),
    finishPosition: z.number().int().min(1).max(8).nullable(),
  }).strict()).min(2).max(8),
}).strict();
type Change = z.infer<typeof leagueGameChange>;

async function requireScorekeeper(tx: Tx, actorId: string, leagueId: string) {
  const membership = await tx.commanderLeagueMember.findUnique({
    where: { leagueId_userId: { leagueId, userId: actorId } },
    select: { active: true, role: true },
  });
  if (!membership?.active || membership.role !== "ADMIN")
    throw new MemberInputError("An active administrator of this league must record the result.");
}

// Called before both previews and receipt lookup. A refreshed access token can
// be narrower than its grant, and the account can disable scoring at any time.
export async function authorizeLeagueGame(tx: Tx, actorId: string,
  grant: Pick<ScanConnectorGrant, "scopes" | "leagueScoring">, leagueId: string) {
  if (!grant.leagueScoring || !grant.scopes.includes("archive:write"))
    throw new MemberInputError("Enable league scoring for this writable connection in Settings > Connections.");
  await requireScorekeeper(tx, actorId, leagueId);
}

function requireOpenRound(status: string, start: Date, end: Date) {
  const now = Date.now();
  if (status !== "ACTIVE" || now < start.getTime() || now > end.getTime())
    throw new MemberInputError("Select an open monthly round of an active league. Use the site for historical entries.");
}

export async function leagueGameOptions(tx: Tx, actorId: string, leagueId: string, roundId: string) {
  await requireScorekeeper(tx, actorId, leagueId);
  const round = await tx.commanderLeagueRound.findFirst({
    where: { id: roundId, leagueId },
    select: { name: true, startDate: true, endDate: true, league: { select: {
      name: true, status: true, seasonLocationTypeId: true, winPoints: true, drawPoints: true, lossPoints: true,
      members: { where: { active: true }, orderBy: { id: "asc" }, select: {
        id: true, userId: true, user: { select: { displayName: true } },
        decks: { where: { leagueId, OR: [{ roundId }, { roundId: null }] }, orderBy: { id: "asc" }, select: { id: true, roundId: true, archiveDeck: { select: { name: true, ownerUserId: true } } } },
      } },
    } } },
  });
  if (!round) throw new MemberInputError("Select a league round.");
  const { league } = round;
  if (league.seasonLocationTypeId) throw new MemberInputError("Use the season workspace to record and finalize assigned pods.");
  requireOpenRound(league.status, round.startDate, round.endDate);
  return {
    leagueId, league: league.name, roundId, round: round.name, startDate: round.startDate, endDate: round.endDate,
    scoring: { win: league.winPoints, draw: league.drawPoints, loss: league.lossPoints },
    participants: league.members.map(member => {
      const own = member.decks.filter(d => d.archiveDeck.ownerUserId === member.userId);
      const played = own.filter(d => d.roundId === roundId);
      const eligible = played.length ? played : own;
      const deck = eligible.length === 1 ? eligible[0] : null;
      return { memberId: member.id, displayName: member.user.displayName,
        deckId: deck?.id ?? null, deckName: deck?.archiveDeck.name ?? null,
        decks: eligible.map(d => ({ deckId: d.id, deckName: d.archiveDeck.name })) };
    }),
    rules: "Choose two to eight distinct players and one eligible deck each. Ask which deck was played when a player has several. Recording gives a draft deck this month. One winner takes first and all places are unique, or everyone draws with null finish positions.",
  };
}

function input(change: Change) {
  const playedAt = new Date(change.playedAt);
  if (playedAt.getTime() > Date.now()) throw new MemberInputError("Choose the date of a completed game.");
  return { leagueId: change.leagueId, roundId: change.roundId, playedAt,
    notes: change.notes || null, participants: change.participants };
}

export async function describeLeagueGame(tx: Tx, actorId: string, change: Change, confirming = false) {
  const game = input(change);
  try {
    const { league, round, prepared } = await prepareLeagueGame(tx, actorId, game, confirming);
    requireOpenRound(league.status, round.startDate, round.endDate);
    return {
      action: change.kind, leagueId: league.id, league: league.name,
      roundId: round.id, round: round.name, startDate: round.startDate.toISOString(), endDate: round.endDate.toISOString(),
      completedInRound: round._count.games, playedAt: game.playedAt.toISOString(), notes: game.notes,
      scoring: { win: league.winPoints, draw: league.drawPoints, loss: league.lossPoints },
      participants: prepared.map(({ entry, displayName, deck, pointsAwarded }) => ({
        ...entry, displayName, deckName: deck.archiveDeck.name, pointsAwarded,
        cards: deck.archiveDeck.cards.reduce((sum, card) => sum + card.quantity, 0),
        snapshot: credentialDigest(JSON.stringify([deck.archiveDeck.id, deck.archiveDeck.cards])),
      })),
      confirmation: "Recording permanently freezes these decks for this month and saves this completed game. Correct errors by requesting another preview before confirming.",
    };
  } catch (error) {
    if (error instanceof LeagueGameError) throw new MemberInputError(error.message);
    throw error;
  }
}

export async function applyLeagueGame(tx: Tx, actorId: string, change: Change) {
  // The surrounding member-change transaction has just locked and compared
  // the reviewed summary. The site writer owns the snapshot and point awards.
  const game = await recordLeagueGame(tx, actorId, input(change));
  const games = await tx.commanderLeagueGame.findMany({
    where: { leagueId: game.leagueId, round: { leagueId: game.leagueId }, status: "COMPLETED" },
    select: { participants: { select: {
      memberId: true, result: true, pointsAwarded: true, finishPosition: true, finishGroupSize: true,
      member: { select: { user: { select: { displayName: true } } } },
    } } },
  });
  const standings = buildLeagueStandings(games.flatMap(({ participants }) =>
    participants.map(p => ({ ...p, displayName: p.member.user.displayName, participantCount: participants.length }))));
  return {
    action: change.kind, gameId: game.id, leagueId: game.leagueId, roundId: game.roundId,
    playedAt: game.playedAt.toISOString(), completedGames: games.length, standings,
    history: "/league/" + encodeURIComponent(game.leagueId) + "?view=history&round=" + encodeURIComponent(game.roundId),
    correction: "Completed games are read-only. Give the game ID to the league organizer if a correction is needed. Do not record a second game.",
  };
}
