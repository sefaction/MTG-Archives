import Link from "next/link";
import type { ReactNode } from "react";
import { TradeStatus } from "@prisma/client";
import { TradeHistoryControls } from "./TradeHistoryControls";
import type { listPageInfo } from "@/lib/list-browse";
import { readTradeHistory, terminalTradeStatuses, tradeHistorySortOptions, tradeSort, type TradeBrowseParams } from "@/lib/trade-browse";
import { tradeStatusLabel } from "@/lib/trade-labels";

// History describes exchanges, so keep its two fields visible together instead
// of offering Inventory's printing filters for a whole trade.
export function TradeHistoryWorkspace({ params, page, children }: {
  params: TradeBrowseParams;
  page: ReturnType<typeof listPageInfo>;
  children: ReactNode;
}) {
  if (params.view !== "history") return children;

  const { query, status } = readTradeHistory(params);
  return (
    <TradeHistoryControls path="/trades" keep={{}} query={query} placeholder="Partner, message or trade ID"
      choices={[{ name: "historyStatus", label: "History status", all: "All finished trades", value: status ?? "",
        options: terminalTradeStatuses.filter(value => value !== TradeStatus.CANCELED)
          .map(value => ({ value, label: tradeStatusLabel(value) })) }]}
      order={tradeSort(params, tradeHistorySortOptions)} sortOptions={tradeHistorySortOptions}
      exportPath="/api/trades/history/export" page={page}
      empty="No finished trades yet. Completed, declined and withdrawn trades appear here."
      extra={<Link href="/inventory/handoffs" className="text-sm underline">Gifts and traded-away cards · including people outside Archive</Link>}>
      {children}
    </TradeHistoryControls>
  );
}
