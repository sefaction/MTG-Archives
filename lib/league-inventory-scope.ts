import { prisma } from "./prisma";
import type { Prisma } from "@prisma/client";

export function leagueStockLocation(leagueId: string, type?: string) {
  return {
    active: true,
    ...(type ? { type } : {}),
    commanderLeagueLinks: { some: { leagueId } },
  };
}

export async function leagueInventoryScope(leagueId: string, userId: string) {
  const league = await prisma.commanderLeague.findFirst({
    where: {
      id: leagueId,
      seasonLocationTypeId: { not: null },
      members: { some: { userId, active: true } },
    },
    select: {
      id: true,
      name: true,
      createdByUserId: true,
      year: true,
      seasonLocationType: { select: { name: true } },
      members: {
        where: { active: true },
        select: {
          id: true,
          userId: true,
          user: { select: { playerId: true, displayName: true } },
        },
        orderBy: { user: { displayName: "asc" } },
      },
    },
  });
  if (!league?.seasonLocationType) return null;
  const playerIds = league.members.flatMap((m) =>
    m.user.playerId ? [m.user.playerId] : [],
  );
  const location = leagueStockLocation(leagueId, league.seasonLocationType.name);
  const where: Prisma.InventoryItemWhereInput = {
    quantity: { gt: 0 },
    currentOwnerId: { in: playerIds },
    location,
  };
  return { ...league, location, where };
}
export type LeagueInventoryScope = NonNullable<
  Awaited<ReturnType<typeof leagueInventoryScope>>
>;
