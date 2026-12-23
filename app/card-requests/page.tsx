export const dynamic = "force-dynamic";

import Link from "next/link";
import { CardLink } from "@/components/CardLink";
import { Nav } from "@/components/Nav";
import { ServerListPagination } from "@/components/ServerListPagination";
import { ViewerTime } from "@/components/ViewerTime";
import { cn, filterButtonClass, filterPrimaryButtonClass, filterSelectedClass } from "@/components/filterStyles";
import { requireLogin } from "@/lib/auth";
import {
  CARD_REQUEST_TABS,
  CARD_REQUESTS_PATH,
  cardRequestCounts,
  cardRequestHref,
  cardRequestTab,
  listCardRequests,
} from "@/lib/card-request-inbox";
import { listPage, listPageInfo, listPageSize } from "@/lib/list-browse";
import { publicInventoryLink } from "@/lib/public-inventory-link";
import { prisma } from "@/lib/prisma";

export default async function CardRequestsPage({ searchParams }: {
  searchParams: Promise<{ status?: string; page?: string; pageSize?: string }>;
}) {
  const user = await requireLogin();
  const query = await searchParams;
  const tab = cardRequestTab(query.status);
  const [counts, owner] = await Promise.all([
    cardRequestCounts(prisma, user.id),
    prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { publicCardRequestsEnabled: true, playerId: true } }),
  ]);
  const page = listPageInfo(counts[tab.status], listPage(query.page), listPageSize(query.pageSize, user.listPageSize ?? 25));
  const requests = await listCardRequests(prisma, user.id, tab.status, (page.page - 1) * page.pageSize, page.pageSize);
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);

  return (
    <main className="task-workspace min-w-0 space-y-4 p-4 sm:p-8">
      <Nav />
      <header className="space-y-1">
        <h1 className="text-3xl font-bold">Card requests</h1>
        <p className="text-sm app-muted">Lists of cards visitors sent from your public collection link. Requests don’t hold cards.</p>
      </header>

      {!owner.publicCardRequestsEnabled ? (
        <section className="app-panel space-y-2 p-4" aria-label="Card requests are off">
          <p className="font-medium">Visitors can’t send requests right now.</p>
          <p className="text-sm app-muted">
            {owner.playerId
              ? "Turn on “Let visitors send me card requests” to add request buttons to your public inventory link."
              : "Link your account to an inventory owner first, then share your public inventory."}
          </p>
          <Link className={filterPrimaryButtonClass + " inline-block"} href="/settings#public-inventory-sharing">Inventory sharing settings</Link>
        </section>
      ) : total === 0 ? (
        <section className="app-panel space-y-2 p-4">
          <p className="font-medium">No requests yet.</p>
          <p className="text-sm app-muted">
            Share <Link className="underline" href={publicInventoryLink(user.username)}>your public inventory link</Link>. Visitors choose Add next to cards and send you the list.
          </p>
        </section>
      ) : null}

      <nav aria-label="Request status" className="flex flex-wrap gap-2">
        {CARD_REQUEST_TABS.map((entry) => (
          <Link key={entry.key} href={entry.key === "new" ? CARD_REQUESTS_PATH : `${CARD_REQUESTS_PATH}?status=${entry.key}`}
            aria-current={entry.key === tab.key ? "page" : undefined}
            className={cn(filterButtonClass, entry.key === tab.key && filterSelectedClass)}>
            {entry.label} <span className="ml-1 tabular-nums">{counts[entry.status]}</span>
          </Link>
        ))}
      </nav>

      {requests.length ? (
        <ul className="space-y-2" aria-label={`${tab.label} requests`}>
          {requests.map((request) => (
            <li key={request.id}>
              {/* The request name covers the whole panel; card names sit above it and open the card drawer. */}
              <div data-card-request={request.reference}
                className="app-panel relative flex flex-wrap items-start justify-between gap-x-4 gap-y-1 p-3 hover:border-[var(--app-border-strong)]">
                <span className="min-w-0 flex-1 basis-60">
                  <Link href={cardRequestHref(request.id)}
                    className="block font-semibold break-words after:absolute after:inset-0 after:content-['']">
                    {request.guestName ?? "Guest details erased"}
                  </Link>
                  <span className="block text-sm app-muted">
                    {request.cardCount} {request.cardCount === 1 ? "card" : "cards"} ·{" "}
                    {request.lines.map((line, index) => <span key={index}>
                      {index ? ", " : ""}{line.quantity}{" "}
                      <CardLink name={line.cardName} className="card-link relative z-10" />
                    </span>)}
                    {request.lineCount > request.lines.length ? `, and ${request.lineCount - request.lines.length} more` : ""}
                  </span>
                  {request.note ? <span className="mt-1 block truncate text-sm">“{request.note}”</span> : null}
                </span>
                <span className="shrink-0 text-sm sm:text-right">
                  <span className="block font-mono tracking-wider">{request.reference}</span>
                  <span className="block app-muted"><ViewerTime value={request.createdAt} /></span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : total ? (
        <p className="app-panel p-4 text-sm app-muted">No {tab.label.toLowerCase()} requests.</p>
      ) : null}

      {counts[tab.status] > page.pageSize ? (
        <ServerListPagination label={`${tab.label} requests`} ariaLabel="Request pages" path={CARD_REQUESTS_PATH}
          query={{ status: tab.key === "new" ? undefined : tab.key, pageSize: query.pageSize }} page={page} rememberSize />
      ) : null}
    </main>
  );
}
