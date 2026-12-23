"use client";

import { useState, useSyncExternalStore } from "react";
import { addToTradeDraft, type TradePairingSide } from "@/lib/trade-pairing";
import { readEmptyTradeDraft, readTradeDraft, subscribeTradeDraft, suggestBalance, tradeGap } from "@/lib/trade-balance";
import { formatTradeMoney } from "@/lib/trade-value";
import type { TradeBuilderItem } from "./TradeBuilder";
import { TradePairingCard } from "./TradePairingCard";
import { CardLink } from "./CardLink";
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
  const draft = useSyncExternalStore(subscribeTradeDraft, readTradeDraft, readEmptyTradeDraft);
  if (!rows.length) return null;
  const total = rows.reduce((sum, row) => sum + row.suggested, 0);
  // Giving cards closes a gap in your favour; asking for cards closes one in theirs.
  const gap = side === "offered" ? tradeGap(draft) : -tradeGap(draft);
  const balance = suggestBalance(gap, rows.map(row => ({ key: row.key, id: row.item.id, priceAmount: row.item.priceAmount,
    maxQuantity: row.suggested })), new Set(draft[side].map(line => line.id)));
  const balanceRows = balance.picks.map(pick => ({ row: rows.find(row => row.key === pick.key)!, quantity: pick.quantity }));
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
    {balanceRows.length ? <div role="status" className="rounded border border-emerald-900 bg-emerald-950/30 p-2 text-xs">
      <p className="text-emerald-100">
        {side === "offered" ? "You receive" : "They receive"} {formatTradeMoney(gap)} more in known value.
        {" "}{side === "offered" ? "Offering" : "Asking for"} {balanceRows.map(({ row, quantity }) => `${quantity} × ${row.item.cardName}`).join(", ")}
        {" "}adds about {formatTradeMoney(balance.total)}.
      </p>
      <button type="button" className={cn(filterButtonClass, "mt-1 px-2 py-1 text-xs")}
        onClick={() => addToTradeDraft(balanceRows.map(({ row, quantity }) => ({ side, item: row.item, quantity })))}>
        {side === "offered" ? "Offer these to balance" : "Ask for these to balance"}
      </button>
    </div> : null}
    {rows.map(row => <TradePairingCard key={row.key} side={side} item={row.item} addLabel={addLabel} quantity={row.suggested}>
      <p className="font-medium"><CardLink name={row.item.cardName} cardId={row.item.cardId} setCode={row.item.setCode}
        collectorNumber={row.item.collectorNumber} /></p>
      <p className="text-xs text-zinc-400">
        {row.item.setCode.toUpperCase()} #{row.item.collectorNumber} · {row.item.foilStatus.toLowerCase()} · {row.item.condition}
        {row.item.priceLabel ? ` · ${row.item.priceLabel}` : ""}
      </p>
      <p className="mt-1 text-xs text-zinc-500">{row.reasons} · {row.available} available</p>
    </TradePairingCard>)}
  </section>;
}
