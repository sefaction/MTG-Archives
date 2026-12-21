"use client";

import { useState } from "react";
import { addToTradeDraft, type TradePairingSide } from "@/lib/trade-pairing";
import type { TradeBuilderItem } from "./TradeBuilder";
import { TradePairingCard } from "./TradePairingCard";
import { cn, filterButtonClass } from "./filterStyles";

export type TradeDeskMatch = {
  key: string;
  item: TradeBuilderItem;
  /** "Deck needs × 2 · Manual wishes × 1" */
  reasons: string;
  available: number;
  /** Copies "Add" and "Add all" put in the draft. */
  suggested: number;
};

/**
 * Wishlist matches with the selected partner that are not already member
 * wishes: their spare copies you want, or your copies they want.
 */
export function TradeDeskMatches({ title, description, side, rows, addLabel }: {
  title: string;
  description: string;
  side: TradePairingSide;
  rows: TradeDeskMatch[];
  addLabel: string;
}) {
  const [added, setAdded] = useState(false);
  if (!rows.length) return null;
  const total = rows.reduce((sum, row) => sum + row.suggested, 0);
  return <section aria-label={title} className="space-y-2 border-t border-zinc-800 pt-2">
    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
      <div>
        <h3 className="text-sm font-semibold text-sky-100">{title} <span className="text-zinc-500">({rows.length})</span></h3>
        <p className="text-xs text-zinc-500">{description}</p>
      </div>
      <button type="button" className={cn(filterButtonClass, "px-2 py-1 text-xs")} onClick={() => {
        addToTradeDraft(rows.map(row => ({ side, item: row.item, quantity: row.suggested })));
        setAdded(true);
        window.setTimeout(() => setAdded(false), 1500);
      }}>{added ? "Added" : `Add all ${total} to the trade`}</button>
    </div>
    {rows.map(row => <TradePairingCard key={row.key} side={side} item={row.item} addLabel={addLabel} quantity={row.suggested}>
      <p className="font-medium text-zinc-100">{row.item.cardName}</p>
      <p className="text-xs text-zinc-400">
        {row.item.setCode.toUpperCase()} #{row.item.collectorNumber} · {row.item.foilStatus.toLowerCase()} · {row.item.condition}
        {row.item.priceLabel ? ` · ${row.item.priceLabel}` : ""}
      </p>
      <p className="mt-1 text-xs text-zinc-500">{row.reasons} · {row.available} available</p>
    </TradePairingCard>)}
  </section>;
}
