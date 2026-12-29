"use client";

import { useId, useState, type ReactNode } from "react";
import type { DeckSection } from "@prisma/client";
import { deckSectionLabel } from "@/lib/decks";
import { deckCardTypes, type DeckCardFilters, type DeckFilterCapabilities } from "@/lib/deck-card-browse";
import { cn, filterInputClass, filterSelectClass } from "./filterStyles";

/** Keep frequent controls visible. A filtered URL starts with its facets in view. */
export function DeckCardToolbar({
  display, children, sections, filters, capabilities, setCardFilter, clearCardFilters,
  total, matching, copies, hiddenSelectedCount,
}: {
  display: ReactNode;
  children: ReactNode;
  sections: DeckSection[];
  filters: DeckCardFilters;
  capabilities: DeckFilterCapabilities;
  setCardFilter: (key: string, value: string) => void;
  clearCardFilters: () => void;
  total: number;
  matching: number;
  copies: number;
  hiddenSelectedCount: number;
}) {
  const id = useId();
  const { ownership: showPrivateInventory, pool: canFilterPool } = capabilities;
  const count = [filters.section, filters.type, filters.status !== "all"].filter(Boolean).length;
  const filtered = Boolean(count || filters.query);
  const [expanded, setExpanded] = useState<boolean | null>(null);
  const open = expanded ?? count > 0;

  return (
    <div className="deck-card-tools" role="form" aria-label="Filter deck cards">
      <div className="deck-control-row">
        {display}
        <label className="deck-find">
          <span className="sr-only">Search deck cards</span>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="10" cy="10" r="6.5" />
            <path d="m15 15 6 6" />
          </svg>
          <input type="search" value={filters.query} maxLength={200}
            onChange={(event) => setCardFilter("cardQ", event.target.value)}
            className={cn(filterInputClass, "w-full pl-8")} placeholder="Find in this deck…" />
        </label>
        <button type="button" className={cn("deck-workspace-button", (open || count > 0) && "deck-workspace-primary")}
          aria-controls={id} aria-expanded={open} onClick={() => setExpanded(!open)}>
          Filters{count ? ` (${count})` : ""}
          <span className="ml-1.5 text-xs" aria-hidden="true">{open ? "▴" : "▾"}</span>
        </button>
        {children}
      </div>
      <div id={id} hidden={!open}>
        <div className="deck-filter-row">
          <label className="text-sm">
            Filter section
            <select
              value={filters.section}
              onChange={(event) =>
                setCardFilter("cardSection", event.target.value)
              }
              className={cn(filterSelectClass, "block")}
            >
              <option value="">All sections</option>
              {sections.map((section) => (
                <option key={section} value={section}>
                  {deckSectionLabel(section)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Filter card type
            <select
              value={filters.type}
              onChange={(event) => setCardFilter("cardType", event.target.value)}
              className={cn(filterSelectClass, "block")}
            >
              <option value="">All types</option>
              {deckCardTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
          {showPrivateInventory || canFilterPool ? (
            <label className="text-sm">
              {showPrivateInventory
                ? "Filter inventory status"
                : "Filter League pool status"}
              <select
                value={filters.status}
                onChange={(event) =>
                  setCardFilter("cardStatus", event.target.value)
                }
                className={cn(filterSelectClass, "block")}
              >
                <option value="all">All entries</option>
                {showPrivateInventory ? (
                  <>
                    <option value="missing">Missing copies</option>
                    <option value="exact">Enough exact copies</option>
                    <option value="other">Other printings owned</option>
                    <option value="committed">My copy is in the deck</option>
                  </>
                ) : null}
                {canFilterPool ? (
                  <>
                    <option value="pool-exact">Exact printing in pool</option>
                    <option value="pool-other">Other printing in pool</option>
                    <option value="pool-outside">Outside pool</option>
                  </>
                ) : null}
              </select>
            </label>
          ) : null}
        </div>
      </div>
      {filtered && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 text-sm">
          <p className="app-muted" role="status">
            Showing {matching} of {total} deck entries · {copies} matching copies.
            {hiddenSelectedCount > 0 && (
              <strong> {hiddenSelectedCount} selected {hiddenSelectedCount === 1 ? "entry is" : "entries are"} hidden. Bulk actions still include {hiddenSelectedCount === 1 ? "it" : "them"}.</strong>
            )}
          </p>
          <button type="button" className="min-h-8 underline underline-offset-2" onClick={clearCardFilters}>
            Clear card filters
          </button>
        </div>
      )}
    </div>
  );
}
