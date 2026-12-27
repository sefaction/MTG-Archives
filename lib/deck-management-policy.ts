import type { CurrentUser } from "@/lib/auth";
import { canManageDeck } from "@/lib/decks";
import { withMainLeague } from "@/lib/deck-versions";
import { prisma } from "@/lib/prisma";

export async function getDeckManagementPolicy(
  deckId: string,
  user: CurrentUser,
  appAdminMode: boolean,
) {
  const league = {
    include: {
      submissions: { select: { id: true } },
      league: { include: { members: { where: { userId: user.id, active: true } } } },
    },
  } as const;
  const found = await prisma.deck.findUnique({
    where: { id: deckId },
    include: {
      ownerUser: { select: { playerId: true } },
      commanderLeagueDeck: league,
      mainDeck: { select: { id: true, name: true, commanderLeagueDeck: league } },
    },
  });
  const deck = found && withMainLeague(found);
  return {
    deck,
    // League decks are hidden until played, so organizers need Admin mode too.
    canManage: Boolean(deck && canManageDeck(user, deck, appAdminMode)),
    locked: Boolean(deck?.commanderLeagueDeck?.submissions.length),
    isVersion: Boolean(deck?.mainDeckId),
    isLeagueDeck: Boolean(deck?.commanderLeagueDeck),
  };
}
