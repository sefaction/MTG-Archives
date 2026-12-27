export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import { DeckEnvironmentNav } from "@/components/league/LeagueNav";
import { DeckImportPanel } from "@/components/DeckImportPanel";
import { getAccessScope, getCurrentUser } from "@/lib/auth";
import { canManageDeck, deckFormatLabel } from "@/lib/decks";
import { deckFullName } from "@/lib/deck-versions";
import { getDeckManagementPolicy } from "@/lib/deck-management-policy";

export default async function DeckImportPage({
  params,
}: {
  params: Promise<{ deckId: string }>;
}) {
  const user = await getCurrentUser();
  const scope = user ? await getAccessScope(user) : null;
  const { deckId } = await params;
  if (!user) notFound();
  const policy = await getDeckManagementPolicy(
    deckId,
    user,
    scope?.mode === "admin",
  );
  const { deck } = policy;
  if (!deck || !policy.canManage || policy.locked) {
    notFound();
  }

  return (
    <main className="task-workspace min-w-0 space-y-6 p-4 sm:p-8">
      <DeckEnvironmentNav league={deck.commanderLeagueDeck?.league.members.length ? deck.commanderLeagueDeck.league : null} />
      <section className="app-panel overflow-hidden">
        <div className="border-b border-[#2a332d] bg-[#121915] px-4 py-3">
          <Link href={`/decks/${deck.id}`} className="text-sm text-cyan-300">
            Back to deck
          </Link>
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-200">
            Deck import
          </p>
          <h1 className="text-3xl font-bold text-stone-50">{deckFullName(deck)}</h1>
          <p className="text-stone-400">{deckFormatLabel(deck.format)}</p>
        </div>
        <div className="p-4">
          <DeckImportPanel
            deckId={deck.id}
            commanderDeck={deck.format === "COMMANDER"}
            inventoryCommitmentEnabled={!policy.isLeagueDeck && !policy.isVersion}
            cardSearchEndpoint={
              deck.commanderLeagueDeck
                ? `/api/league/card-search?leagueId=${deck.commanderLeagueDeck.leagueId}`
                : "/api/decks/card-search"
            }
          />
        </div>
      </section>
    </main>
  );
}
