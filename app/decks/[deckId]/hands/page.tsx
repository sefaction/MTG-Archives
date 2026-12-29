export const dynamic = "force-dynamic";

import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeckToolsNav } from "@/components/DeckToolsNav";
import { DeckVersionHeading } from "@/components/DeckVersionHeading";
import { DeckEnvironmentNav } from "@/components/league/LeagueNav";
import { SampleHands } from "@/components/SampleHands";
import { getAccessScope, getCurrentUser } from "@/lib/auth";
import { deckFormatLabel } from "@/lib/decks";
import { loadVisibleDeckSnapshot } from "@/lib/deck-snapshot";
import { effectiveVisibilityLabel } from "@/lib/visibility";

export default async function DeckSampleHandsPage({
  params,
}: {
  params: Promise<{ deckId: string }>;
}) {
  const user = await getCurrentUser();
  const scope = user ? await getAccessScope(user) : null;
  const { deckId } = await params;
  const deck = await loadVisibleDeckSnapshot(
    deckId,
    user,
    scope?.mode === "admin",
  );
  if (!deck) notFound();

  return (
    <main className="task-workspace deck-builder-page min-w-0 space-y-3 p-3 md:p-6">
      <DeckEnvironmentNav league={deck.memberLeague} />
      <section className="app-panel p-3">
        <Link
          href={`/decks/${deck.id}`}
          className="text-sm text-[var(--app-link)]"
        >
          &larr; Back to deck
        </Link>
        <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-[var(--app-muted)]">
          Sample hands
        </p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-2">
          <div>
            <DeckVersionHeading deck={deck} canManage={deck.canManage} league={deck.isLeagueDeck} tool="hands" />
            <p className="mt-1 text-sm text-[var(--app-muted)]">
              {deckFormatLabel(deck.format)} · {deck.ownerDisplayName} ·{" "}
              {effectiveVisibilityLabel(deck.effectiveVisibility)}
            </p>
          </div>
          <p className="max-w-xl text-xs text-[var(--app-muted)]">
            Shuffle the mainboard, test opening hands, and walk through London
            mulligans without changing the saved deck. Sideboard and maybeboard
            cards are excluded.
          </p>
        </div>
      </section>

      <DeckToolsNav deckId={deck.id} active="hands" canHunt={deck.canHunt} showPrimer={deck.showPrimer} />
      {deck.cards.some(card => card.section === "MAINBOARD" && card.quantity > 0) ? (
        <SampleHands cards={deck.cards} initialSeed={randomUUID()} />
      ) : (
        <section className="app-panel space-y-2 p-4">
          <h2 className="font-semibold">No cards to draw</h2>
          <p>Add cards to the mainboard to try an opening hand.</p>
          <Link className="underline" href={`/decks/${deck.id}`}>Open deck</Link>
        </section>
      )}
    </main>
  );
}
