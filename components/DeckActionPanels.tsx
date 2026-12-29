"use client";

import { useState, useTransition, type ReactNode } from "react";
import { copyDeckToLibrary } from "@/app/decks/actions";
import { CardActionItem, cardActionItemClass } from "./CardActionMenu";
import { DeckWorkspaceDialog } from "./DeckWorkspaceDialog";
import { ToolbarMenu } from "./ToolbarMenu";

type DeckActionPanelId = "add-card" | "settings" | "delete";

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

function ActionDialog({ active, deckName, close }: {
  active: readonly [string, ReactNode];
  deckName: string;
  close: () => void;
}) {
  return (
    <DeckWorkspaceDialog title={active[0]} onClose={close}>
      <p className="mb-3 break-words text-sm text-[var(--app-muted)]">{deckName}</p>
      <div className="deck-action-panel-body min-w-0 space-y-2 text-sm">{active[1]}</div>
    </DeckWorkspaceDialog>
  );
}

/** Physical copies belong with card selection, away from whole-list edits. */
export function DeckCopiesMenu({ deckName, panels, copiesLabel, putInCount, onPutIn, onShowMissing }: {
  deckName: string;
  panels: DeckPanels;
  copiesLabel: string;
  putInCount: number;
  onPutIn: () => void;
  onShowMissing: () => void;
}) {
  const [activePanel, setActivePanel] = useState<"match-printings" | "return-committed" | null>(null);
  // Once these have done their work there is nothing left to show.
  const finished = (activePanel === "return-committed" && !panels.committedQuantity) || (activePanel === "match-printings" && !panels.mismatchedPrintings);
  if (finished) setActivePanel(null);
  const active = activePanel && !finished && {
    "match-printings": ["Match list to my copies", panels.matchPrintings] as const,
    "return-committed": [`Take all ${panels.committedQuantity} out of the deck`, panels.returnCommitted] as const,
  }[activePanel];

  return (
    <>
      <ToolbarMenu label={copiesLabel}>{(run) => <>
        {putInCount > 0 && <CardActionItem onClick={run(onPutIn)}>Put in the {putInCount} I have free…</CardActionItem>}
        {panels.canReturnCommitted && <CardActionItem onClick={run(() => setActivePanel("return-committed"))}>Take all {panels.committedQuantity} out…</CardActionItem>}
        {panels.mismatchedPrintings > 0 && <CardActionItem onClick={run(() => setActivePanel("match-printings"))}>Match list to my copies…</CardActionItem>}
        <CardActionItem onClick={run(onShowMissing)}>Show missing cards</CardActionItem>
      </>}</ToolbarMenu>
      {active && <ActionDialog active={active} deckName={deckName} close={() => setActivePanel(null)} />}
    </>
  );
}

/** Keep common import and download paths visible beside the deck navigation. */
export function DeckActionPanels({ deckId, deckName, panels, links, onEditText, onSharedTags, onHistory, onShortcuts }: {
  deckId: string;
  deckName: string;
  /** Null for someone who can only look. */
  panels: DeckPanels | null;
  links: DeckLinks;
  onEditText: () => void;
  /** Only the owner can reuse their own tags. */
  onSharedTags?: () => void;
  onHistory: () => void;
  onShortcuts: () => void;
}) {
  const [activePanel, setActivePanel] = useState<DeckActionPanelId | null>(null);
  const [copying, copy] = useTransition();
  const active = panels && activePanel && {
    "add-card": ["Add exact printing", panels.addCard] as const,
    settings: ["Deck settings", panels.settings] as const,
    delete: ["Delete deck", panels.deleteDeck] as const,
  }[activePanel];

  return (
    <div className="deck-list-actions" role="group" aria-label="Deck menus">
      {panels && <a href={panels.pasteDecklistHref} className="deck-workspace-button">
        <svg aria-hidden="true" className="mr-1.5 size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="8" y="3" width="8" height="4" rx="1" />
          <path d="M8 5H5v16h14V5h-3M8 12h8M8 16h6" />
        </svg>
        Paste decklist
      </a>}
      <a href={links.exportHref} className="deck-workspace-button" title="Download the entire deck as a text file">
        <svg aria-hidden="true" className="mr-1.5 size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" />
        </svg>
        Export list
      </a>
      {panels && <ToolbarMenu label="Edit list">{(run) => <>
        <CardActionItem onClick={run(onEditText)}>Edit as text…</CardActionItem>
        <CardActionItem onClick={run(() => setActivePanel("add-card"))}>Add exact printing…</CardActionItem>
        {onSharedTags && <CardActionItem onClick={run(onSharedTags)}>Use tags from my other decks…</CardActionItem>}
        <CardActionItem onClick={run(onHistory)}>History…</CardActionItem>
      </>}</ToolbarMenu>}
      {(panels || links.canCopy || links.offerHref) && (
        <ToolbarMenu label={copying ? "Copying…" : "Manage deck"} disabled={copying}>{(run) => <>
          {panels?.settings && <CardActionItem onClick={run(() => setActivePanel("settings"))}>Settings…</CardActionItem>}
          {links.canCopy && <CardActionItem onClick={run(() => copy(async () => {
            const fd = new FormData();
            fd.set("deckId", deckId);
            await copyDeckToLibrary(fd);
          }))}>Copy to my decks</CardActionItem>}
          {links.offerHref && <a role="menuitem" tabIndex={-1} href={links.offerHref} className={cardActionItemClass}>Offer in a trade…</a>}
          {panels && <CardActionItem onClick={run(onShortcuts)}>Shortcuts</CardActionItem>}
          {panels?.deleteDeck && <CardActionItem danger onClick={run(() => setActivePanel("delete"))}>Delete deck…</CardActionItem>}
        </>}</ToolbarMenu>
      )}
      {active && <ActionDialog active={active} deckName={deckName} close={() => setActivePanel(null)} />}
    </div>
  );
}
