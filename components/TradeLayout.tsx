import type { ReactNode } from "react";
import { ViewerTime } from "./ViewerTime";
import { cn, filterPanelClass } from "./filterStyles";

/** Page pieces shared by Trades and League trades. */
export const tradeDeskGridClass =
  "grid items-start gap-3 xl:grid-cols-[minmax(15rem,0.85fr)_minmax(23rem,1.3fr)_minmax(15rem,0.85fr)]";

export function TradeSection({ title, summary, count, children, defaultOpen = false }: {
  title: string;
  summary?: string;
  count?: number;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <details open={defaultOpen} className={cn(filterPanelClass, "group space-y-3")}>
      <summary className="flex w-full cursor-pointer list-none flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="inline text-xl font-semibold">{title}</h2>
          {summary ? <span className="ml-3 text-sm text-zinc-400">{summary}</span> : null}
        </div>
        <span className="flex items-center gap-2 text-sm text-zinc-400">
          {typeof count === "number" ? <span className="rounded border border-zinc-800 px-2 py-1">{count}</span> : null}
          <span className="rounded border border-zinc-800 px-2 py-1 group-open:hidden">Open</span>
          <span className="hidden rounded border border-zinc-800 px-2 py-1 group-open:inline">Collapse</span>
        </span>
      </summary>
      <div className="pt-3">{children}</div>
    </details>
  );
}

/** One side of the Trade desk: a heading, a count and a scrolling list. */
export function TradeLane({ title, subtitle, count, children }: {
  title: string;
  subtitle: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/45">
      <header className="border-b border-zinc-800 bg-zinc-900/70 px-3 py-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold text-sky-100">{title}</h2>
          <span className="rounded-full border border-zinc-700 px-2 py-0.5 text-xs text-zinc-400">{count}</span>
        </div>
        <p className="mt-1 text-xs text-zinc-500">{subtitle}</p>
      </header>
      <div className="max-h-[42rem] space-y-2 overflow-y-auto p-2">{children}</div>
    </section>
  );
}

/** One trade in Active or History: partner, both sides and status, opening to its details. */
export function TradeRow({ id, open, partner, actionNeeded, proposedAt, note, left, right, status, children }: {
  id: string;
  open?: boolean;
  partner: string;
  actionNeeded: boolean;
  proposedAt: Date;
  /** Shown beside the date, such as the League month. */
  note?: string;
  left: string;
  right: string;
  status: string;
  children: ReactNode;
}) {
  return (
    <details open={open || undefined} id={`trade-${id}`} data-trade-id={id}
      className="group/trade overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950/40">
      <summary className="grid w-full cursor-pointer list-none items-center gap-3 p-3 transition-colors hover:bg-zinc-900/60 md:grid-cols-[minmax(12rem,0.8fr)_minmax(18rem,1.4fr)_auto]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="truncate font-semibold">{partner}</h3>
            {actionNeeded ? (
              <span className="shrink-0 rounded-full border border-amber-700 px-2 py-0.5 text-[11px] text-amber-200">
                Action needed
              </span>
            ) : null}
          </div>
          <p className="truncate text-xs text-zinc-500">
            {note ? `${note} · ` : null}<ViewerTime value={proposedAt} />
          </p>
        </div>
        <div className="grid min-w-0 grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm">
          <span className="truncate rounded bg-zinc-900 px-2 py-1 text-zinc-200">{left}</span>
          <span className="text-zinc-600">for</span>
          <span className="truncate rounded bg-zinc-900 px-2 py-1 text-zinc-200">{right}</span>
        </div>
        <div className="flex items-center justify-end gap-2">
          <span className="rounded-full border border-zinc-700 px-2 py-1 text-xs text-zinc-400">{status}</span>
          <span className="text-xs text-zinc-500 group-open/trade:hidden">Open</span>
          <span className="hidden text-xs text-zinc-500 group-open/trade:inline">Close</span>
        </div>
      </summary>
      <div className="space-y-3 border-t border-zinc-800 p-3">{children}</div>
    </details>
  );
}
