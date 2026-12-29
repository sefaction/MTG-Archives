"use client";

import { cardImageSrc } from "@/lib/card-image-url";
import type { DeckEditorRow } from "./DeckListEditor";
import { getInventoryCardImagePair, type InventoryCardImageFace } from "@/lib/inventory-card-images";
import { ownershipStatus } from "@/lib/deck-view";
import type { DeckRowChange } from "@/lib/deck-quick-add-rows";
import { DeckRowStepper } from "./DeckCardMenu";
import { formatMoney } from "@/lib/format-money";
import { cn } from "./filterStyles";

function frontImage(row: DeckEditorRow) {
  const images = row.card?.imageUris as { normal?: string; small?: string } | null | undefined;
  return getInventoryCardImagePair({
    imageUri: images?.normal ?? row.card?.imageUri,
    imageSmall: images?.small,
    cardFaces: Array.isArray(row.card?.cardFaces) ? (row.card.cardFaces as InventoryCardImageFace[]) : [],
  }).front;
}

export function DeckGroupHeading({ group, collapsed, onCollapse }: {
  group: { label: string; quantity: number; price: number }; collapsed: boolean; onCollapse: (label: string) => void;
}) {
  return (
    <h2 className="mb-1 text-sm font-semibold">
      <button type="button" aria-expanded={!collapsed} onClick={() => onCollapse(group.label)} className="flex w-full items-baseline gap-1 text-left">
        <span className="truncate">{group.label}</span> <span className="font-normal text-[var(--app-muted)]">({group.quantity})</span>
        <span className="ml-auto text-xs font-normal text-[var(--app-muted)]">{group.price ? formatMoney(group.price) : ""}{collapsed ? " ▸" : ""}</span>
      </button>
    </h2>
  );
}

/** Overlapping cards, one stack for each group. Each card shows its title; the last one shows in full. */
export function DeckStacks({ groups, collapsed, onCollapse, showOwnership, onOpen, onPreview, onEdit, onMenu }: {
  groups: Array<{ label: string; rows: DeckEditorRow[]; quantity: number; price: number }>;
  collapsed: Set<string>;
  onCollapse: (label: string) => void;
  showOwnership: boolean;
  onOpen: (rowId: string) => void;
  onPreview: (rowId: string) => void;
  /** Left out for a deck the viewer cannot change. */
  onEdit?: (rowId: string, change: DeckRowChange) => void;
  onMenu?: (rowId: string, x: number, y: number) => void;
}) {
  return (
    <div className="columns-[9rem] gap-3 sm:columns-[12rem]">
      {groups.map((group) => (
        <section key={group.label} data-deck-group={group.label} className="mb-4 break-inside-avoid">
          <DeckGroupHeading group={group} collapsed={collapsed.has(group.label)} onCollapse={onCollapse} />
          {!collapsed.has(group.label) && <ul>
            {group.rows.map((row, index) => {
              const image = frontImage(row);
              const status = showOwnership ? ownershipStatus(row) : "";
              const short = status === "Missing" || status === "Partial" ? `, ${row.missing} missing` : "";
              return (
                // Pull each card up over the one before it, leaving the title strip (14.5% of the width) showing.
                <li key={row.id} data-deck-row={row.id} draggable={Boolean(onEdit)} className={cn("group/card relative", index > 0 && "-mt-[125%]")}>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-label={`${row.quantity} ${row.cardName}${short}`}
                    title={short ? `${row.cardName}${short}` : row.cardName}
                    onClick={() => onOpen(row.id)}
                    onMouseEnter={() => onPreview(row.id)}
                    onFocus={() => onPreview(row.id)}
                    className={cn(
                      "relative block aspect-[488/680] w-full overflow-hidden rounded-[5%] bg-[var(--app-surface-2)] text-left hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--app-accent)]",
                    )}
                  >
                    {/* The name shows until the picture has loaded, and when there is none. */}
                    <span className="absolute inset-x-0 top-0 block truncate border-b border-[var(--app-border)] px-2 py-1 text-xs font-semibold">{row.cardName}</span>
                    {image && <img src={cardImageSrc(image)} alt="" loading="lazy" decoding="async" width={488} height={680} className="relative h-full w-full object-cover" />}
                    {short && (
                      <span aria-hidden="true" className={cn("absolute left-[1.5%] top-[4%] h-2 w-2 rounded-full ring-1 ring-black",
                        status === "Missing" ? "bg-red-500" : "bg-amber-400")} />
                    )}
                    {row.quantity > 1 && (
                      <span className="absolute right-0 top-0 rounded-bl bg-black/85 px-2 text-sm font-bold text-white">×{row.quantity}</span>
                    )}
                  </button>
                  {onEdit && <DeckRowStepper row={row} onEdit={onEdit} onMenu={onMenu}
                    className="absolute right-0 top-0 hidden group-focus-within/card:flex group-hover/card:flex" />}
                </li>
              );
            })}
          </ul>}
        </section>
      ))}
    </div>
  );
}
