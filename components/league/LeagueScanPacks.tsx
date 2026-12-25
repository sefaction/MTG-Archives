"use client";

import { useEffect, useRef, useState } from "react";
import { seasonAction } from "@/app/league/[leagueId]/season/actions";
import type { LeagueScanContext } from "@/lib/league-scan-context";
import { leagueMonthName } from "@/lib/league-months";
import { filterSelectClass } from "../filterStyles";

/** On the normal Scan page: which month's packs these League cards are. */
export function LeagueScanPacks({ context, batchId }: { context: LeagueScanContext; batchId: string }) {
  const [month, setMonth] = useState(context.month);
  const [error, setError] = useState("");
  const [savedChoice, setSavedChoice] = useState("");
  const saved = savedChoice === `${batchId}:${month}`;
  const latest = useRef(0);
  const { leagueId, canChange } = context;
  // The batch does not exist until scanning starts, so the choice is saved with it.
  useEffect(() => {
    if (!batchId || !canChange) return;
    const request = ++latest.current;
    const form = new FormData();
    for (const [key, value] of Object.entries({ leagueId, action: "linkScan", batchId, gameMonth: String(month) }))
      form.set(key, value);
    seasonAction(null, form)
      .then((result) => {
        if (request !== latest.current) return;
        setError(result.error ?? "");
        setSavedChoice(result.error ? "" : `${batchId}:${month}`);
      })
      .catch(() => { if (request === latest.current) setError("The month was not saved. Choose it again."); });
  }, [batchId, canChange, leagueId, month]);
  const packs = `/league/${leagueId}/season?tab=openings&month=${month}&player=${context.memberId}`;
  return (
    <section aria-label="League packs" className="app-panel space-y-1 p-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex flex-wrap items-center gap-2 font-semibold">
          {context.leagueName} packs for the
          {canChange ? (
            <select className={filterSelectClass} value={month} onChange={(event) => setMonth(Number(event.target.value))}>
              {context.openMonths.map((value) => (
                <option key={value} value={value}>{leagueMonthName(value)} game</option>
              ))}
            </select>
          ) : <span>{leagueMonthName(month)} game</span>}
        </label>
        <a className="text-sm underline" href={packs}>Back to League packs</a>
        {saved && <span role="status" className="text-sm">Month saved</span>}
      </div>
      <p className="text-sm">Scan, review and choose Add to Inventory as usual. The cards then appear in League inventory, ready to trade.</p>
      {error && <p role="alert" className="text-sm">{error}</p>}
    </section>
  );
}
