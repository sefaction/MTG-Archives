import type { PrismaClient } from "@prisma/client";
import { currentGameMonth, lockedForPlayers, openingForBatch } from "./league-opening-record";

/** Where the Scan page should say League cards are going. */
export type LeagueScanContext = {
  leagueId: string;
  leagueName: string;
  memberId: string;
  /** League storage this account can scan into. */
  locationIds: string[];
  /** The storage the player gets by default when launched from the League. */
  defaultLocationId: string;
  month: number;
  /** Months whose game is still open for this player. */
  openMonths: number[];
  /** False when cards were already added or the viewer cannot change it. */
  canChange: boolean;
  batchLocationId: string | null;
};

export async function leagueScanContext(
  db: PrismaClient,
  input: { ownerPlayerId: string; userId: string; adminMode: boolean; batchId?: string; packsMonth?: number },
): Promise<LeagueScanContext | null> {
  const batch = input.batchId
    ? await db.acquisitionSession.findUnique({
        where: { id: input.batchId },
        select: {
          locationId: true,
          run: { select: { candidates: { where: { receipt: { isNot: null } }, take: 1, select: { id: true } } } },
        },
      })
    : null;
  if (input.batchId && !batch?.locationId) return null;
  const links = await db.commanderLeagueLocation.findMany({
    where: {
      ...(batch?.locationId ? { locationId: batch.locationId } : {}),
      location: { ownerPlayerId: input.ownerPlayerId, active: true, kind: "NORMAL" },
      league: {
        seasonLocationTypeId: { not: null },
        members: { some: { userId: input.userId, active: true } },
      },
    },
    orderBy: [{ league: { year: "desc" } }, { location: { name: "asc" } }],
    select: {
      locationId: true,
      location: { select: { type: true, name: true } },
      league: {
        select: {
          id: true, name: true, createdByUserId: true,
          seasonLocationType: { select: { name: true } },
          members: { where: { active: true, user: { playerId: input.ownerPlayerId } }, select: { id: true, userId: true } },
        },
      },
    },
  });
  const usable = links.filter((link) =>
    link.league.members.length && link.location.type === link.league.seasonLocationType?.name);
  const league = usable[0]?.league;
  if (!league) return null;
  const inLeague = usable.filter((link) => link.league.id === league.id);
  const member = league.members[0];
  const organizer = league.createdByUserId === input.userId;
  const [linked, current, closed] = await Promise.all([
    input.batchId ? openingForBatch(db, member.id, input.batchId) : null,
    currentGameMonth(db, league.id),
    lockedForPlayers(db, league.id, member.id),
  ]);
  const openMonths = Array.from({ length: 12 }, (_, i) => i + 1)
    .filter((month) => organizer || !closed.includes(month));
  const wanted = linked?.gameMonth ?? input.packsMonth ?? current;
  return {
    leagueId: league.id,
    leagueName: league.name,
    memberId: member.id,
    locationIds: inLeague.map((link) => link.locationId),
    defaultLocationId: (inLeague.find((link) => link.location.name === link.location.type) ?? inLeague[0]).locationId,
    month: wanted >= 1 && wanted <= 12 ? wanted : current,
    openMonths,
    canChange: !batch?.run?.candidates.length && (member.userId === input.userId || (organizer && input.adminMode)),
    batchLocationId: batch?.locationId ?? null,
  };
}
