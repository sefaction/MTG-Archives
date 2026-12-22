import Link from "next/link";
import { notFound } from "next/navigation";
import { Nav } from "./Nav";
import { TradePullList, TradePutBackList } from "./TradePullList";
import { filterButtonClass } from "./filterStyles";
import { requireLogin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readTradePull } from "@/lib/trade-pull";

/** One accepted trade's pull list, or every accepted trade's when tradeId is omitted. */
export async function TradePullPage({ tradeId }: { tradeId?: string }) {
  const user = await requireLogin();
  const { trades, rows, ended, putBackLocations } = await readTradePull(prisma, user, tradeId);
  if (tradeId && !trades.length) notFound();
  const single = tradeId ? trades[0] : undefined;
  return <main className="inventory-pilot space-y-4 p-4 sm:p-8">
    <Nav />
    <div className="inventory-page-heading">
      <div>
        <h1 className="text-3xl font-bold">{single ? `Pull cards for your trade with ${single.partner}` : "Pull cards for accepted trades"}</h1>
        <p className="text-sm text-[var(--app-muted)]">
          Cards you are giving, in storage order. Marking a card pulled moves it to Trade outgoing until the
          trade is done; unmark it to put it back. Confirm the exchange on the trade once both sides have their cards.
        </p>
      </div>
      <Link className="inventory-add-action" href="/trades?view=active">Active trades</Link>
    </div>
    {ended.length ? <TradePutBackList rows={ended} locations={putBackLocations} /> : null}
    {!user.playerId ? <p role="status">Link your account to an inventory owner to pull trade cards.</p>
      : !trades.length ? <p role="status" className="rounded border border-zinc-800 p-4">No accepted trades are waiting for an exchange.</p>
      : <>
        {!single ? <ul aria-label="Accepted trades" className="flex flex-wrap gap-2 text-sm">
          {trades.map(trade => <li key={trade.id}>
            <Link className={filterButtonClass} href={`/trades/${trade.id}/pull`}>
              With {trade.partner} · {rows.filter(row => row.tradeId === trade.id).reduce((n, row) => n + row.quantity, 0)} cards
              {trade.committed ? " · you confirmed" : ""}
            </Link>
          </li>)}
        </ul> : null}
        {trades.some(trade => trade.decks.length) ? <section aria-label="Whole decks" className="rounded border border-zinc-800 p-3 text-sm">
          <h2 className="font-semibold">Whole decks</h2>
          <p className="text-[var(--app-muted)]">Hand over these decks as they are.</p>
          <ul className="mt-1 list-disc pl-5">
            {trades.flatMap(trade => trade.decks.map((deck, index) =>
              <li key={`${trade.id}-${index}`}>{deck}{single ? "" : ` · trade with ${trade.partner}`}</li>))}
          </ul>
        </section> : null}
        {rows.length ? <TradePullList rows={rows} />
          : <p role="status" className="rounded border border-zinc-800 p-4">You are not giving any single cards in {single ? "this trade" : "these trades"}.</p>}
      </>}
  </main>;
}
