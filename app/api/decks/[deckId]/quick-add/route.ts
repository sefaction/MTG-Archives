import { NextRequest } from "next/server";
import { getAccessScope, getCurrentUser } from "@/lib/auth";
import { getDeckManagementPolicy } from "@/lib/deck-management-policy";
import { deckCardLimits } from "@/lib/deck-card-limits";
import { withMainLeague } from "@/lib/deck-versions";
import { searchDeckCards } from "@/lib/deck-quick-add";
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
  const leagueSelect = { select: { leagueId: true, league: { select: { seasonLocationTypeId: true } } } } as const;
  const deck = withMainLeague(await prisma.deck.findUniqueOrThrow({
    where: { id: deckId },
    select: {
      format: true,
      cards: { where: { section: "COMMANDER" }, select: { card: { select: { colorIdentity: true } } } },
      ownerUser: { select: { playerId: true } },
      commanderLeagueDeck: leagueSelect,
      mainDeck: { select: { commanderLeagueDeck: leagueSelect } },
    },
  }));
  const league = deck.commanderLeagueDeck;
  const search = request.nextUrl.searchParams;
  const limits = deckCardLimits({ format: deck.format, league: Boolean(league) }, deck.cards);
  const result = await searchDeckCards(prisma, {
    deckId,
    query: (search.get("q") ?? "").slice(0, 200),
    ownerPlayerId: deck.ownerUser.playerId,
    league: league && { id: league.leagueId, season: Boolean(league.league.seasonLocationTypeId) },
    // The commander sets the colors, so choosing one is not held to them.
    limits: search.get("fits") === "1" ? { ...limits, colors: search.get("section") === "COMMANDER" ? null : limits.colors } : null,
  });
  return Response.json(result, { headers });
}
