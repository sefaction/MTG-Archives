"use client";

import { useState, useTransition, type ReactNode } from "react";
import { copyDeckToLibrary } from "@/app/decks/actions";
import { CardActionItem, cardActionItemClass } from "./CardActionMenu";
import { DeckWorkspaceDialog } from "./DeckWorkspaceDialog";
import { ToolbarMenu } from "./ToolbarMenu";

type DeckActionPanelId = "add-card" | "match-printings" | "return-committed" | "settings" | "delete";

/** The page's own forms, each opened from one menu item. */
export type DeckPanels = {
  inventoryCommitmentEnabled: boolean;
  committedQuantity: number;
  canReturnCommitted: boolean;
  mismatchedPrintings: number;
  pasteDecklistHref: string;
  addCard: ReactNode;
  matchPrintings: ReactNode;
  returnCommitted: ReactNode;
  /** Null on a version, which is renamed and deleted from the version menu. */
  settings: ReactNode;
  deleteDeck: ReactNode;
};
/** What anyone who can see the deck may do with it. */
export type DeckLinks = { exportHref: string; offerHref?: string; canCopy: boolean };

/** The deck's three menus: the owner's real copies, the list, and the deck itself. */
export function DeckActionPanels({ deckId, deckName, panels, links, copiesLabel, putInCount, onPutIn, onShowMissing, onEditText, onHistory, onShortcuts }: {
  deckId: string;
  deckName: string;
  /** Null for someone who can only look. */
  panels: DeckPanels | null;
  links: DeckLinks;
  copiesLabel: string;
  putInCount: number;
  onPutIn: () => void;
  onShowMissing: () => void;
  onEditText: () => void;
  onHistory: () => void;
  onShortcuts: () => void;
}) {
  const [activePanel, setActivePanel] = useState<DeckActionPanelId | null>(null);
  const [copying, copy] = useTransition();
  // Once these have done their work there is nothing left to show.
  const finished = (activePanel === "return-committed" && !panels?.committedQuantity) || (activePanel === "match-printings" && !panels?.mismatchedPrintings);
  if (finished) setActivePanel(null);
  const active = panels && activePanel && !finished && {
    "add-card": ["Add exact printing", panels.addCard] as const,
    "match-printings": ["Match list to my copies", panels.matchPrintings] as const,
    "return-committed": [`Take all ${panels.committedQuantity} out of the deck`, panels.returnCommitted] as const,
    settings: ["Deck settings", panels.settings] as const,
    delete: ["Delete deck", panels.deleteDeck] as const,
  }[activePanel];

  return (
    <div className="flex gap-2 max-sm:shrink-0 max-sm:whitespace-nowrap sm:ml-auto sm:flex-wrap" role="group" aria-label="Deck menus">
      {panels?.inventoryCommitmentEnabled && <ToolbarMenu label={copiesLabel}>{(run) => <>
        {putInCount > 0 && <CardActionItem onClick={run(onPutIn)}>Put in the {putInCount} I have free…</CardActionItem>}
        {panels.canReturnCommitted && <CardActionItem onClick={run(() => setActivePanel("return-committed"))}>Take all {panels.committedQuantity} out…</CardActionItem>}
        {panels.mismatchedPrintings > 0 && <CardActionItem onClick={run(() => setActivePanel("match-printings"))}>Match list to my copies…</CardActionItem>}
        <CardActionItem onClick={run(onShowMissing)}>Show missing cards</CardActionItem>
      </>}</ToolbarMenu>}
      {panels && <ToolbarMenu label="Edit list">{(run) => <>
        <a role="menuitem" tabIndex={-1} href={panels.pasteDecklistHref} className={cardActionItemClass}>Paste a list…</a>
        <CardActionItem onClick={run(onEditText)}>Edit as text…</CardActionItem>
        <CardActionItem onClick={run(() => setActivePanel("add-card"))}>Add exact printing…</CardActionItem>
        <CardActionItem onClick={run(onHistory)}>History…</CardActionItem>
      </>}</ToolbarMenu>}
      <ToolbarMenu label={copying ? "Copying…" : "Deck"} disabled={copying}>{(run) => <>
        {panels?.settings && <CardActionItem onClick={run(() => setActivePanel("settings"))}>Settings…</CardActionItem>}
        {links.canCopy && <CardActionItem onClick={run(() => copy(async () => {
          const fd = new FormData();
          fd.set("deckId", deckId);
          await copyDeckToLibrary(fd);
        }))}>Copy to my decks</CardActionItem>}
        <a role="menuitem" tabIndex={-1} href={links.exportHref} onClick={run(() => {})} className={cardActionItemClass}>Export list</a>
        {links.offerHref && <a role="menuitem" tabIndex={-1} href={links.offerHref} className={cardActionItemClass}>Offer in a trade…</a>}
        {panels && <CardActionItem onClick={run(onShortcuts)}>Shortcuts</CardActionItem>}
        {panels?.deleteDeck && <CardActionItem danger onClick={run(() => setActivePanel("delete"))}>Delete deck…</CardActionItem>}
      </>}</ToolbarMenu>
      {active && (
        <DeckWorkspaceDialog title={active[0]} onClose={() => setActivePanel(null)}>
          <p className="mb-3 break-words text-sm text-[var(--app-muted)]">{deckName}</p>
          <div className="deck-action-panel-body min-w-0 space-y-2 text-sm">{active[1]}</div>
        </DeckWorkspaceDialog>
      )}
    </div>
  );
}
