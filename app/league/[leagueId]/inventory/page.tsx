import Link from "next/link";
import { notFound } from "next/navigation";
import { requireLogin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { leagueInventoryScope } from "@/lib/league-inventory-scope";
import { readInventoryList } from "@/lib/inventory-list";
import { LeagueNav } from "@/components/league/LeagueNav";
import { InventoryWorkspace } from "@/components/InventoryWorkspace";
import { InventoryQuickCardNameSearch } from "@/components/InventoryQuickCardNameSearch";
import { InventoryAdvancedSearch } from "@/components/InventoryAdvancedSearch";
import { InventoryBrowser } from "@/components/InventoryBrowser";

export default async function LeagueInventoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ leagueId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { leagueId } = await params;
  const user = await requireLogin();
  const season = await leagueInventoryScope(leagueId, user.id);
  if (!season) notFound();
  const raw = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(raw))
    for (const item of Array.isArray(value) ? value : value ? [value] : [])
      query.append(key, item);
  query.set("leagueId", leagueId);
  const [result, locations] = await Promise.all([
    readInventoryList(query, user, false, season),
    prisma.inventoryLocation.findMany({
      where: season.location,
      select: {
        id: true,
        name: true,
        ownerPlayer: { select: { displayName: true } },
      },
      orderBy: { name: "asc" },
    }),
  ]);
  const path = `/league/${leagueId}/inventory`,
    openings = `/league/${leagueId}/season?tab=openings`;
  const suggestions = `/api/inventory/filter-suggestions?leagueId=${leagueId}`;
  const displayMode = raw.displayMode === "grouped" ? "grouped" : "exact";
  const players = season.members.flatMap((m) =>
    m.user.playerId ? [{ id: m.user.playerId, name: m.user.displayName }] : [],
  );
  query.delete("page");
  return (
    <main className="inventory-pilot space-y-4 p-4 sm:p-8">
      <LeagueNav name={season.name} leagueId={leagueId} active="inventory" seasonInventory />
      <header className="inventory-page-heading">
        <div>
          <h1 className="text-3xl font-bold">League inventory</h1>
          <Link className="text-sm underline" href={`/league/${leagueId}`}>
            {season.name}
          </Link>
        </div>
        <Link className="inventory-add-action" href={openings}>
          Record opening
        </Link>
      </header>
      <InventoryWorkspace cardName={String(raw.cardName ?? "")}>
        <InventoryQuickCardNameSearch
          actionPath={path}
          params={raw}
          suggestionsEndpoint={suggestions}
        />
        <InventoryAdvancedSearch
          actionPath={path}
          params={raw}
          displayMode={displayMode}
          capabilities={{
            showOwnerFilter: true,
            showOwnerScopeControls: false,
            showVisibilityFilter: false,
            showInventoryScopeFilter: false,
          }}
          players={players.map((p) => ({ value: p.id, label: p.name }))}
          ownerAllLabel="All League players"
          locations={locations.map((l) => ({
            value: l.id,
            label: `${l.ownerPlayer?.displayName} · ${l.name}`,
          }))}
          includeUnassignedLocationOption={false}
          clearHref={path}
          suggestionsEndpoint={suggestions}
          scryfallQueryError={result.filterError}
        />
        <section className="inventory-results">
          <p className="inventory-result-summary">
            {result.totalMatchingCount} {result.totalMatchingCount === 1 ? "result" : "results"} · {result.totalMatchingCards} {result.totalMatchingCards === 1 ? "physical copy" : "physical copies"}
          </p>
          <div className="flex flex-wrap gap-3 text-sm">
            <Link className="underline" href={path}>
              Season pool
            </Link>
            {user.playerId && (
              <Link
                className="underline"
                href={`${path}?ownerId=${user.playerId}`}
              >
                My League inventory
              </Link>
            )}
          </div>
          {!result.rows.length && (
            <p role="status">
              No League cards match this view.{" "}
              <Link className="underline" href={path}>
                Clear filters
              </Link>
            </p>
          )}
          <InventoryBrowser
            collectionPilot
            uiMode="public-readonly"
            rows={result.rows}
            players={players}
            locations={[]}
            cardLabels={{}}
            isAdmin={false}
            displayMode={displayMode}
            totalMatchingCount={result.totalMatchingCount}
            totalMatchingCards={result.totalMatchingCards}
            currentPage={result.page}
            totalPages={result.totalPages}
            hasPreviousPage={result.page > 1}
            hasNextPage={result.hasNextPage}
            pageHrefBase={query.toString()}
            sortActionPath={path}
            infiniteApiPath="/api/inventory/list"
            initialPageSize={result.pageSize}
            initialBrowsingMode={
              raw.browse === "infinite" ? "infinite" : "paginated"
            }
            initialSortField={result.sortField}
            initialSortDirection={
              result.sortDirection === "desc" ? "desc" : "asc"
            }
          />
        </section>
      </InventoryWorkspace>
    </main>
  );
}
