import { readDeckVersions } from "@/lib/deck-versions";
import { prisma } from "@/lib/prisma";
import { DeckVersionMenu } from "./DeckVersionMenu";
import type { DeckToolPage } from "./DeckToolsNav";

/** The deck's name with its version menu. Only the people who manage a deck learn that versions exist. */
export async function DeckVersionHeading({ deck, canManage, league, tool }: {
  deck: { id: string; name: string; mainDeck: { id: string; name: string } | null };
  canManage: boolean; league: boolean; tool: DeckToolPage;
}) {
  const title = <h1 className="min-w-0 break-words text-2xl font-bold text-[var(--app-text)]">{deck.mainDeck?.name ?? deck.name}</h1>;
  if (!canManage) return title;
  const versions = await readDeckVersions(prisma, deck.mainDeck?.id ?? deck.id);
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      {title}
      <DeckVersionMenu key={deck.id} deckId={deck.id} versions={versions} tool={tool} league={league} />
      <p className="text-xs text-[var(--app-muted)]">{deck.mainDeck ? (league ? "A version. Only Main is submitted" : "A version. It never moves real cards")
        : league ? "This is the list you submit" : "This list holds your real cards"}</p>
    </div>
  );
}
