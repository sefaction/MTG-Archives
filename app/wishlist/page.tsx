import { listPageSize } from "@/lib/list-browse";
import { formatMoney } from "@/lib/format-money";
export const dynamic = "force-dynamic";

import Link from "next/link";
import { Nav } from "@/components/Nav";
import { MatchRequestForm } from "@/components/MatchRequestForm";
import { matchDirection } from "@/lib/owner-wish-category-fields";
import { TRADE_PREFILL_LIMIT, tradePrefillParam } from "@/lib/trade-prefill";
import { WishlistSearchAdd } from "@/components/WishlistSearchAdd";
import { WishlistTable } from "@/components/WishlistTable";
import { WishCategoryTable } from "@/components/WishCategoryTable";
import { WishlistFilterFields } from "@/components/WishlistFilterFields";
import { InventoryWorkspace } from "@/components/InventoryWorkspace";
import { InventoryAdvancedSearch } from "@/components/InventoryAdvancedSearch";
import { normalizeCollectionCardSize } from "@/components/cardGrid";
import { requireLogin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { listExportHref } from "@/lib/list-csv";
import { filterWishlistGroups, wishlistAvailability } from "@/lib/wishlist-filter";
import { InventoryQuickCardNameSearch } from "@/components/InventoryQuickCardNameSearch";
import { orderedWishes, ownerWishlistPage } from "@/lib/owner-wishlist-sort";
import { wishlistUndoConflict } from "@/lib/wishlist-bulk";
import { getWishlistView } from "@/lib/wishlist";
import { getOwnerCategoryWishes } from "@/lib/owner-wish-categories";
import { countActiveCollectorWishes } from "@/lib/active-collector-wishes";
import {
  OWNER_WISHLIST_TABS,
  WISHLIST_PRESERVED_PARAMS,
  flatWishlistParams,
  hasWishlistFilters,
  hrefWithout,
  ownerWishlistHref,
  ownerWishlistReason,
  wishlistFilterChips,
  type WishlistParams,
} from "@/lib/wishlist-browse";
import { cn, filterButtonClass, filterPrimaryButtonClass } from "@/components/filterStyles";

const SET_FILTER_CAPABILITIES = {
  showLocationFilter: false, showVisibilityFilter: false, showSourceFilter: false, showInventoryScopeFilter: false,
  showOwnerFilter: false, showOwnerScopeControls: false, showScryfallQuery: false,
};

function EmptyResult({ filtered, clearHref, emptyText }: { filtered: boolean; clearHref: string; emptyText: string }) {
  return <div role="status" className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 text-sm">
    <h2 className="font-semibold">{filtered ? "No wishes match these filters" : emptyText}</h2>
    {filtered ? <a className="mt-3 inline-flex text-sky-300 underline" href={clearHref}>Clear filters</a> : null}
  </div>;
}

export default async function WishlistPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireLogin();
  const raw = flatWishlistParams(await searchParams);
  const reason = ownerWishlistReason(raw);
  // Keep the chosen reason when the shared panel applies filters, and drop the
  // pre-December 2026 meaning of `tab` once it has become `reason`.
  const params: WishlistParams = { ...raw, reason: reason === "combined" ? undefined : reason,
    tab: raw.tab === "manual" || raw.tab === "decks" ? undefined : raw.tab };
  const tab = OWNER_WISHLIST_TABS.find(option => option.value === reason)!;
  const clearHref = ownerWishlistHref(reason);
  const pageSize = listPageSize(params.pageSize, user.listPageSize ?? 25);
  const cardSize = normalizeCollectionCardSize(params.cardSize);
  const filtered = hasWishlistFilters(params);
  const chips = wishlistFilterChips("/wishlist", params);

  const navigation = <nav className="flex flex-wrap gap-2 rounded-lg border border-zinc-800 bg-zinc-950/40 p-1" aria-label="Wishlist reason">
    {OWNER_WISHLIST_TABS.map(option => (
      <Link key={option.value} href={ownerWishlistHref(option.value)} aria-current={reason === option.value ? "page" : undefined}
        className={cn("rounded-md px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-900 hover:text-zinc-100",
          reason === option.value && "bg-sky-950/60 font-semibold text-sky-100")}>
        {option.label}
      </Link>
    ))}
  </nav>;
  const heading = <>
    <Nav sectionNavigation={navigation} />
    <div className="inventory-page-heading">
      <div>
        <h1 className="text-3xl font-bold">Wishlist</h1>
        <p className="text-sm text-[var(--app-muted)]">{tab.label}</p>
      </div>
      {reason === "combined" || reason === "manual" ? <a className="inventory-add-action" href="#add-wish">Add a card</a>
        : reason === "sets" ? <a className="inventory-add-action" href="/collector">Open Collector</a>
        : reason === "members" ? <a className="inventory-add-action" href="/trades?view=wishlist">Trade desk</a>
        : reason === "decks" ? <a className="inventory-add-action" href="/wishlist?reason=matches&direction=want">Find spare copies from members</a> : null}
    </div>
  </>;

  if (reason === "members" || reason === "sets" || reason === "matches") {
    const result = await getOwnerCategoryWishes(prisma, user, reason, params, pageSize);
    const allSaved = params.saved === "all";
    const direction = matchDirection(params.direction);
    const matchClear = `/wishlist?${new URLSearchParams({ reason: "matches", direction })}`;
    const chosenMember = reason === "matches" ? result.members.find(member => member.name === params.member) : undefined;
    const emptyText = reason === "members" ? "No open member wishes."
      : reason === "matches" ? (direction === "have" ? "No shared wishes or direct requests match your available cards."
        : "No other member has a matching copy available in public inventory.")
      : allSaved ? "No saved Set Completion wishes." : "No missing Set Completion wishes.";
    return (
      <main className="inventory-pilot space-y-4 p-4 sm:p-8">
        {heading}
        <InventoryWorkspace cardName={params.cardName ?? ""}>
          <InventoryQuickCardNameSearch actionPath="/wishlist" params={params}
            suggestionNames={result.names} />
          <InventoryAdvancedSearch key={JSON.stringify(params)} actionPath="/wishlist" params={params} displayMode="exact"
            capabilities={{ ...SET_FILTER_CAPABILITIES, showLanguageFilter: false }} suggestionsEndpoint={null}
            setOptions={result.setOptions} clearHref={reason === "matches" ? matchClear : clearHref}
            title="Wishlist filters" heading="Filter wishlist" collectionLabel="Wishlist"
            collectionFields={<WishlistFilterFields params={params} quantities={false} sources={false}
              members={reason === "matches" ? result.members.map(member => member.name) : undefined} />}
            extraChips={chips} preserveParams={[...WISHLIST_PRESERVED_PARAMS, "saved", "direction"]} priceLabel="Price" />
          {reason === "matches" ? <div className="space-y-2">
            <nav aria-label="Match direction" className="flex flex-wrap gap-2">
              {(["want", "have"] as const).map(value => (
                <Link key={value} href={`/wishlist?${new URLSearchParams({ reason: "matches", direction: value })}`}
                  aria-current={direction === value ? "page" : undefined}
                  className={direction === value ? filterPrimaryButtonClass : filterButtonClass}>
                  {value === "want" ? "Cards I want" : "Cards others want"}
                </Link>
              ))}
            </nav>
            <p className="text-sm text-[var(--app-muted)]">
              {direction === "have"
                ? "Your inventory matched against shared wishes and requests sent to you. Only you see your private copies here."
                : "All four wishlist categories matched against other members’ public inventory."}
              {" "}Copies in decks or reserved for trades are excluded.
              {" "}Deck needs show only what the requester still needs after using their available copies.
            </p>
          </div> : null}
          <div className="inventory-results">
            {reason === "matches" ? <p className="inventory-result-summary">
              {result.totalMatchingCount.toLocaleString()} {result.totalMatchingCount === 1 ? "match" : "matches"}
              {" "}from {result.members.length.toLocaleString()} {result.members.length === 1 ? "member" : "members"}
              {" "}· Rows can share copies across reasons, so do not add them up as separate stock.
            </p> : <p className="inventory-result-summary">
              {result.totalMatchingCount.toLocaleString()} {result.totalMatchingCount === 1 ? "wish" : "wishes"} ·{" "}
              {result.totalMatchingCards.toLocaleString()} wanted {result.totalMatchingCards === 1 ? "copy" : "copies"}
              {reason === "members" ? " · Quantities are tracked apart from manual wishes and deck needs." : null}
            </p>}
            {result.totalMatchingCount > 0 ? <p className="text-sm">
              <a download href={listExportHref("/api/wishlist/category/export", { ...params, reason, page: undefined })} className="underline">Export filtered CSV</a>
            </p> : null}
            {reason === "matches" && direction === "want" && result.deckShortages.requests.length ? <div className="flex flex-wrap items-center gap-2 text-sm">
              <MatchRequestForm requests={result.deckShortages.requests} className={filterButtonClass}
                label={`Request every deck shortage (${result.deckShortages.copies} ${result.deckShortages.copies === 1 ? "copy" : "copies"} from ${result.deckShortages.members} ${result.deckShortages.members === 1 ? "member" : "members"})`}
                confirmMessage={`Ask ${result.deckShortages.members === 1 ? "1 member" : `${result.deckShortages.members} members`} for ${result.deckShortages.requests.length} ${result.deckShortages.requests.length === 1 ? "card" : "cards"} your decks are short? Each card is asked of the member with the most spare copies.`} />
            </div> : null}
            {reason === "matches" && result.totalMatchingCount > 0 ? <div className="flex flex-wrap items-center gap-2 text-sm">
              {chosenMember?.playerId ? <>
                {direction === "want" ? result.requestable.length ? <MatchRequestForm requests={result.requestable} className={filterPrimaryButtonClass}
                  label={`Request all ${result.requestable.length} from ${chosenMember.name}`}
                  confirmMessage={`Ask ${chosenMember.name} for ${result.requestable.length} ${result.requestable.length === 1 ? "card" : "cards"}? They will see them as member wishes.`} />
                  : <span className="text-[var(--app-muted)]">Every match from {chosenMember.name} is already requested.</span> : null}
                <Link className={direction === "want" ? filterButtonClass : filterPrimaryButtonClass}
                  href={`/trades?${new URLSearchParams({ receiverId: chosenMember.playerId,
                    [direction === "want" ? "request" : "offer"]: tradePrefillParam(result.tradeLines) })}`}>
                  {direction === "want" ? `Start a trade for ${Math.min(result.tradeLines.length, TRADE_PREFILL_LIMIT)} from ${chosenMember.name}`
                    : `Offer ${Math.min(result.tradeLines.length, TRADE_PREFILL_LIMIT)} in a trade to ${chosenMember.name}`}
                </Link>
                {result.tradeLines.length > TRADE_PREFILL_LIMIT ? <span className="text-[var(--app-muted)]">
                  A trade starts with the first {TRADE_PREFILL_LIMIT} matches; add more on the trade desk.</span> : null}
              </> : <span className="text-[var(--app-muted)]">
                {chosenMember ? `${chosenMember.name} has no linked inventory, so a trade is not available.`
                  : direction === "want" ? "Filter by member to request or trade for all of their matches at once."
                  : "Filter by member to offer all of your matching cards in one trade."}</span>}
            </div> : null}
            {reason === "sets" ? <p className="text-sm text-[var(--app-muted)]">
              {allSaved ? "Showing every saved Set Completion target, including ones you already own. "
                : "Saved wishes appear while you need a matching copy. "}
              <Link className="underline" href={allSaved ? hrefWithout("/wishlist", params, ["saved"])
                : `/wishlist?${new URLSearchParams({ ...Object.fromEntries(Object.entries(params).filter(([key, value]) => value && key !== "page")) as Record<string, string>, saved: "all" })}`}>
                {allSaved ? "Show missing wishes" : "Manage all saved wishes"}
              </Link>
            </p> : null}
            {result.totalMatchingCount === 0 ? <EmptyResult filtered={filtered} clearHref={reason === "matches" ? matchClear : clearHref}
              emptyText={emptyText} /> : null}
            <WishCategoryTable category={reason} label={reason === "matches" ? "Matching cards" : undefined} rows={result.rows} totalRows={result.totalMatchingCount}
              totalCards={result.totalMatchingCards} page={result.page} totalPages={result.totalPages} pageSize={pageSize}
              cardSize={cardSize} query={params} sortField={result.order.field} sortDirection={result.order.direction} />
          </div>
        </InventoryWorkspace>
      </main>
    );
  }

  const [view, removal, memberCount, setCount] = await Promise.all([
    getWishlistView(prisma, user.id, user.playerId, reason),
    prisma.$queryRaw<{ token: string; count: number; remainingMs: number }[]>`
      SELECT token, jsonb_array_length(items) AS count,
        (1000 * extract(epoch FROM ("expiresAt" - clock_timestamp())))::integer AS "remainingMs"
      FROM "WishlistRemoval" WHERE "ownerUserId" = ${user.id} AND "expiresAt" > clock_timestamp()`,
    reason === "combined" ? prisma.tradeWishlistItem.count({ where: { ownerUserId: user.id, status: "OPEN" } }) : 0,
    reason === "combined" ? countActiveCollectorWishes(prisma, user.id) : 0,
  ]);

  // Reuse this request's owner-scoped projection for autocomplete. Keep the
  // other filters active when replacing an existing card-name search.
  const searchGroups = filterWishlistGroups(view.groups, { ...params, cardName: undefined });
  const suggestionNames = [...new Set(searchGroups.map(group => group.card.name))].sort((a, b) => a.localeCompare(b));
  const matching = params.cardName ? filterWishlistGroups(searchGroups, { cardName: params.cardName }) : searchGroups;
  const groups = orderedWishes(matching, params.sort, params.sortDir);
  const { page, pageGroups } = ownerWishlistPage(groups, params.page, pageSize);
  const totals = groups.reduce((sum, group) => ({ need: sum.need + group.needQuantity, ready: sum.ready + group.readyQuantity,
    get: sum.get + group.getQuantity, cost: group.estimatedGetCost == null ? sum.cost : (sum.cost ?? 0) + group.estimatedGetCost }),
  { need: 0, ready: 0, get: 0, cost: null as number | null });
  const setOptions = [...new Map(view.groups.map(group => [group.card.setCode.toLowerCase(),
    `${group.card.setCode.toUpperCase()} — ${group.card.setName || group.card.setCode.toUpperCase()}`])).entries()]
    .map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
  const query = { ...params, availability: wishlistAvailability(params) === "all" ? undefined : wishlistAvailability(params), tab: undefined };

  return (
    <main className="inventory-pilot space-y-4 p-4 sm:p-8">
      {params.undo === "restored" && <p role="status">Wishlist removal undone.</p>}
      {params.undo === "conflict" && <p role="alert">{wishlistUndoConflict}</p>}
      {params.undo === "expired" && <p role="status">This removal is no longer available to undo.</p>}
      {heading}
      <InventoryWorkspace cardName={params.cardName ?? ""}>
        <InventoryQuickCardNameSearch actionPath="/wishlist" params={params} suggestionNames={suggestionNames} />
        <InventoryAdvancedSearch key={JSON.stringify(params)} actionPath="/wishlist" params={params} displayMode="exact"
          capabilities={SET_FILTER_CAPABILITIES} suggestionsEndpoint={null} setOptions={setOptions}
          typeOptions={[...new Set(view.groups.flatMap(group => String(group.card.typeLine ?? "").split(/[\s—-]+/)).filter(word => word.length > 2))].sort()}
          clearHref={clearHref} title="Wishlist filters" heading="Filter wishlist" collectionLabel="Wishlist"
          collectionFields={<WishlistFilterFields params={params} />} extraChips={chips}
          preserveParams={WISHLIST_PRESERVED_PARAMS} priceLabel="Estimated price" />
        <div className="inventory-results">
          <p className="inventory-result-summary">
            {groups.length.toLocaleString()} {groups.length === 1 ? "wish" : "wishes"} · Need {totals.need.toLocaleString()} ·
            Ready {totals.ready.toLocaleString()} · Get {totals.get.toLocaleString()} · Estimated cost to get {formatMoney(totals.cost)}
            {" · "}<a download href={listExportHref("/api/wishlist/export", query)} className="underline">Export filtered CSV</a>
          </p>
          <details className="text-sm text-[var(--app-muted)]">
            <summary className="cursor-pointer">How quantities work</summary>
            <p className="mt-1">
              <b>Need</b> is every open request. <b>Ready</b> is the uncommitted inventory that can fill deck needs now.
              {" "}<b>Get</b> is what remains; manual requests always stay in Get until completed.
            </p>
          </details>
          {reason === "combined" && (memberCount > 0 || setCount > 0) ? <p className="text-sm text-[var(--app-muted)]">
            Also wanted:{" "}
            {memberCount > 0 ? <Link className="underline" href={ownerWishlistHref("members")}>{memberCount.toLocaleString()} from members</Link> : null}
            {memberCount > 0 && setCount > 0 ? " · " : null}
            {setCount > 0 ? <Link className="underline" href={ownerWishlistHref("sets")}>{setCount.toLocaleString()} for Set Completion</Link> : null}
          </p> : null}
          {groups.length === 0 ? <EmptyResult filtered={filtered} clearHref={clearHref}
            emptyText={reason === "decks" ? "No deck needs." : "No wishes yet."} /> : null}
          <WishlistTable
            groups={pageGroups}
            key={JSON.stringify([user.id, reason, Object.entries(query).filter(([name]) =>
              !["page", "pageSize", "sort", "sortDir", "browse", "cardSize", "viewMode", "reason"].includes(name)).sort()])}
            lastRemoval={removal[0]}
            totalRows={groups.length}
            totalCards={totals.need}
            page={page}
            pageSize={pageSize}
            cardSize={cardSize}
            query={query}
          />
        </div>
      </InventoryWorkspace>
      {reason !== "decks" && <div id="add-wish"><WishlistSearchAdd /></div>}
    </main>
  );
}
