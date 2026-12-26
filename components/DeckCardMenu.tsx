"use client";

import { DeckSection } from "@prisma/client";
import type { DeckRowChange } from "@/lib/deck-quick-add-rows";
import { deckSectionLabel } from "@/lib/decks";
import type { DeckEditorRow } from "./DeckListEditor";
import { CardActionMenu } from "./CardActionMenu";
import { cn } from "./filterStyles";

const step = "flex h-7 min-w-7 items-center justify-center px-1 text-sm font-bold text-white hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--app-accent)]";

/** Minus, count, plus and the menu button for one deck entry. */
export function DeckRowStepper({ row, onEdit, onMenu, className }: {
  row: DeckEditorRow;
  onEdit: (rowId: string, change: DeckRowChange) => void;
  onMenu?: (rowId: string, x: number, y: number) => void;
  className?: string;
}) {
  const where = `${row.cardName} in ${deckSectionLabel(row.section)}`;
  return (
    <span role="group" aria-label={`Quick edit ${where}`} className={cn("items-center rounded bg-black", className)}>
      <button type="button" className={step} aria-label={row.quantity > 1 ? `One fewer ${where}` : `Remove ${where}`}
        onClick={() => onEdit(row.id, { kind: "count", by: -1 })}>−</button>
      <span className="min-w-4 text-center text-sm font-bold text-white">{row.quantity}</span>
      <button type="button" className={step} aria-label={`One more ${where}`} onClick={() => onEdit(row.id, { kind: "count", by: 1 })}>+</button>
      {onMenu && (
        <button type="button" className={step} aria-label={`More actions for ${where}`} aria-haspopup="menu"
          onClick={(event) => { const box = event.currentTarget.getBoundingClientRect(); onMenu(row.id, box.left, box.bottom); }}>⋯</button>
      )}
    </span>
  );
}

const item = "flex min-h-10 w-full items-center justify-between gap-6 rounded px-3 text-left text-sm hover:bg-[var(--app-surface-2)] focus:bg-[var(--app-surface-2)] focus:outline-none";

/** The menu a right-click, long press or the ⋯ button opens on a card. */
export function DeckCardMenu({ row, x, y, sections, onEdit, onOpen, onPrinting, onMove, onCopies, onTags, onClose }: {
  row: DeckEditorRow;
  x: number;
  y: number;
  sections: DeckSection[];
  onEdit: (rowId: string, change: DeckRowChange) => void;
  onOpen: () => void;
  /** Left out until the card is saved. */
  onPrinting?: () => void;
  /** Only when some, but not all, copies could move, or real copies need a choice. */
  onMove?: () => void;
  onCopies?: () => void;
  onTags?: () => void;
  onClose: () => void;
}) {
  function run(action: () => void) {
    onClose();
    action();
  }
  return (
    <CardActionMenu label={`${row.cardName} actions`} x={x} y={y} onClose={onClose}>
      <p className="truncate px-3 py-2 text-sm font-semibold" aria-live="polite">{row.quantity} {row.cardName}</p>
      <button type="button" role="menuitem" className={item} onClick={() => onEdit(row.id, { kind: "count", by: 1 })}>Add one<kbd>+</kbd></button>
      <button type="button" role="menuitem" className={item} onClick={() => onEdit(row.id, { kind: "count", by: -1 })}>
        {row.quantity > 1 ? "Remove one" : "Remove from deck"}<kbd>−</kbd>
      </button>
      {sections.filter((section) => section !== row.section).map((section) => (
        <button key={section} type="button" role="menuitem" className={item} onClick={() => run(() => onEdit(row.id, { kind: "section", section }))}>
          {section === DeckSection.COMMANDER ? "Make commander" : `Move${row.quantity > 1 ? ` all ${row.quantity}` : ""} to ${deckSectionLabel(section)}`}
          <kbd>{{ COMMANDER: "C", MAINBOARD: "D", SIDEBOARD: "S", MAYBEBOARD: "M" }[section]}</kbd>
        </button>
      ))}
      {onTags && <button type="button" role="menuitem" className={item} onClick={() => run(onTags)}>Tags…<kbd>T</kbd></button>}
      {onCopies && <button type="button" role="menuitem" className={item} onClick={() => run(onCopies)}>My copies…</button>}
      {onPrinting && <button type="button" role="menuitem" className={item} onClick={() => run(onPrinting)}>Change printing…</button>}
      {onMove && <button type="button" role="menuitem" className={item} onClick={() => run(onMove)}>Move some…</button>}
      {onPrinting && <button type="button" role="menuitem" className={item} onClick={() => run(onOpen)}>Card details…</button>}
      {row.quantity > 1 && (
        <button type="button" role="menuitem" className={cn(item, "text-red-300")} onClick={() => run(() => onEdit(row.id, { kind: "remove" }))}>
          Remove all {row.quantity}<kbd>Del</kbd>
        </button>
      )}
    </CardActionMenu>
  );
}
