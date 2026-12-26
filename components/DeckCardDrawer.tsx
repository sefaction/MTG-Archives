"use client";

import { useRef, useState, useTransition, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import type { DeckSection } from "@prisma/client";
import { updateDeckCard } from "@/app/decks/actions";
import type { DeckRowChange } from "@/lib/deck-quick-add-rows";
import type { DeckCardSearchResult } from "@/lib/deck-search";
import { deckSectionLabel } from "@/lib/decks";
import type { StorageLocation } from "@/lib/storage-sections";
import { confirmAction } from "./feedback/confirmAction";
import { CardDrawer } from "./CardLink";
import { DeckRowStepper } from "./DeckCardMenu";
import type { DeckEditorRow } from "./DeckListEditor";
import { commitmentBadge, DeckMyCopies } from "./DeckMyCopies";
import { DeckPrintingChooser } from "./DeckPrintingChooser";
import { cn, filterButtonClass, filterPrimaryButtonClass, filterSelectClass, filterSelectedClass, filterTextareaClass } from "./filterStyles";
import { ManaCost } from "./mtg/ManaCost";
import { useFormDiscardGuard } from "./useFormDiscardGuard";

export type DeckDrawerTab = "card" | "copies" | "printing" | "notes";
type Notice = { message: string; error: string; undo?: boolean };

/** One deck entry: its count and section on top, then a tab for each kind of task. */
export function DeckCardDrawer({ startTab, deckId, row, sections, canEdit, showCopies, returnLocations, cardSearchEndpoint,
  notice, onUndo, onEdit, onTags, onClose, previewOwned, previewCheapest }: {
  startTab: DeckDrawerTab;
  deckId: string;
  row: DeckEditorRow;
  sections: DeckSection[];
  canEdit: boolean;
  /** The viewer keeps physical copies in this deck. False for League decks and read-only viewers. */
  showCopies: boolean;
  returnLocations: StorageLocation[];
  cardSearchEndpoint: string;
  notice: Notice;
  onUndo: () => void;
  onEdit: (rowId: string, change: DeckRowChange) => void;
  onTags: () => void;
  onClose: () => void;
  previewOwned: (rowId: string) => void;
  previewCheapest: (rowId: string) => void;
}) {
  const tabs: Array<[DeckDrawerTab, string]> = [["card", "Card"]];
  if (showCopies) tabs.push(["copies", "My copies"]);
  if (canEdit) tabs.push(["printing", "Printing"]);
  if (canEdit || row.notes || row.tags?.length) tabs.push(["notes", "Notes and tags"]);
  const [chosen, setChosen] = useState<DeckDrawerTab>(startTab);
  const tab = tabs.some(([id]) => id === chosen) ? chosen : "card";
  // Which form in My copies is open. Kept here because it decides what counts as unsaved.
  const [panel, setPanel] = useState("");
  const [notes, setNotes] = useState(row.notes ?? "");
  const [noticeAtOpen] = useState(notice);
  const forms = useRef<HTMLDivElement>(null);
  const { canDiscard, afterReset } = useFormDiscardGuard(forms, JSON.stringify([
    tab, panel, row.id, row.quantity, row.card?.id, row.proxyQuantity, row.commitOptions, row.returnOptions,
  ]));
  function close() {
    if (canDiscard() && (notes === (row.notes ?? "") || confirmAction("Discard unsaved notes?"))) onClose();
  }
  function open(id: DeckDrawerTab, nextPanel = "") {
    if ((id === tab && nextPanel === panel) || !canDiscard()) return;
    setChosen(id);
    setPanel(nextPanel);
  }
  function onTabKey(event: KeyboardEvent) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = tabs[(tabs.findIndex(([id]) => id === tab) + step + tabs.length) % tabs.length]![0];
    open(next);
    event.currentTarget.querySelector<HTMLElement>(`[data-tab=${next}]`)?.focus();
  }
  const saved = notice !== noticeAtOpen ? notice : null;
  const [blocked, setBlocked] = useState("");
  /** A lower count must leave room for what is in the deck, so it leads to where that is taken out. */
  function edit(rowId: string, change: DeckRowChange) {
    const left = change.kind === "remove" ? 0 : change.kind === "count" ? row.quantity + change.by : row.quantity;
    const proxies = left < row.quantity && row.proxyQuantity;
    if (showCopies && (left < row.committedQuantity || proxies)) {
      open("copies", left === 0 && !proxies ? "remove" : "");
      setBlocked(proxies ? "Set the proxies to 0 first." : `${row.committedQuantity} of your copies ${row.committedQuantity === 1 ? "is" : "are"} in the deck. Take ${left ? "some" : "them"} out first.`);
      return;
    }
    setBlocked("");
    onEdit(rowId, change);
  }

  const header = (
    <header className="deck-task-dialog sticky top-0 z-10 -mx-4 -mt-4 space-y-3 bg-[var(--app-bg)] px-4 pt-4 text-sm">
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 break-words text-xl font-bold">{row.cardName}</h2>
        <div className="flex shrink-0 items-center gap-3">
          <ManaCost value={row.card?.manaCost ?? null} />
          <button type="button" className={cn(filterButtonClass, "px-2 py-1")} onClick={close}>Close</button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {canEdit ? <>
          <DeckRowStepper row={row} onEdit={edit} className="inline-flex" />
          <select aria-label="Section" value={row.section} className={filterSelectClass}
            onChange={(event) => edit(row.id, { kind: "section", section: event.target.value as DeckSection })}>
            {sections.map((section) => <option key={section} value={section}>{deckSectionLabel(section)}</option>)}
          </select>
        </> : <span>{row.quantity} in {deckSectionLabel(row.section)}</span>}
        {showCopies && commitmentBadge(row)}
        {canEdit && <button type="button" className={cn(filterButtonClass, "ml-auto")}
          onClick={() => edit(row.id, { kind: "remove" })}>
          Remove from deck
        </button>}
      </div>
      <p role="status" className="empty:hidden">{!blocked && saved && !saved.error && saved.message ? <>{saved.message}{" "}
        {saved.undo && <button type="button" className="underline" onClick={onUndo}>Undo</button>}</> : null}</p>
      <p role="alert" className="rounded border border-red-800 p-2 empty:hidden">{blocked || saved?.error}</p>
      <div role="tablist" aria-label="Card details" className="flex flex-wrap gap-2 border-b border-[var(--app-border)] pb-3" onKeyDown={onTabKey}>
        {tabs.map(([id, label]) => (
          <button key={id} type="button" role="tab" id={`deck-card-tab-${id}`} data-tab={id} aria-selected={tab === id}
            aria-controls="deck-card-panel" tabIndex={tab === id ? 0 : -1}
            className={cn(filterButtonClass, tab === id && filterSelectedClass)} onClick={() => { setBlocked(""); open(id); }}>{label}</button>
        ))}
      </div>
    </header>
  );

  return (
    <CardDrawer target={{ name: row.cardName, cardId: row.card?.id }} onClose={close}
      personal={showCopies && !row.leaguePoolStatus} header={header} showCard={tab === "card"}
      below={tab === "card" ? null : (
        <div ref={forms} onResetCapture={afterReset} className="deck-task-dialog" id="deck-card-panel"
          role="tabpanel" aria-labelledby={`deck-card-tab-${tab}`}>
          {tab === "copies" && <DeckMyCopies deckId={deckId} row={row} returnLocations={returnLocations}
            panel={panel} onPanel={(next) => { if (canDiscard()) { setBlocked(""); setPanel(next); } }} />}
          {tab === "printing" && <DeckPrintingTab deckId={deckId} row={row} cardSearchEndpoint={cardSearchEndpoint}
            showCopies={showCopies} previewOwned={previewOwned} previewCheapest={previewCheapest} />}
          {tab === "notes" && <DeckNotesTab deckId={deckId} row={row} canEdit={canEdit} notes={notes} setNotes={setNotes} onTags={onTags} />}
        </div>
      )} />
  );
}

function DeckNotesTab({ deckId, row, canEdit, notes, setNotes, onTags }: {
  deckId: string; row: DeckEditorRow; canEdit: boolean; notes: string; setNotes: (notes: string) => void; onTags: () => void;
}) {
  const [saving, save] = useTransition();
  const [result, setResult] = useState("");
  const tags = row.tags ?? [];
  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <h3 className="font-semibold">Tags</h3>
        <div className="flex flex-wrap items-center gap-2">
          {tags.map((tag) => <span key={tag} className="rounded-full border border-[var(--app-border)] px-2 py-0.5">{tag}</span>)}
          {!tags.length && <span className="app-muted">No tags</span>}
          {canEdit && <button type="button" className={filterButtonClass} onClick={onTags}>Edit tags…</button>}
        </div>
      </section>
      <section className="space-y-2">
        <h3 className="font-semibold">Notes</h3>
        {canEdit ? <>
          <textarea aria-label="Notes" rows={5} value={notes} disabled={saving} className={cn(filterTextareaClass, "w-full")}
            onChange={(event) => { setNotes(event.target.value); setResult(""); }} />
          <div className="flex items-center gap-3">
            <button type="button" className={filterPrimaryButtonClass} disabled={saving || notes === (row.notes ?? "")} onClick={() => save(async () => {
              const fd = new FormData();
              for (const [name, value] of Object.entries({ deckId, deckCardId: row.id, quantity: String(row.quantity), section: row.section, notes }))
                fd.set(name, value);
              try {
                await updateDeckCard(fd);
                setResult("Saved.");
              } catch {
                setResult("The notes could not be saved. Refresh and try again.");
              }
            })}>{saving ? "Saving…" : "Save notes"}</button>
            <span role="status">{result}</span>
          </div>
        </> : <p className="whitespace-pre-wrap">{row.notes || "No notes"}</p>}
      </section>
    </div>
  );
}

function DeckPrintingTab({ deckId, row, cardSearchEndpoint, showCopies, previewOwned, previewCheapest }: {
  deckId: string; row: DeckEditorRow; cardSearchEndpoint: string; showCopies: boolean;
  previewOwned: (rowId: string) => void; previewCheapest: (rowId: string) => void;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<DeckCardSearchResult | null>(null);
  const [status, setStatus] = useState("");
  const [saving, save] = useTransition();
  function changePrinting() {
    if (!selected) return;
    setStatus("");
    save(async () => {
      const response = await fetch(`/api/decks/${deckId}/cards/${row.id}/change-printing`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardId: selected.cardId }),
      }).catch(() => null);
      if (!response?.ok) {
        setStatus((await response?.json().catch(() => null))?.error ?? "The printing could not be changed. Refresh and try again.");
        return;
      }
      setStatus(`Changed to ${selected.setCode.toUpperCase()} #${selected.collectorNumber}.`);
      setSelected(null);
      router.refresh();
    });
  }
  return (
    <div className="space-y-4">
      <p>The list uses {row.card
        ? <strong>{row.card.setName ?? row.card.setCode.toUpperCase()} #{row.card.collectorNumber}</strong>
        : "no particular printing"}. Changing it does not move any of your cards.</p>
      {showCopies && <div className="flex flex-wrap gap-2">
        <button type="button" className={filterButtonClass} onClick={() => previewOwned(row.id)}>Use one I own</button>
        <button type="button" className={filterButtonClass} onClick={() => previewCheapest(row.id)}>Use the cheapest</button>
      </div>}
      <DeckPrintingChooser cardName={row.cardName} selectedCardId={selected?.cardId} onSelect={setSelected}
        showOwnership cardSearchEndpoint={cardSearchEndpoint} />
      <div className="flex items-center gap-3">
        <button type="button" disabled={!selected || saving} className={filterPrimaryButtonClass} onClick={changePrinting}>
          {saving ? "Changing…" : "Change to selected printing"}
        </button>
        <span role="status">{status}</span>
      </div>
    </div>
  );
}
