"use client";

import { useEffect, useState } from "react";
import { getSharedCardTags } from "@/app/decks/actions";
import { cleanCardTags, MAX_CARD_TAGS } from "@/lib/card-tags";
import type { DeckEditorRow } from "./DeckListEditor";
import { DeckWorkspaceDialog } from "./DeckWorkspaceDialog";
import { cn, filterButtonClass, filterInputClass, filterPrimaryButtonClass } from "./filterStyles";

export function DeckTagDialog({ deckId, row, known, onSave, onClose }: {
  /** Set for the deck's owner, who is offered the tags from their other decks. */
  deckId?: string; row: DeckEditorRow; known: string[]; onSave: (tags: string[]) => void; onClose: () => void;
}) {
  const [tags, setTags] = useState(row.tags ?? []);
  const [text, setText] = useState("");
  const has = (tag: string) => tags.some((item) => item.toLowerCase() === tag.toLowerCase());
  const [shared, setShared] = useState<{ card: string[]; all: string[] }>({ card: [], all: [] });
  useEffect(() => {
    if (!deckId) return;
    let open = true;
    // These are only suggestions, so the dialog works without them.
    getSharedCardTags(deckId).then((result) => { if (open) setShared({ card: result.byRow[row.id] ?? [], all: result.all }); }, () => {});
    return () => { open = false; };
  }, [deckId, row.id]);
  const inDeck = cleanTagList([...known, ...(row.tags ?? [])]);
  const onCard = without(shared.card, inDeck);
  const elsewhere = without(shared.all, [...inDeck, ...onCard]).slice(0, 30);
  const toggle = (tag: string) => setTags((current) => has(tag) ? current.filter((item) => item.toLowerCase() !== tag.toLowerCase()) : cleanCardTags([...current, tag]));
  return (
    <DeckWorkspaceDialog title={`Tags for ${row.cardName}`} onClose={onClose}>
      <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onSave(cleanCardTags([...tags, ...text.split(",")])); }}>
        <label className="block text-sm">New tag
          <input autoFocus value={text} maxLength={120} onChange={(event) => setText(event.target.value)}
            placeholder="Ramp, Card draw…" className={cn(filterInputClass, "mt-1 w-full")} />
        </label>
        {([["Tags in this deck", inDeck], ["On this card in your other decks", onCard], ["More tags from your other decks", elsewhere]] as const)
          .map(([label, choices]) => choices.length > 0 && <fieldset key={label}><legend className="mb-1 text-sm">{label}</legend>
          <div className="flex flex-wrap gap-3">{choices.map((tag) => (
            <label key={tag} className="flex min-h-8 items-center gap-2 text-sm"><input type="checkbox" checked={has(tag)} onChange={() => toggle(tag)} />{tag}</label>
          ))}</div></fieldset>)}
        <p className="text-xs text-[var(--app-muted)]">Up to {MAX_CARD_TAGS} tags. Group by Tag to see the deck by role.</p>
        <div className="flex gap-2"><button className={filterPrimaryButtonClass}>Save tags</button>
          <button type="button" className={filterButtonClass} onClick={onClose}>Cancel</button></div>
      </form>
    </DeckWorkspaceDialog>
  );
}
function without(tags: string[], listed: string[]) {
  const seen = new Set(listed.map((tag) => tag.toLowerCase()));
  return tags.filter((tag) => !seen.has(tag.toLowerCase()));
}
function cleanTagList(tags: string[]) {
  return [...new Map(tags.map((tag) => [tag.toLowerCase(), tag])).values()].sort((a, b) => a.localeCompare(b));
}
