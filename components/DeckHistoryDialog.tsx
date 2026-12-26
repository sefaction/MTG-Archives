"use client";

import { useEffect, useState } from "react";
import { getDeckHistory } from "@/app/decks/actions";
import type { DeckHistoryEntry } from "@/lib/deck-history";
import { ViewerTime } from "./ViewerTime";
import { DeckWorkspaceDialog } from "./DeckWorkspaceDialog";
import { cn, filterButtonClass } from "./filterStyles";

/** Every saved change, newest first. `version` changes when the deck does. */
export function DeckHistoryDialog({ deckId, version, onUndo, onClose }: { deckId: string; version: string; onUndo: () => void; onClose: () => void }) {
  const [history, setHistory] = useState<{ entries: DeckHistoryEntry[]; error?: string }>();
  useEffect(() => {
    let open = true;
    getDeckHistory(deckId).then((result) => { if (open) setHistory(result); }, () => { if (open) setHistory({ entries: [], error: "The history could not be loaded." }); });
    return () => { open = false; };
  }, [deckId, version]);
  const next = history?.entries.find((entry) => !entry.undo && !entry.undone);
  return (
    <DeckWorkspaceDialog workspace title="Deck history" onClose={onClose}>
      {!history ? <p role="status">Loading…</p> : history.error ? <p role="alert">{history.error}</p>
        : !history.entries.length ? <p>No changes yet. Changes made before this feature was added are not listed.</p> : (
        <ol className="space-y-3">
          {history.entries.map((entry) => (
            <li key={entry.batch} className="border-b border-[var(--app-border)] pb-3 text-sm">
              <p className="flex items-center gap-3 text-xs text-[var(--app-muted)]"><ViewerTime value={entry.at} />
                {entry.undo && <span>Undo</span>}{entry.undone && <span>Undone</span>}
                {entry === next && <button type="button" className={cn(filterButtonClass, "ml-auto")} onClick={onUndo}>Undo this</button>}</p>
              <ul className={cn(entry.undone && "line-through opacity-60")}>{entry.lines.map((line, index) => <li key={index}>{line}</li>)}
                {entry.more > 0 && <li>And {entry.more} more</li>}</ul>
            </li>
          ))}
        </ol>
      )}
    </DeckWorkspaceDialog>
  );
}
