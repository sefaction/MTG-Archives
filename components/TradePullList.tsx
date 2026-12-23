"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CardLink } from "./CardLink";
import { putBackTradeCards, setTradeLinePulled } from "@/app/trades/pull-actions";
import type { TradePullEnded, TradePullRow, TradePutBackLocation } from "@/lib/trade-pull";
import { PullWorkspace } from "./PullWorkspace";
import { cn, filterButtonClass, filterPrimaryButtonClass, filterSelectClass } from "./filterStyles";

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

/**
 * Copies still in Trade outgoing for trades that were declined or cancelled
 * (#1401). Each shows a recommended spot: its original one when that is still
 * legal with room, else the next open space. Accept one, accept all, or choose
 * another spot; room is checked again when the cards move.
 */
export function TradePutBackList({ rows, locations }: { rows: TradePullEnded[]; locations: TradePutBackLocation[] }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ error?: string; notice?: string }>({});
  const [pending, startTransition] = useTransition();
  const put = (choices: Parameters<typeof putBackTradeCards>[0]) => startTransition(async () => {
    setMessage(await putBackTradeCards(choices));
    router.refresh();
  });
  const shown = (row: TradePullEnded) => ({ lineId: row.id, locationId: row.spot.locationId, section: row.spot.section });
  return <section aria-label="Put back" className="space-y-2 rounded border border-amber-700/60 p-3 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 className="font-semibold">Put these back</h2>
        <p className="text-[var(--app-muted)]">You pulled these for trades that ended without an exchange.</p>
      </div>
      {rows.length > 1 ? <button type="button" className={filterPrimaryButtonClass} disabled={pending}
        onClick={() => put(rows.map(shown))}>Put all back as shown</button> : null}
    </div>
    {message.error ? <p role="alert" className="text-red-300">{message.error}</p> : null}
    {message.notice ? <p role="status">{message.notice}</p> : null}
    <ul className="space-y-3">
      {rows.map(row => <li key={row.id} className="space-y-1 border-t border-zinc-800 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>{row.quantity} × <CardLink name={row.name} cardId={row.cardId} /> <span className="text-[var(--app-muted)]">({row.printing}) · trade with {row.partner}</span></span>
          <button type="button" className={filterButtonClass} disabled={pending} onClick={() => put([shown(row)])}>Put back here</button>
        </div>
        <p>
          <strong>{row.spot.label}</strong>
          <span className="text-[var(--app-muted)]"> · {row.why}{row.spot.reason === "original" ? "" : ` (it came from ${row.origin})`}</span>
        </p>
        <OtherSpot row={row} locations={locations} disabled={pending}
          onChoose={(locationId, section) => put([{ lineId: row.id, locationId, section }])} />
      </li>)}
    </ul>
  </section>;
}

function OtherSpot({ row, locations, disabled, onChoose }: { row: TradePullEnded; locations: TradePutBackLocation[];
  disabled: boolean; onChoose: (locationId: string, section: string | null) => void }) {
  const [locationId, setLocationId] = useState("");
  const [section, setSection] = useState("");
  const chosen = locations.find(location => location.id === locationId);
  return <details>
    <summary className="cursor-pointer text-[var(--app-muted)]">Choose another spot</summary>
    <div className="mt-2 flex flex-wrap items-end gap-2">
      <label className="min-w-0 text-xs">Location
        <select className={cn(filterSelectClass, "mt-1 w-full sm:w-64")} value={locationId}
          onChange={event => { setLocationId(event.target.value); setSection(""); }}>
          <option value="">Choose a location</option>
          {locations.map(location => <option key={location.id} value={location.id}>{location.label}</option>)}
        </select>
      </label>
      {chosen?.sections.length ? <label className="text-xs">Section
        <select className={cn(filterSelectClass, "mt-1")} value={section} onChange={event => setSection(event.target.value)}>
          <option value="">No section</option>
          {chosen.sections.map(name => <option key={name} value={name}>{name}</option>)}
        </select>
      </label> : null}
      <button type="button" className={filterButtonClass} disabled={disabled || !locationId}
        aria-label={`Put ${row.name} back in the chosen spot`}
        onClick={() => onChoose(locationId, section || null)}>Put back there</button>
    </div>
  </details>;
}
