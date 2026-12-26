import { NextRequest } from "next/server";
import { getAccessScope, getCurrentUser } from "@/lib/auth";
import { getDeckManagementPolicy } from "@/lib/deck-management-policy";
import { searchDeckQuickAdd } from "@/lib/deck-quick-add";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

/** Cards the deck's editor can add by name. Reads the owner's stock, so only an editor may ask. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ deckId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Sign in to search cards." }, { status: 401, headers });
  const { deckId } = await params;
  const scope = await getAccessScope(user);
  const policy = await getDeckManagementPolicy(deckId, user, scope?.mode === "admin");
  if (!policy.deck || !policy.canManage) return Response.json({ error: "Not authorized." }, { status: 403, headers });
  if (policy.locked) return Response.json({ error: "This League deck is locked." }, { status: 409, headers });
  const deck = await prisma.deck.findUniqueOrThrow({
    where: { id: deckId },
    select: {
      ownerUser: { select: { playerId: true } },
      commanderLeagueDeck: { select: { leagueId: true, league: { select: { seasonLocationTypeId: true } } } },
    },
  });
  const league = deck.commanderLeagueDeck;
  const options = await searchDeckQuickAdd(prisma, {
    deckId,
    query: (request.nextUrl.searchParams.get("q") ?? "").slice(0, 200),
    ownerPlayerId: deck.ownerUser.playerId,
    league: league && { id: league.leagueId, season: Boolean(league.league.seasonLocationTypeId) },
  });
  return Response.json({ options }, { headers });
}
