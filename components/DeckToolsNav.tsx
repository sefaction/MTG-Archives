import Link from "next/link";
import { cn } from "./filterStyles";
import { DeckToolLink } from "./DeckToolLink";

export type DeckToolPage = "builder" | "analysis" | "hands" | "playtest" | "primer";

const tools: Array<{
  id: DeckToolPage;
  label: string;
  path: string;
  available: boolean;
}> = [
  { id: "builder", label: "Builder", path: "", available: true },
  { id: "analysis", label: "Analysis", path: "/analysis", available: true },
  { id: "hands", label: "Sample Hands", path: "/hands", available: true },
  { id: "playtest", label: "Playtest", path: "/playtest", available: true },
  { id: "primer", label: "Primer", path: "/primer", available: true },
];

export function deckToolHref(deckId: string, view: unknown) {
  const path = tools.find((tool) => tool.id === view)?.path ?? "";
  return `/decks/${encodeURIComponent(deckId)}${path}`;
}

export function DeckToolsNav({
  deckId,
  active,
  canHunt,
  showPrimer,
}: {
  deckId: string;
  active: DeckToolPage;
  canHunt: boolean;
  /** False when there is nothing to read and this person cannot write one. */
  showPrimer: boolean;
}) {
  return (
    <nav
      aria-label="Deck tools"
      className={active === "builder"
        ? "flex min-w-0 flex-wrap items-center gap-1.5"
        : "app-panel flex items-center gap-2 p-2 max-sm:overflow-x-auto max-sm:whitespace-nowrap max-sm:[&>*]:shrink-0 sm:flex-wrap"}
    >
      {tools.filter((tool) => tool.id !== "primer" || showPrimer).map((tool) =>
        tool.available ? (
          <DeckToolLink
            key={tool.id}
            href={deckToolHref(deckId, tool.id)}
            aria-current={active === tool.id ? "page" : undefined}
            className={cn(
              "deck-workspace-button",
              active === tool.id ? "deck-workspace-primary" : "",
            )}
          >
            {tool.label}
          </DeckToolLink>
        ) : (
          <span
            key={tool.id}
            aria-disabled="true"
            title="Planned in the Deck Building Tools roadmap"
            className="cursor-not-allowed rounded-md border border-[#252c28] bg-[#0b0f0d] px-3 py-2 text-sm text-stone-600"
          >
            {tool.label}
            <span className="ml-1 text-[10px] uppercase tracking-wide">
              soon
            </span>
          </span>
        ),
      )}
      {canHunt && (
        <Link
          href={`/card-hunt?${new URLSearchParams({ deckId, from: active })}`}
          className="deck-workspace-button"
        >
          Card Hunt
        </Link>
      )}
    </nav>
  );
}
