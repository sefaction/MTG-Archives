"use client";

import { useEffect, useState } from "react";
import { addSharedCardTags, getSharedCardTags } from "@/app/decks/actions";
import type { SharedCardTags } from "@/lib/deck-shared-tags";
import type { DeckEditorRow } from "./DeckListEditor";
import { DeckWorkspaceDialog } from "./DeckWorkspaceDialog";
import { filterButtonClass, filterPrimaryButtonClass } from "./filterStyles";

/** Reuse the owner's tags from other decks on every untagged card at once. */
export function DeckSharedTagsDialog({ deckId, rows, onSaved, onClose }: {
  deckId: string; rows: DeckEditorRow[]; onSaved: (changed: number) => void; onClose: () => void;
}) {
  const [shared, setShared] = useState<SharedCardTags & { error?: string }>();
  const [skipped, setSkipped] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let open = true;
    const failed = { byRow: {}, all: [], error: "Your tags could not be loaded. Close this and try again." };
    getSharedCardTags(deckId).then((result) => { if (open) setShared(result); }, () => { if (open) setShared(failed); });
    return () => { open = false; };
  }, [deckId]);

  const untagged = rows.filter((row) => !row.tags?.length && shared?.byRow[row.id]);
  const groups = new Map<string, { tag: string; names: Set<string> }>();
  for (const row of untagged) for (const tag of shared?.byRow[row.id] ?? []) {
    const group = groups.get(tag.toLowerCase()) ?? { tag, names: new Set<string>() };
    groups.set(tag.toLowerCase(), { ...group, names: group.names.add(row.cardName) });
  }
  const choices = [...groups.values()].sort((a, b) => b.names.size - a.names.size || a.tag.localeCompare(b.tag));
  const chosen = choices.filter(({ tag }) => !skipped.includes(tag));
  const count = untagged.filter((row) => shared?.byRow[row.id].some((tag) => chosen.some((choice) => choice.tag.toLowerCase() === tag.toLowerCase()))).length;

  async function save() {
    setSaving(true);
    setError("");
    const result = await addSharedCardTags({ deckId, tags: chosen.map(({ tag }) => tag) })
      .catch(() => ({ error: "The tags may not have been saved. Refresh to check.", changed: 0 }));
    setSaving(false);
    if (result.error) setError(result.error);
    else onSaved(result.changed ?? 0);
  }

  return (
    <DeckWorkspaceDialog workspace title="Use tags from my other decks" onClose={onClose}>
      {!shared ? <p role="status">Loading…</p> : shared.error ? <p role="alert">{shared.error}</p>
        : !choices.length ? <p>{shared.all.length ? "No untagged card in this deck has tags in your other decks." : "You have not tagged any cards in your other decks yet."}</p> : (
        <div className="space-y-4 text-sm">
          <p>These are your tags for the same cards in your other decks. Cards you already tagged here stay as they are.</p>
          <ul className="space-y-2">{choices.map(({ tag, names }) => (
            <li key={tag}><label className="flex items-start gap-2">
              <input type="checkbox" className="mt-1" disabled={saving} checked={!skipped.includes(tag)}
                onChange={() => setSkipped((current) => current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag])} />
              <span className="min-w-0"><strong>{tag}</strong> · {names.size} {names.size === 1 ? "card" : "cards"}
                <span className="block text-[var(--app-muted)]">{[...names].join(", ")}</span></span>
            </label></li>
          ))}</ul>
          {error && <p role="alert">{error}</p>}
          <div className="flex gap-2">
            <button type="button" className={filterPrimaryButtonClass} disabled={saving || !count} onClick={() => void save()}>
              {saving ? "Saving…" : `Tag ${count} ${count === 1 ? "card" : "cards"}`}</button>
            <button type="button" className={filterButtonClass} onClick={onClose}>Cancel</button>
          </div>
        </div>
      )}
    </DeckWorkspaceDialog>
  );
}
