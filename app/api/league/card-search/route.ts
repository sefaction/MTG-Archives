import { NextRequest } from "next/server";
import { requireLogin } from "@/lib/auth";
import { searchDeckCardPrintings } from "@/lib/deck-search";
import { hasScryfallSearchSyntax } from "@/lib/scryfall";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const user = await requireLogin();
  const leagueId = request.nextUrl.searchParams.get("leagueId") || "";
  const membership = await prisma.commanderLeagueMember.findUnique({
    where: { leagueId_userId: { leagueId, userId: user.id } },
  });
  if (!membership?.active)
    return Response.json(
      { error: "League membership required." },
      { status: 403 },
    );
  const query = request.nextUrl.searchParams.get("q") || "";
  // A season deck shows what its own player holds, not the whole League pool.
  const memberId = request.nextUrl.searchParams.get("memberId");
  const holder = memberId
    ? await prisma.commanderLeagueMember.findFirst({
        where: { id: memberId, leagueId, active: true, league: { seasonLocationTypeId: { not: null } } },
        select: { user: { select: { playerId: true } } },
      })
    : null;
  const result = await searchDeckCardPrintings({
    query,
    leagueId,
    ownerPlayerId: holder?.user.playerId,
    // Every League card is already stored here; only Scryfall search terms need Scryfall.
    localOnly: Boolean(holder) && !hasScryfallSearchSyntax(query),
    includeScryfall: true,
    limit: 75,
  });
  return Response.json(result);
}
