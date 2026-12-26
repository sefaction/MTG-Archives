import type { ReactNode } from "react";
import { FilterChipBar } from "./InventoryAdvancedSearch";
import { InventorySortControl } from "./InventorySortControl";
import { InventoryWorkspace } from "./InventoryWorkspace";
import { ServerListPagination } from "./ServerListPagination";
import { BrowseSubmitButton } from "./feedback/BrowseSubmitButton";
import { cn, filterButtonClass, filterInputClass, filterPrimaryButtonClass, filterSelectClass } from "./filterStyles";
import { listExportHref } from "@/lib/list-csv";
import type { listPageInfo } from "@/lib/list-browse";
import { hrefWithout } from "@/lib/wishlist-browse";

type Choice = { name: string; label: string; all: string; value: string; options: readonly { value: string; label: string }[] };

/** Search, filters, sorting and export for finished trades; Trades and League trades share it. */
export function TradeHistoryControls({ path, keep, query, placeholder, choices, order, sortOptions, exportPath, page, empty, extra, children }: {
  path: string;
  /** Address values that must survive every search, sort and page change. */
  keep: Record<string, string>;
  query: string;
  placeholder: string;
  choices: readonly Choice[];
  order: { sort: string; sortDir: "asc" | "desc" };
  sortOptions: readonly { value: string; label: string }[];
  exportPath: string;
  page: ReturnType<typeof listPageInfo>;
  empty: string;
  extra?: ReactNode;
  children: ReactNode;
}) {
  const filters: Record<string, string> = { ...order, historyQ: query, ...Object.fromEntries(choices.map(choice => [choice.name, choice.value])) };
  const browse: Record<string, string> = { ...keep, ...filters, view: "history", pageSize: String(page.pageSize) };
  const clear = hrefWithout(path, browse, ["historyQ", ...choices.map(choice => choice.name)]);
  const chips = [
    ...(query ? [{ key: "historyQ", label: "Search", value: query, href: hrefWithout(path, browse, ["historyQ"]) }] : []),
    ...choices.filter(choice => choice.value).map(choice => ({ key: choice.name, label: choice.label,
      value: choice.options.find(option => option.value === choice.value)?.label ?? choice.value, href: hrefWithout(path, browse, [choice.name]) })),
  ];
  return (
    <InventoryWorkspace cardName="">
      <form key={JSON.stringify(browse)} action={path} aria-label="Trade history controls"
        className="app-panel col-span-full flex min-w-0 flex-wrap items-end gap-3 p-4">
        {Object.entries({ ...keep, view: "history", pageSize: String(page.pageSize), ...order }).map(([name, value]) =>
          <input key={name} type="hidden" name={name} value={value} />)}
        <label className="min-w-full flex-1 text-sm sm:min-w-0">Search trade history
          <input type="search" name="historyQ" defaultValue={query} maxLength={200} placeholder={placeholder} className={cn(filterInputClass, "mt-1 w-full")} />
        </label>
        {choices.map(choice => <label key={choice.name} className="min-w-0 max-w-full text-sm">{choice.label}
          <select name={choice.name} defaultValue={choice.value} className={cn(filterSelectClass, "mt-1 block max-w-full")}>
            <option value="">{choice.all}</option>
            {choice.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>)}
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
          <InventorySortControl path={path} label="Sort trades by" query={new URLSearchParams(browse).toString()}
            field={order.sort} direction={order.sortDir} options={sortOptions} />
          <a className={filterButtonClass} download href={listExportHref(exportPath, filters)}>Export filtered CSV</a>
          {extra}
        </div>
        <ServerListPagination rememberSize label="Trade history" page={page} query={browse} path={path} />
        {!page.total ? chips.length
          ? <p className="app-muted">No matching trade history. <a href={clear} className="underline">Clear the filters</a> to show more.</p>
          : <p className="app-muted">{empty}</p> : null}
        {children}
      </div>
    </InventoryWorkspace>
  );
}
