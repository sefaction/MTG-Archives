export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DeckEnvironmentNav } from "@/components/league/LeagueNav";
import { DeckPrimer } from "@/components/DeckPrimer";
import { DeckToolsNav } from "@/components/DeckToolsNav";
import { DeckVersionHeading } from "@/components/DeckVersionHeading";
import { getAccessScope, getCurrentUser } from "@/lib/auth";
import { normalizeCardName } from "@/lib/card-face-name";
import { deckFormatLabel } from "@/lib/decks";
import { loadVisibleDeckSnapshot } from "@/lib/deck-snapshot";
import { prisma } from "@/lib/prisma";
import { effectiveVisibilityLabel } from "@/lib/visibility";

export default async function DeckPrimerPage({ params }: { params: Promise<{ deckId: string }> }) {
  const user = await getCurrentUser();
  const scope = user ? await getAccessScope(user) : null;
  const { deckId } = await params;
  const deck = await loadVisibleDeckSnapshot(deckId, user, scope?.mode === "admin");
  if (!deck) notFound();
  // Versions share the primer of their Main deck.
  if (deck.mainDeck) redirect(`/decks/${deck.mainDeck.id}/primer`);
  const { primer, commanderLeagueDeck } = await prisma.deck.findUniqueOrThrow({
    where: { id: deck.id },
    select: { primer: true, commanderLeagueDeck: { select: { _count: { select: { submissions: true } } } } },
  });
  const locked = Boolean(commanderLeagueDeck?._count.submissions);
  const cards: Record<string, string> = {};
  for (const { cardId, cardName, card } of deck.cards) if (cardId) for (const name of [...(card?.cardFaces.map((face) => face.name) ?? []), cardName, card?.name ?? cardName])
    if (name) cards[normalizeCardName(name)] ??= cardId;

  return (
    <main className="task-workspace deck-builder-page min-w-0 space-y-3 p-3 md:p-6">
      <DeckEnvironmentNav league={deck.memberLeague} />
      <section className="app-panel p-3">
        <Link href={`/decks/${deck.id}`} className="text-sm text-cyan-300">&larr; Back to deck</Link>
        <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-[var(--app-muted)]">Primer</p>
        {/* A version has no primer of its own, so choosing one opens its list. */}
        <DeckVersionHeading deck={deck} canManage={deck.canManage} league={deck.isLeagueDeck} tool="builder" />
        <p className="mt-1 text-sm text-stone-400">{deckFormatLabel(deck.format)} · {deck.ownerDisplayName} · {effectiveVisibilityLabel(deck.effectiveVisibility)}</p>
      </section>
      <DeckToolsNav deckId={deck.id} active="primer" canHunt={deck.canHunt} showPrimer={deck.showPrimer} />
      <DeckPrimer deckId={deck.id} primer={primer ?? ""} cards={cards} canEdit={deck.canManage && !locked} />
    </main>
  );
}
