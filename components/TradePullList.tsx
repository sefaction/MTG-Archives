"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setTradeLinePulled } from "@/app/trades/pull-actions";
import type { TradePullEnded, TradePullRow } from "@/lib/trade-pull";
import { PullWorkspace } from "./PullWorkspace";
import { filterButtonClass } from "./filterStyles";

/**
 * A Card Hunt-style pull list for accepted trades. Marking a card pulled moves
 * all of that line's copies into Trade outgoing; unmarking puts them back.
 * Confirm the exchange on the trade when everything is found.
 */
export function TradePullList({ rows }: { rows: TradePullRow[] }) {
  const router = useRouter();
  const [selection, setSelection] = useState<Record<string, number>>({});
  const [message, setMessage] = useState<{ error?: string; notice?: string }>({});
  const [pending, startTransition] = useTransition();
  const total = rows.reduce((sum, row) => sum + row.quantity, 0);
  const pulled = rows.reduce((sum, row) => sum + row.pulled, 0);
  return <div className="space-y-3">
    <p role="status" className="text-sm" aria-live="polite">
      <strong>{pulled} of {total}</strong> {total === 1 ? "copy" : "copies"} pulled
      {pulled === total && total > 0 ? " · Everything is in Trade outgoing. Confirm the exchange on each trade." : ""}
    </p>
    {message.error ? <p role="alert" className="text-sm text-red-300">{message.error}</p> : null}
    {message.notice ? <p role="status" className="text-sm">{message.notice}</p> : null}
    <PullWorkspace rows={rows} selection={selection} onSelection={setSelection} disabled={pending} label="Trade pull list"
      onPulled={(row, quantity) => startTransition(async () => {
        // A trade line moves as a whole: it can point at only one lot.
        setMessage(await setTradeLinePulled(row.id, quantity > 0 ? row.quantity : 0));
        router.refresh();
      })} />
  </div>;
}

/** Copies still in Trade outgoing for trades that were declined or cancelled. */
export function TradePutBackList({ rows }: { rows: TradePullEnded[] }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ error?: string; notice?: string }>({});
  const [pending, startTransition] = useTransition();
  return <section aria-label="Put back" className="space-y-2 rounded border border-amber-700/60 p-3 text-sm">
    <h2 className="font-semibold">Put these back</h2>
    <p className="text-[var(--app-muted)]">You pulled these for trades that ended without an exchange.</p>
    {message.error ? <p role="alert" className="text-red-300">{message.error}</p> : null}
    {message.notice ? <p role="status">{message.notice}</p> : null}
    <ul className="space-y-2">
      {rows.map(row => <li key={row.id} className="flex flex-wrap items-center justify-between gap-2">
        <span>{row.quantity} × {row.name} <span className="text-[var(--app-muted)]">({row.printing}) · trade with {row.partner} · back to {row.origin}</span></span>
        <button type="button" className={filterButtonClass} disabled={pending}
          onClick={() => startTransition(async () => {
            const result = await setTradeLinePulled(row.id, 0);
            setMessage(result.error || result.notice ? result : { notice: `${row.name} is back in ${row.origin}.` });
            router.refresh();
          })}>Put back</button>
      </li>)}
    </ul>
  </section>;
}
