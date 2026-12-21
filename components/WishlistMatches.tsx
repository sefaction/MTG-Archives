import Link from "next/link";
import { filterNamedRows, listPage, pageList } from "@/lib/list-browse";
import { prisma } from "@/lib/prisma";
import { getWishlistMatches } from "@/lib/wishlist-matches";
import { InventoryQuickCardNameSearch } from "./InventoryQuickCardNameSearch";
import { ServerListPagination } from "./ServerListPagination";
import { filterButtonClass, filterPrimaryButtonClass } from "./filterStyles";

export async function WishlistMatches({ viewerId, params, pageSize }: {
  viewerId: string;
  params: Record<string, string | undefined>;
  pageSize: number;
}) {
  const direction = params.direction === "have" ? "have" : "want";
  const mine = direction === "have";
  const matches = await getWishlistMatches(prisma, viewerId, direction);
  const cardName = typeof params.cardName === "string" ? params.cardName.trim() : "";
  const query = { reason: "matches", direction, cardName, pageSize: String(pageSize) };
  const page = pageList(filterNamedRows(matches, cardName), listPage(params.page), pageSize);
  return (
    <section aria-labelledby="matches-heading" className="space-y-4">
      <h2 id="matches-heading" className="text-xl font-semibold">Wishlist matches</h2>
      <nav aria-label="Match direction" className="flex flex-wrap gap-2">
        {(["want", "have"] as const).map(value => (
          <Link key={value} href={"/wishlist?" + new URLSearchParams({ ...query, direction: value })}
            aria-current={direction === value ? "page" : undefined}
            className={direction === value ? filterPrimaryButtonClass : filterButtonClass}>
            {value === "want" ? "Cards I want" : "Cards others want"}
          </Link>
        ))}
      </nav>
      <p className="text-sm text-zinc-400">
        {mine
          ? "Your inventory matched against shared wishes and requests sent to you. Only you see your private copies here."
          : "All four wishlist categories matched against other members’ public inventory."}
        {" "}Copies in decks or reserved for trades are excluded.
        {" "}Deck needs show only what the requester still needs after using their available copies.
      </p>
      <InventoryQuickCardNameSearch actionPath="/wishlist" params={query}
        suggestionNames={[...new Set(matches.map(match => match.name))]} />
      {page.total ? (
        <ul aria-label="Matching cards" className="divide-y divide-zinc-800 rounded-lg border border-zinc-800">
          {page.items.map((row, index) => (
            <li key={index} className="grid gap-2 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0 break-words">
                <Link className="font-semibold text-sky-200 hover:underline" prefetch={false}
                  href={row.inventoryPath + "?" + new URLSearchParams({ cardName: row.name, set: row.setCode })}>
                  {row.name}
                </Link>
                <p className="text-sm text-zinc-400">{row.setCode.toUpperCase()} #{row.collectorNumber} · {row.finish}</p>
              </div>
              <div className="min-w-0 break-words">
                <p className="font-medium">{mine ? "Wanted by" : "Available from"} {row.member}</p>
                <p className="text-sm text-zinc-400">{row.reasons.map(reason => reason.label + " × " + reason.quantity).join(" · ")}</p>
              </div>
              <span className="w-fit rounded-md bg-emerald-950 px-2 py-1 text-sm font-semibold text-emerald-200">
                {row.available} available
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p role="status" className="rounded border border-zinc-800 p-4">
          {cardName ? "No matches for this card name. Clear the search to see all matches."
            : mine ? "No shared wishes or direct requests match your available cards."
            : "No other member has a matching copy available in public inventory."}
        </p>
      )}
      <ServerListPagination path="/wishlist" label="Match pages" page={page} query={query} rememberSize />
    </section>
  );
}
