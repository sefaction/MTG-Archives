import { readTradeHoldingNotices } from "@/lib/trade-holding-notices";
import { prisma } from "@/lib/prisma";

const cards = (n: number) => `${n} ${n === 1 ? "card" : "cards"}`;

/**
 * Small links to the trade holding locations (#1401), shown only while they
 * hold something. Plain anchors: Trades navigations are full page loads (#1400).
 */
export async function TradeHoldingNotices({ playerId }: { playerId: string | null | undefined }) {
  const notices = await readTradeHoldingNotices(prisma, playerId);
  if (!notices.received && !notices.putBack) return null;
  return <div aria-label="Trade cards to put away" className="flex flex-wrap gap-2 text-sm">
    {notices.received && notices.receivedLocationId ? <a className="rounded border border-emerald-800 px-3 py-1 text-emerald-200 underline-offset-2 hover:underline"
      href={`/inventory?locationId=${encodeURIComponent(notices.receivedLocationId)}`}>
      {cards(notices.received)} received in trades to put away</a> : null}
    {notices.putBack ? <a className="rounded border border-amber-700 px-3 py-1 text-amber-200 underline-offset-2 hover:underline"
      href="/trades/pull">{cards(notices.putBack)} to put back from ended trades</a> : null}
  </div>;
}
