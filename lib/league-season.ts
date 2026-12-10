import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { buildLeagueStandings } from "./commander-league";
import { compareSeasonRank } from "./league-season-rules";

export type SeasonTx = Prisma.TransactionClient;
export function field(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}
export function whole(form: FormData, key: string, min: number, max: number) {
  const raw = field(form, key);
  const value = Number(raw);
  if (!raw || !Number.isInteger(value) || value < min || value > max)
    throw new Error(
      `Enter a whole number between ${min} and ${max} for ${key}.`,
    );
  return value;
}
export async function withSeason<T>(
  leagueId: string,
  userId: string,
  action: (ctx: SeasonContext) => Promise<T>,
) {
  return prisma.$transaction(
    async (tx) => {
      // Serialize month allowances, handoff state, opening submissions and pod finalization.
      await tx.$queryRaw`SELECT id FROM "CommanderLeague" WHERE id = ${leagueId} FOR UPDATE`;
      const league = await tx.commanderLeague.findFirst({
        where: { id: leagueId, members: { some: { userId, active: true } } },
        include: {
          seasonLocationType: true,
          members: {
            where: { active: true },
            select: {
              id: true,
              role: true,
              userId: true,
              user: { select: { playerId: true, displayName: true } },
            },
          },
        },
      });
      if (!league?.seasonLocationType)
        throw new Error("An active season membership is required.");
      const member = league.members.find(
        (candidate) => candidate.userId === userId,
      )!;
      const organizer = league.createdByUserId === userId;
      return action({
        tx,
        league,
        member,
        organizer,
        type: league.seasonLocationType.name,
        userId,
        requireAdmin() {
          if (member.role !== "ADMIN")
            throw new Error("League administrator access is required.");
        },
        requireOrganizer() {
          if (!organizer)
            throw new Error("Only the season organizer can make this change.");
        },
      });
    },
    { timeout: 30000 },
  );
}
type Member = {
  id: string;
  role: string;
  userId: string;
  user: { playerId: string | null; displayName: string };
};
export type SeasonContext = {
  tx: SeasonTx;
  league: {
    id: string;
    members: Member[];
    winPoints: number;
    drawPoints: number;
    lossPoints: number;
  };
  member: Member;
  organizer: boolean;
  type: string;
  userId: string;
  requireAdmin(): void;
  requireOrganizer(): void;
};
export async function seasonRanks(
  tx: SeasonTx,
  leagueId: string,
  throughMonth: number,
) {
  const [members, games] = await Promise.all([
    tx.commanderLeagueMember.findMany({
      where: { leagueId, active: true },
      include: { user: { select: { displayName: true } } },
    }),
    tx.commanderLeagueGame.findMany({
      where: {
        leagueId,
        status: "COMPLETED",
        round: { monthNumber: { lte: throughMonth } },
      },
      include: {
        participants: {
          include: {
            member: { include: { user: { select: { displayName: true } } } },
          },
        },
      },
    }),
  ]);
  const standings = buildLeagueStandings(
    games.flatMap((game) =>
      game.participants.map((p) => ({
        ...p,
        displayName: p.member.user.displayName,
        participantCount: game.participants.length,
      })),
    ),
  );
  return members
    .map(
      (m) =>
        standings.find((row) => row.memberId === m.id) ?? {
          memberId: m.id,
          displayName: m.user.displayName,
          games: 0,
          wins: 0,
          draws: 0,
          losses: 0,
          points: 0,
          finishScore: 0,
          averageFinish: null,
        },
    )
    .sort(
      (a, b) =>
        compareSeasonRank(a, b) || a.displayName.localeCompare(b.displayName),
    );
}
