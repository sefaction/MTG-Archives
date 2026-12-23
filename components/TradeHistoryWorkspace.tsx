import Link from "next/link";
import type { ReactNode } from "react";
import { TradeStatus } from "@prisma/client";
import { FilterChipBar } from "./InventoryAdvancedSearch";
import { InventorySortControl } from "./InventorySortControl";
import { InventoryWorkspace } from "./InventoryWorkspace";
import { ServerListPagination } from "./ServerListPagination";
import { BrowseSubmitButton } from "./feedback/BrowseSubmitButton";
import { cn, filterButtonClass, filterInputClass, filterPrimaryButtonClass, filterSelectClass } from "./filterStyles";
import { listExportHref } from "@/lib/list-csv";
import type { listPageInfo } from "@/lib/list-browse";
import { readTradeHistory, terminalTradeStatuses, tradeHistorySortOptions, tradeSort, type TradeBrowseParams } from "@/lib/trade-browse";
import { tradeStatusLabel } from "@/lib/trade-labels";
import { hrefWithout } from "@/lib/wishlist-browse";

// History describes exchanges, so keep its two fields visible together instead
// of offering Inventory's printing filters for a whole trade.
export function TradeHistoryWorkspace({ params, page, children }: {
  params: TradeBrowseParams;
  page: ReturnType<typeof listPageInfo>;
  children: ReactNode;
}) {
  if (params.view !== "history") return children;

  const { query, status } = readTradeHistory(params);
  const order = tradeSort(params, tradeHistorySortOptions);
  const filters = { ...order, historyQ: query, historyStatus: status ?? "" };
  const browse = { ...filters, view: "history", pageSize: String(page.pageSize) };
  const clear = hrefWithout("/trades", browse, ["historyQ", "historyStatus"]);
  const chips = [
    ...(query ? [{ key: "historyQ", label: "Search", value: query, href: hrefWithout("/trades", browse, ["historyQ"]) }] : []),
    ...(status ? [{ key: "historyStatus", label: "Status", value: tradeStatusLabel(status), href: hrefWithout("/trades", browse, ["historyStatus"]) }] : []),
  ];
  return (
    <InventoryWorkspace cardName="">
      <form key={JSON.stringify(browse)} action="/trades" aria-label="Trade history controls"
        className="app-panel col-span-full flex min-w-0 flex-wrap items-end gap-3 p-4">
        <input type="hidden" name="view" value="history" />
        <input type="hidden" name="pageSize" value={page.pageSize} />
        <input type="hidden" name="sort" value={order.sort} />
        <input type="hidden" name="sortDir" value={order.sortDir} />
        <label className="min-w-full flex-1 text-sm sm:min-w-0">Search trade history
          <input type="search" name="historyQ" defaultValue={query} maxLength={200} placeholder="Partner, message or trade ID" className={cn(filterInputClass, "mt-1 w-full")} />
        </label>
        <label className="min-w-0 max-w-full text-sm">History status
          <select name="historyStatus" defaultValue={status ?? ""} className={cn(filterSelectClass, "mt-1 block max-w-full")}>
            <option value="">All finished trades</option>
            {terminalTradeStatuses.filter(value => value !== TradeStatus.CANCELED).map(value =>
              <option key={value} value={value}>{tradeStatusLabel(value)}</option>)}
          </select>
        </label>
        <BrowseSubmitButton className={filterPrimaryButtonClass} pendingLabel="Filtering history...">Filter history</BrowseSubmitButton>
      </form>
      {chips.length > 0 && (
        <div className="inventory-filter-summary flex min-w-0 flex-wrap items-center gap-2 rounded border border-zinc-800 p-2 [overflow-wrap:anywhere]">
          <FilterChipBar chips={chips} />
          <a className={filterButtonClass} href={clear}>Clear filters</a>
        </div>
      )}
      <div className="inventory-results space-y-3">
        <div className="inventory-view-toolbar flex flex-wrap items-center gap-2">
          <InventorySortControl path="/trades" label="Sort trades by" query={new URLSearchParams(browse).toString()}
            field={order.sort} direction={order.sortDir} options={tradeHistorySortOptions} />
          <a className={filterButtonClass} download href={listExportHref("/api/trades/history/export", filters)}>Export filtered CSV</a>
          <Link href="/inventory/handoffs" className="text-sm underline">Gifts and traded-away cards · including people outside Archive</Link>
        </div>
        <ServerListPagination rememberSize label="Trade history" page={page} query={browse} path="/trades" />
        {!page.total ? chips.length
          ? <p className="app-muted">No matching trade history. <a href={clear} className="underline">Clear the filters</a> to show more.</p>
          : <p className="app-muted">No finished trades yet. Completed, declined and withdrawn trades appear here.</p> : null}
        {children}
      </div>
    </InventoryWorkspace>
  );
}
