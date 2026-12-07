export const dynamic = "force-dynamic";

import { requireLogin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Nav } from "@/components/Nav";
import { CardHunt } from "@/components/CardHunt";
import { BulkCleanup } from "@/components/BulkCleanup";
import { deckToolHref } from "@/components/DeckToolsNav";
import { filterButtonClass, filterPrimaryButtonClass } from "@/components/filterStyles";
import Link from "next/link";

export default async function CardHuntPage({searchParams}: {
  searchParams: Promise<{deckId?: string; from?: string; mode?: string}>;
}) {
  const user = await requireLogin();
  const query = await searchParams;
  const decks = await prisma.deck.findMany({where: {ownerUserId: user.id, commanderLeagueDeck: null},
    orderBy: [{name: "asc"}, {id: "asc"}], select: {id: true, name: true}});
  const initialDeckId = decks.find((deck) => deck.id === query.deckId)?.id;
  const activeMode = query.mode === "alternates" ? "alternates" : query.mode === "bulk" && user.bulkCleanupEnabled ? "bulk" : "find";
  return <main className="task-workspace min-w-0 space-y-4 p-4 sm:p-8">
    <Nav deckHunt={Boolean(initialDeckId && user.playerId)} />
    <div className="mb-6">
      {initialDeckId && user.playerId && (
        <Link href={deckToolHref(initialDeckId, query.from)} className="mb-2 inline-block text-sm underline">Back to deck</Link>
      )}
      <h1 className="text-3xl font-bold">Card Hunt</h1>
      <p className="mt-2 text-sm text-[var(--app-muted)]">Find the boxes and sections to pull your cards from.</p>
    </div>
    {user.playerId && <nav aria-label="Card Hunt mode" className="flex flex-wrap gap-2">
      {(user.bulkCleanupEnabled ? ["find", "alternates", "bulk"] : ["find", "alternates"]).map(mode => {
        const params = new URLSearchParams();
        if (initialDeckId) params.set("deckId", initialDeckId);
        if (query.from) params.set("from", query.from);
        if (mode !== "find") params.set("mode", mode);
        const active = mode === activeMode;
        return <Link key={mode} href={params.size ? "/card-hunt?" + params : "/card-hunt"}
          aria-current={active ? "page" : undefined} className={active ? filterPrimaryButtonClass : filterButtonClass}>
          {mode === "alternates" ? "Alternate prints" : mode === "bulk" ? "Bulk cleanup" : "Find cards"}
        </Link>;
      })}
    </nav>}
    {user.playerId && query.mode === "bulk" && user.bulkCleanupEnabled ? <BulkCleanup actorId={user.id} enabled /> : user.playerId ? <><BulkCleanup actorId={user.id} enabled={false} /><CardHunt key={initialDeckId} alternatePrints={activeMode === "alternates"} decks={decks} initialDeckId={initialDeckId} /></> :
      <p className="app-panel p-4">Link your account to an inventory owner in Settings to hunt cards.</p>}
  </main>;
}
