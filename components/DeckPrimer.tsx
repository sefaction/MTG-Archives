"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { saveDeckPrimer } from "@/app/decks/actions";
import { MAX_PRIMER_LENGTH, PRIMER_OUTLINE } from "@/lib/primer-text";
import type { QuickAddName } from "@/lib/quick-add-catalog";
import { CardNameSearch, cardSearchUrl, useCardSearch } from "./CardNameSearch";
import { confirmAction } from "./feedback/confirmAction";
import { cn, filterButtonClass, filterInputClass, filterPrimaryButtonClass, filterTextareaClass } from "./filterStyles";
import { PrimerText, type PrimerCards } from "./PrimerText";

export function DeckPrimer({ deckId, primer, cards, canEdit }: { deckId: string; primer: string; cards: PrimerCards; canEdit: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  if (canEdit && draft !== null) return <PrimerEditor deckId={deckId} saved={primer} start={draft} cards={cards} onClose={() => setDraft(null)} />;
  return (
    <section aria-label="Primer" className="app-panel space-y-4 p-4 md:p-6">
      {canEdit && primer && <button type="button" className={filterButtonClass} onClick={() => setDraft(primer)}>Edit primer</button>}
      {primer ? <PrimerText source={primer} cards={cards} /> : canEdit ? <>
        <p>A primer explains how the deck plays: the game plan, the key cards and what to keep in an opening hand. Anyone who can see this deck can read it.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={filterPrimaryButtonClass} onClick={() => setDraft(PRIMER_OUTLINE)}>Start from an outline</button>
          <button type="button" className={filterButtonClass} onClick={() => setDraft("")}>Start blank</button>
        </div>
      </> : <p>This deck has no primer.</p>}
    </section>
  );
}

function PrimerEditor({ deckId, saved, start, cards, onClose }: {
  deckId: string; saved: string; start: string; cards: PrimerCards; onClose: () => void;
}) {
  // What the page had when editing began, so a save from another tab is never overwritten.
  const [previous] = useState(saved);
  const [text, setText] = useState(start);
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();
  const [query, setQuery] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const caret = useRef<[number, number] | null>(null);
  const changed = text !== previous;
  const found = useCardSearch<{ names: QuickAddName[] }>(query.trim().length >= 2 ? cardSearchUrl("catalogNames", query) : null);

  useEffect(() => {
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);
  // Put the caret back after a button has changed the text.
  useEffect(() => {
    if (!caret.current || !box.current) return;
    box.current.focus();
    box.current.setSelectionRange(...caret.current);
    caret.current = null;
  }, [text]);

  function wrap(before: string, after: string, sample: string) {
    const from = box.current?.selectionStart ?? text.length, to = box.current?.selectionEnd ?? text.length;
    const middle = text.slice(from, to) || sample;
    caret.current = [from + before.length, from + before.length + middle.length];
    setText(text.slice(0, from) + before + middle + after + text.slice(to));
  }
  /** Mark every selected line, such as a list. */
  function mark(prefix: string) {
    const from = text.lastIndexOf("\n", (box.current?.selectionStart ?? text.length) - 1) + 1, to = Math.max(from, box.current?.selectionEnd ?? text.length);
    const lines = text.slice(from, to).split("\n").map((line) => prefix + line).join("\n");
    caret.current = [from + lines.length, from + lines.length];
    setText(text.slice(0, from) + lines + text.slice(to));
  }
  function insertCard(name: string) {
    const to = box.current?.selectionEnd ?? text.length;
    const added = `[[${name}]]`;
    caret.current = [to + added.length, to + added.length];
    setText(text.slice(0, to) + added + text.slice(to));
    setQuery("");
  }
  const button = cn(filterButtonClass, "px-2 py-1");

  return (
    <section aria-label="Edit primer" className="app-panel space-y-3 p-3">
      <div className="flex flex-wrap items-end gap-2">
        <button type="button" className={button} disabled={saving} onClick={() => mark("# ")}>Heading</button>
        <button type="button" className={button} disabled={saving} onClick={() => wrap("**", "**", "bold")}>Bold</button>
        <button type="button" className={button} disabled={saving} onClick={() => wrap("*", "*", "italic")}>Italic</button>
        <button type="button" className={button} disabled={saving} onClick={() => mark("- ")}>List</button>
        <label className="min-w-0 flex-1 text-sm">Insert a card
          <CardNameSearch value={query} onValue={setQuery} disabled={saving} placeholder="Card name" maxLength={200} className={cn(filterInputClass, "mt-1 w-full")}
            options={(found.data?.names ?? []).map(({ name }) => ({ key: name, label: name, item: name }))} onPick={insertCard} />
        </label>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <textarea ref={box} aria-label="Primer text" value={text} disabled={saving} maxLength={MAX_PRIMER_LENGTH} rows={26}
          onChange={(event) => setText(event.target.value)} className={cn(filterTextareaClass, "w-full font-mono text-sm")} />
        <div role="region" aria-label="Preview" className="min-w-0 rounded border border-[var(--app-border)] p-3">
          {text.trim() ? <PrimerText source={text} cards={cards} /> : <p className="app-muted">The preview appears here as you type.</p>}
        </div>
      </div>
      <p className="app-muted text-sm">Put a card name in double square brackets, such as <code>[[Sol Ring]]</code>, to make it clickable.</p>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      <div className="flex gap-2">
        <button type="button" className={filterPrimaryButtonClass} disabled={saving || !changed} onClick={() => {
          if (previous && !text.trim() && !confirmAction("Delete this primer?")) return;
          setError("");
          startSaving(async () => {
            const result = await saveDeckPrimer({ deckId, primer: text, previous })
              .catch(() => ({ error: "The primer may not have been saved. Copy your text, then refresh to check." }));
            if (result.error) setError(result.error);
            else onClose();
          });
        }}>{saving ? "Saving…" : "Save primer"}</button>
        <button type="button" className={filterButtonClass} disabled={saving}
          onClick={() => { if (text === start || confirmAction("Close without saving your changes?")) onClose(); }}>Cancel</button>
      </div>
    </section>
  );
}
