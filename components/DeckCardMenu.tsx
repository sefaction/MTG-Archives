"use client";

import { DeckSection } from "@prisma/client";
import { useEffect, useLayoutEffect, useRef } from "react";
import type { DeckRowChange } from "@/lib/deck-quick-add-rows";
import { deckSectionLabel } from "@/lib/decks";
import type { DeckEditorRow } from "./DeckListEditor";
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
export function DeckCardMenu({ row, x, y, sections, onEdit, onOpen, onPrinting, onMove, onTags, onClose }: {
  row: DeckEditorRow;
  x: number;
  y: number;
  sections: DeckSection[];
  onEdit: (rowId: string, change: DeckRowChange) => void;
  onOpen: () => void;
  /** Left out until the card is saved. */
  onPrinting?: () => void;
  onMove?: () => void;
  onTags?: () => void;
  onClose: () => void;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useLayoutEffect(() => {
    const element = menu.current;
    if (!element) return;
    element.style.left = `${Math.max(8, Math.min(x, window.innerWidth - element.offsetWidth - 8))}px`;
    element.style.top = `${Math.max(8, Math.min(y, window.innerHeight - element.offsetHeight - 8))}px`;
  }, [x, y]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const element = menu.current;
    element?.querySelector<HTMLElement>("[role=menuitem]")?.focus({ preventScroll: true });
    const outside = (event: Event) => { if (!element?.contains(event.target as Node)) close.current(); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("wheel", outside, { passive: true });
    document.addEventListener("touchmove", outside, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("wheel", outside);
      document.removeEventListener("touchmove", outside);
      if ((!document.activeElement || document.activeElement === document.body) && opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  function run(action: () => void) {
    onClose();
    action();
  }
  return (
    <div
      ref={menu}
      role="menu"
      aria-label={`${row.cardName} actions`}
      className="fixed z-50 max-h-[calc(100dvh-1rem)] w-60 overflow-y-auto rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] p-1 shadow-xl"
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.key === "Escape" || event.key === "Tab") {
          event.preventDefault();
          event.stopPropagation();
          onClose();
          return;
        }
        const items = [...event.currentTarget.querySelectorAll<HTMLElement>("[role=menuitem]")];
        const at = items.indexOf(document.activeElement as HTMLElement);
        const next = event.key === "ArrowDown" ? (at + 1) % items.length : event.key === "ArrowUp" ? (at - 1 + items.length) % items.length
          : event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : -1;
        if (next < 0) return;
        event.preventDefault();
        items[next].focus();
      }}
    >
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
      {onPrinting && <button type="button" role="menuitem" className={item} onClick={() => run(onPrinting)}>Change printing…</button>}
      {onMove && <button type="button" role="menuitem" className={item} onClick={() => run(onMove)}>Move cards…</button>}
      {onPrinting && <button type="button" role="menuitem" className={item} onClick={() => run(onOpen)}>Card details…</button>}
      {row.quantity > 1 && (
        <button type="button" role="menuitem" className={cn(item, "text-red-300")} onClick={() => run(() => onEdit(row.id, { kind: "remove" }))}>
          Remove all {row.quantity}<kbd>Del</kbd>
        </button>
      )}
    </div>
  );
}
