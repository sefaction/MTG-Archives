"use client";

import { cardImageSrc } from "@/lib/card-image-url";
import { CardDrawer, CardDrawerFacts } from "./CardLink";
import { useState, type ReactNode } from "react";
import { cn } from "@/components/filterStyles";
import { useTradeCardView } from "./TradeCardView";

export type TradeCardSummary = {
  id: string;
  /** The catalog printing, so the card drawer opens the exact card. */
  cardId?: string;
  name: string;
  imageUri?: string;
  setCode?: string;
  collectorNumber?: string;
  typeLine?: string;
  oracleText?: string;
  manaCost?: string;
  colorIdentity?: unknown;
  rarity?: string;
  condition?: string;
  foilStatus?: string;
  quantity?: number;
  ownerLabel?: string;
  roleLabel?: string;
  priceLabel?: string;
  priceAmount?: number | null;
  priceProvider?: string;
  notes?: string;
};

function drawerFinish(value?: string) {
  return value === "FOIL" || value === "ETCHED" || value === "NONFOIL" ? value : undefined;
}

export function TradeCardPreview({
  card,
  compact = false,
  variant: chosen,
  drawerActions,
}: {
  card: TradeCardSummary;
  compact?: boolean;
  /** Leave unset to follow the card view setting: Compact list, Table or Binder. */
  variant?: "row" | "spoiler" | "text";
  drawerActions?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [view] = useTradeCardView();
  const variant = chosen ?? (view === "compact" ? "text" : view === "binder" ? "spoiler" : "row");
  const setLabel = [
    card.setCode ? card.setCode.toUpperCase() : "",
    card.collectorNumber ? `#${card.collectorNumber}` : "",
  ]
    .filter(Boolean)
    .join(" ");
  const treatment = [card.foilStatus, card.condition]
    .filter(Boolean)
    .join(" / ");

  return (
    <>
      {variant === "text" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="grid w-full min-w-0 gap-x-3 text-left hover:text-sky-100 focus:outline-none focus:ring-2 focus:ring-sky-700 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline"
          aria-label={`Open details for ${card.name}`}
        >
          <span className="min-w-0 truncate font-medium text-zinc-100">
            {card.name}
          </span>
          <span className="truncate text-xs text-zinc-400 sm:text-right">
            {[setLabel, treatment].filter(Boolean).join(" / ")}
          </span>
        </button>
      ) : variant === "spoiler" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group block w-full max-w-[13rem] rounded border border-zinc-800 bg-zinc-950/60 p-2 text-left transition-colors hover:border-sky-700 hover:bg-zinc-900/80"
          aria-label={`Open details for ${card.name}`}
        >
          <span className="block overflow-hidden rounded">
            {card.imageUri ? (
              <img
                src={cardImageSrc(card.imageUri)}
                alt=""
                className="aspect-[63/88] w-full object-cover transition-transform group-hover:scale-[1.02]"
              />
            ) : (
              <span className="flex aspect-[63/88] w-full items-center justify-center rounded border border-zinc-800 text-xs text-zinc-500">
                No image
              </span>
            )}
          </span>
          <span className="mt-2 block truncate text-sm font-medium text-zinc-100">
            {card.name}
          </span>
          <span className="block truncate text-xs text-zinc-400">
            {[setLabel, treatment].filter(Boolean).join(" / ")}
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn(
            "grid w-full grid-cols-[3.2rem_1fr] items-center gap-3 rounded border border-zinc-800 bg-zinc-950/60 p-2 text-left transition-colors hover:border-sky-700 hover:bg-zinc-900/80",
            compact ? "grid-cols-[2.6rem_1fr]" : "",
          )}
          aria-label={`Open details for ${card.name}`}
        >
          {card.imageUri ? (
            <img
              src={cardImageSrc(card.imageUri)}
              alt=""
              className={cn(
                "h-20 w-[3.2rem] rounded object-cover",
                compact && "h-14 w-[2.6rem]",
              )}
            />
          ) : (
            <div
              className={cn(
                "flex h-20 w-[3.2rem] items-center justify-center rounded border border-zinc-800 text-xs text-zinc-500",
                compact && "h-14 w-[2.6rem]",
              )}
            >
              No image
            </div>
          )}
          <span className="min-w-0">
            {card.roleLabel ? (
              <span className="block text-xs uppercase text-zinc-500">
                {card.roleLabel}
              </span>
            ) : null}
            <span className="block truncate font-medium text-zinc-100">
              {card.name}
            </span>
            <span className="block truncate text-xs text-zinc-400">
              {[
                card.quantity ? `Qty ${card.quantity}` : "",
                setLabel,
                treatment,
                card.ownerLabel,
              ]
                .filter(Boolean)
                .join(" / ")}
            </span>
          </span>
        </button>
      )}

      {open ? (
        <CardDrawer
          target={{ name: card.name, cardId: card.cardId, setCode: card.setCode, collectorNumber: card.collectorNumber,
            finish: drawerFinish(card.foilStatus) }}
          onClose={() => setOpen(false)}
          subtitle={[card.roleLabel, card.ownerLabel].filter(Boolean).join(" / ")}
          actions={drawerActions}
          context={<CardDrawerFacts title="In this trade" note={card.notes} facts={[
            ["Owner", card.ownerLabel], ["Quantity", card.quantity], ["Printing", setLabel],
            ["Condition", card.condition], ["Finish", card.foilStatus], ["Price", card.priceLabel],
          ]} />}
        />
      ) : null}
    </>
  );
}
