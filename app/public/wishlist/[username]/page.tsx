import { unstable_noStore as noStore } from "next/cache";
import { notFound } from "next/navigation";
import Link from "next/link";
import { InventoryBrowser } from "@/components/InventoryBrowser";
import { InventoryWorkspace } from "@/components/InventoryWorkspace";
import { InventoryQuickCardNameSearch } from "@/components/InventoryQuickCardNameSearch";
import { PublicWishlistCategoryFilter } from "@/components/PublicWishlistCategoryFilter";
import { PublicNav } from "@/components/PublicNav";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { publicWishlistPageUsername, publicWishlistLink } from "@/lib/public-inventory-link";
import { publicWishlistCategories } from "@/lib/public-wishlist";
import { getPublicWishlistBrowse } from "@/lib/public-wishlist-browser";
import { InventoryAdvancedSearch } from "@/components/InventoryAdvancedSearch";
import { flatWishlistParams, hasWishlistFilters } from "@/lib/wishlist-browse";

export const dynamic = "force-dynamic";

export default async function PublicWishlistPage({ params, searchParams }: {
  params: Promise<{ username: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  noStore();
  const [{ username }, raw, viewer] = await Promise.all([params, searchParams, getCurrentUser()]);
  const wishlist = await getPublicWishlistBrowse(prisma, publicWishlistPageUsername(username), raw, viewer?.preferredPriceProvider);
  if (!wishlist) notFound();
  const actionPath = publicWishlistLink(wishlist.username), apiBase = `/api${actionPath}`;
  // Filters ride along in paging, sorting and infinite-scroll links.
  const flat = flatWishlistParams(raw);
  const browseParams: Record<string, string> = { ...Object.fromEntries(Object.entries(flat).filter(([, value]) => value) as [string, string][]),
    ...Object.fromEntries(Object.entries(wishlist.params).map(([key, value]) => [key, String(value)])) };
  const query = new URLSearchParams(browseParams); query.delete("page");
  const clear = new URLSearchParams(Object.fromEntries(Object.entries(wishlist.params).map(([key, value]) => [key, String(value)])));
  clear.delete("page"); clear.delete("cardName"); if (wishlist.params.category) clear.set("category", wishlist.params.category); else clear.delete("category");
  const clearHref = `${actionPath}?${clear}`;
  const filtered = hasWishlistFilters(flat);
  // A signed-in member with stock can jump to their own copies that fill these wishes.
  const fillHrefBase = viewer?.playerId && !viewer.forcePasswordChange && viewer.username !== wishlist.username
    ? `/wishlist?${new URLSearchParams({ reason: "matches", direction: "have", member: wishlist.username })}` : undefined;
  return <main className="inventory-pilot min-w-0 space-y-4 p-4 sm:p-8">
    <PublicNav />
    <header className="inventory-page-heading">
      <h1 className="break-words">{wishlist.username}&apos;s public Wishlist</h1>
      {fillHrefBase ? <Link className="inventory-add-action" href={fillHrefBase}>See which of my cards {wishlist.username} wants</Link> : null}
    </header>
    {wishlist.categories.length === 0 ? <p>No Wishlist categories are shared.</p> : <InventoryWorkspace cardName={wishlist.params.cardName}>
      <PublicWishlistCategoryFilter actionPath={actionPath} query={query.toString()} category={wishlist.params.category}
        categories={publicWishlistCategories.filter(category => wishlist.categories.includes(category.value))
          .map(category => ({ value: category.value, label: category.label, count: wishlist.categoryCounts[category.value] ?? 0 }))} />
      <InventoryQuickCardNameSearch actionPath={actionPath} suggestionsEndpoint={`${apiBase}/filter-suggestions`} params={browseParams} />
      <InventoryAdvancedSearch key={JSON.stringify(browseParams)} actionPath={actionPath} params={browseParams} displayMode="exact" isPublic
        capabilities={{ showLocationFilter: false, showVisibilityFilter: false, showSourceFilter: false, showAddedFilter: false, showInventoryScopeFilter: false,
          showOwnerFilter: false, showOwnerScopeControls: false, showScryfallQuery: false, showLanguageFilter: false,
          showPriceFilter: wishlist.showPricing }}
        suggestionsEndpoint={null} setOptions={wishlist.setOptions} clearHref={clearHref} title="Wishlist filters"
        heading="Filter wishlist" collectionLabel="Price" priceLabel="Price" preserveParams={["category", "viewMode", "cardSize"]} />
      <div className="inventory-results">
        <p className="inventory-result-summary">{wishlist.totalMatchingCount.toLocaleString()} {wishlist.totalMatchingCount === 1 ? "wish" : "wishes"} · {wishlist.totalMatchingCards.toLocaleString()} requested {wishlist.totalMatchingCards === 1 ? "copy" : "copies"}</p>
        {!wishlist.rows.length ? <div className="rounded border border-zinc-800 p-4 text-zinc-400">
          <p>{filtered ? "No wishes match these filters." : "No wishes in this category."}</p>{filtered ? <Link href={clearHref} className="mt-2 inline-block underline">Clear filters</Link> : null}
        </div> : null}
        <InventoryBrowser collectionPilot rows={wishlist.rows} players={[]} locations={[]} cardLabels={{}} isAdmin={false}
          uiMode="public-readonly" collectionKind="wishlist" displayMode="exact" showPricing={wishlist.showPricing}
          totalMatchingCount={wishlist.totalMatchingCount} totalMatchingCards={wishlist.totalMatchingCards}
          currentPage={wishlist.page} totalPages={wishlist.totalPages} hasNextPage={wishlist.hasNextPage} hasPreviousPage={wishlist.page > 1}
          pageHrefBase={query.toString()} sortActionPath={actionPath} infiniteApiPath={`${apiBase}/list`}
          initialPageSize={wishlist.params.pageSize} initialBrowsingMode={wishlist.params.browse}
          initialSortField={wishlist.params.sort} initialSortDirection={wishlist.params.sortDir} fillHrefBase={fillHrefBase} />
      </div>
    </InventoryWorkspace>}
  </main>;
}
