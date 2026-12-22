"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setTradeLinePulled } from "@/app/trades/pull-actions";
import type { TradePullRow } from "@/lib/trade-pull";
import { PullWorkspace } from "./PullWorkspace";

/**
 * A Card Hunt-style pull list for accepted trades. Marking a card pulled only
 * records progress; confirm the exchange on the trade when everything is found.
 */
export function TradePullList({ rows }: { rows: TradePullRow[] }) {
  const router = useRouter();
  const [selection, setSelection] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const total = rows.reduce((sum, row) => sum + row.quantity, 0);
  const pulled = rows.reduce((sum, row) => sum + row.pulled, 0);
  return <div className="space-y-3">
    <p role="status" className="text-sm" aria-live="polite">
      <strong>{pulled} of {total}</strong> {total === 1 ? "copy" : "copies"} pulled
      {pulled === total && total > 0 ? " · Everything is found. Confirm the exchange on each trade." : ""}
    </p>
    {error ? <p role="alert" className="text-sm text-red-300">{error}</p> : null}
    <PullWorkspace rows={rows} selection={selection} onSelection={setSelection} disabled={pending} label="Trade pull list"
      onPulled={(row, quantity) => startTransition(async () => {
        const result = await setTradeLinePulled(row.id, quantity);
        setError(result.error ?? "");
        router.refresh();
      })} />
  </div>;
}
