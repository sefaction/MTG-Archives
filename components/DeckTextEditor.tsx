"use client";

import { useState, useTransition } from "react";
import { saveDeckText } from "@/app/decks/actions";
import { formatDecklistText } from "@/lib/deck-export";
import { deckListRevision } from "@/lib/deck-text";
import { confirmAction } from "./feedback/confirmAction";
import type { DeckEditorRow } from "./DeckListEditor";
import { DeckWorkspaceDialog } from "./DeckWorkspaceDialog";
import { cn, filterButtonClass, filterPrimaryButtonClass, filterTextareaClass } from "./filterStyles";

export function DeckTextEditor({ deckId, rows, onClose, onSaved }: {
  deckId: string; rows: DeckEditorRow[]; onClose: () => void; onSaved: () => void;
}) {
  const [start] = useState(() => ({ text: formatDecklistText(rows), revision: deckListRevision(rows) }));
  const [text, setText] = useState(start.text);
  const [problems, setProblems] = useState<string[]>([]);
  const [saving, startSaving] = useTransition();
  const close = () => { if (text === start.text || confirmAction("Close without saving your changes?")) onClose(); };
  return (
    <DeckWorkspaceDialog workspace title="Edit as text" onClose={close} dismissible={!saving}>
      <p className="mb-2 text-sm text-[var(--app-muted)]">
        One card on each line, such as <code>1 Sol Ring</code> or <code>1 Sol Ring (CMM) 396</code>. Cards go under the heading
        above them: Commander, Mainboard, Sideboard or Maybeboard. A deleted line removes that card.
        Tags follow the card: <code>1 Sol Ring #Ramp #Artifact</code>.
      </p>
      <textarea aria-label="Deck list" value={text} onChange={(event) => setText(event.target.value)} disabled={saving} spellCheck={false}
        rows={20} className={cn(filterTextareaClass, "w-full font-mono text-sm")} />
      {problems.length > 0 && (
        <div role="alert" className="mt-2 text-sm text-red-300">
          <p>Nothing was saved.</p>
          <ul className="list-inside list-disc">{problems.slice(0, 12).map((problem) => <li key={problem}>{problem}</li>)}</ul>
          {problems.length > 12 && <p>And {problems.length - 12} more.</p>}
        </div>
      )}
      <div className="mt-3 flex gap-2">
        <button type="button" className={filterPrimaryButtonClass} disabled={saving || text === start.text}
          onClick={() => {
            if (!text.trim() && !confirmAction("Remove every card from this deck?")) return;
            startSaving(async () => {
              const result = await saveDeckText({ deckId, text, revision: start.revision })
                .catch(() => ({ problems: ["The text may not have been saved. Refresh to check."] }));
              if (result.problems?.length) setProblems(result.problems);
              else onSaved();
            });
          }}>{saving ? "Saving…" : "Save"}</button>
        <button type="button" className={filterButtonClass} disabled={saving} onClick={close}>Cancel</button>
      </div>
    </DeckWorkspaceDialog>
  );
}
