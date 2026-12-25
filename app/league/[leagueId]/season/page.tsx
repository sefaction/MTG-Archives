import Link from "next/link";
import { notFound } from "next/navigation";
import { LeagueNav } from "@/components/league/LeagueNav";
import { requireLogin, isAdminModeEnabled } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readLeagueTradeBoard } from "@/lib/league-trade-board";
import { listPageSize } from "@/lib/list-browse";
import { BrowseSubmitButton } from "@/components/feedback/BrowseSubmitButton";
import { cn, filterButtonClass, filterInputClass } from "@/components/filterStyles";
import { MonthOptions, monthName, SeasonForm } from "./forms";
import { OpeningPanel } from "./opening-panel";
import { TradingPanel } from "./trading-panel";
import { PodPanel, PrizePanel } from "./pod-panel";

export const dynamic = "force-dynamic";
const headings = {
  setup: "Month settings",
  openings: "Pack openings",
  trades: "League trades",
  pods: "Pods & decklists",
  prizes: "Prize packs",
};
export default async function SeasonPage({
  params,
  searchParams,
}: {
  params: Promise<{ leagueId: string }>;
  searchParams: Promise<{
    month?: string;
    tab?: string;
    player?: string;
    error?: string;
    card?: string;
    view?: string;
    status?: string;
    page?: string;
    pageSize?: string;
    participant?: string;
    offer?: string;
    request?: string;
  }>;
}) {
  const user = await requireLogin();
  const { leagueId } = await params,
    q = await searchParams;
  const league = await prisma.commanderLeague.findFirst({
    where: {
      id: leagueId,
      seasonLocationTypeId: { not: null },
      members: { some: { active: true, userId: user.id } },
    },
    include: {
      seasonLocationType: true,
      rounds: { orderBy: { monthNumber: "asc" } },
      members: {
        where: { active: true },
        select: {
          id: true,
          role: true,
          userId: true,
          user: { select: { displayName: true, playerId: true } },
        },
        orderBy: { user: { displayName: "asc" } },
      },
    },
  });
  if (!league?.seasonLocationType) notFound();
  const me = league.members.find((m) => m.userId === user.id)!;
  const organizer = league.createdByUserId === user.id;
  const today = new Date();
  const month =
    league.rounds.find((r) => r.monthNumber === Number(q.month))?.monthNumber ??
    (today.getFullYear() === league.year ? today.getMonth() + 1 : 1);
  const round = league.rounds.find((r) => r.monthNumber === month)!;
  const tab = q.tab && Object.hasOwn(headings, q.tab) ? (q.tab as keyof typeof headings) : "openings";
  const member = league.members.find((m) => m.id === q.player) ?? me;
  const tradeView = q.card
    ? "wishlist"
    : ["wishlist", "active", "history"].includes(q.view ?? "")
      ? q.view!
      : "desk";
  const view = {
    leagueId,
    month,
    tab,
    player: member.id,
    ...(tab === "trades" ? { view: tradeView } : {}),
  };
  const [openings, absences] =
    tab === "openings"
      ? await Promise.all([
          prisma.leagueOpening.findMany({
            where: { leagueId, gameMonth: month },
            select: { memberId: true, submittedAt: true, openingMonth: true },
          }),
          month > 1
            ? prisma.commanderLeagueGameParticipant.findMany({
                where: {
                  absent: true,
                  game: {
                    leagueId,
                    outcomeRecorded: true,
                    round: { monthNumber: month - 1 },
                  },
                },
                select: { memberId: true },
              })
            : [],
        ])
      : [[], []];
  const board =
    tab === "trades"
      ? await readLeagueTradeBoard({ leagueId, month, me, organizer })
      : null;
  const fields = cn(filterInputClass, "block w-full");
  return (
    <main className="task-workspace mx-auto max-w-6xl space-y-5 p-4 sm:p-8">
      <LeagueNav
        leagueId={leagueId}
        seasonInventory
        name={league.name}
        month={month}
        active={
          tab === "trades"
            ? tradeView === "wishlist"
              ? "wishlist"
              : "trades"
            : tab === "openings"
              ? "inventory"
              : tab === "setup"
                ? "manage"
                : "games"
        }
        tab={tab === "trades" ? tradeView : tab}
        keep={board ? { player: q.player } : undefined}
        counts={
          board
            ? { active: board.active.length, history: board.history.length }
            : undefined
        }
      />
      <header>
        <Link href={`/league/${leagueId}`} className="underline">
          {league.name}
        </Link>
        <h1 className="text-3xl font-bold">{tab === "trades" && tradeView === "wishlist" ? "League wishlist" : headings[tab]}</h1>
      </header>
      {q.error && (
        <p role="alert" className="rounded border border-red-700 p-3">
          {q.error}
        </p>
      )}
      {tab !== "prizes" && (
        <form className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="tab" value={tab} />
          {tab === "trades" && (
            <>
              <input type="hidden" name="view" value={tradeView} />
              <input type="hidden" name="player" value={member.id} />
              {q.offer && (
                <input type="hidden" name="offer" value={q.offer} />
              )}{" "}
              {q.request && (
                <input type="hidden" name="request" value={q.request} />
              )}
            </>
          )}
          <label>
            League month
            <select className={fields} name="month" defaultValue={month}>
              <MonthOptions />
            </select>
          </label>
          {tab === "openings" && (
            <label>
              Player
              <select className={fields} name="player" defaultValue={member.id}>
                {league.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.user.displayName}
                  </option>
                ))}
              </select>
            </label>
          )}
          <BrowseSubmitButton pendingLabel="Loading…" className={filterButtonClass}>
            Show
          </BrowseSubmitButton>
        </form>
      )}
      {tab === "setup" && (
        <section className="app-panel space-y-3 p-4">
          <h2 className="text-xl font-semibold">{round.name} settings</h2>
          {organizer ? (
            <SeasonForm
              action="configure"
              view={view}
              submit="Save month settings"
              tone="primary"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <label>
                  Pack set
                  <input
                    className={fields}
                    name="setCode"
                    maxLength={80}
                    defaultValue={round.setCode ?? ""}
                    required
                  />
                </label>
                <label>
                  Packs per player
                  <input
                    className={fields}
                    type="number"
                    min={0}
                    name="packsPerPlayer"
                    defaultValue={round.packsPerPlayer ?? ""}
                    required
                  />
                </label>
                <label>
                  Prize packs set aside
                  <input
                    className={fields}
                    type="number"
                    min={0}
                    name="prizePacks"
                    defaultValue={round.prizePacks}
                    required
                  />
                </label>
                <label>
                  Trades per pair
                  <input
                    className={fields}
                    type="number"
                    min={round.tradeLimit ?? 0}
                    name="tradeLimit"
                    defaultValue={round.tradeLimit ?? ""}
                    required
                  />
                </label>
              </div>
            </SeasonForm>
          ) : (
            <p>
              {round.setCode ?? "Set pending"} · {round.packsPerPlayer ?? "—"}{" "}
              packs per player · {round.prizePacks} prize packs ·{" "}
              {round.tradeLimit ?? "—"} trades per pair
            </p>
          )}
        </section>
      )}
      {tab === "openings" && (
        <details className="app-panel p-4">
          <summary className="font-semibold">
            {round.name} pack allotments ·{" "}
            {openings.filter((o) => o.submittedAt).length}/
            {league.members.length} openings submitted
          </summary>
          <p>
            {round.setCode ?? "Set pending"} ·{" "}
            {round.packsPerPlayer ?? "Unconfigured"} packs per player for this
            game
          </p>
          <ul>
            {league.members.map((m) => {
              const opening = openings.find((o) => o.memberId === m.id),
                absent = absences.some((a) => a.memberId === m.id);
              return (
                <li key={m.id}>
                  <Link
                    className="underline"
                    href={`?tab=openings&month=${month}&player=${m.id}`}
                  >
                    {m.user.displayName}
                  </Link>
                  {" · "}
                  {opening?.submittedAt
                    ? `Submitted for the ${monthName(opening.openingMonth)} opening`
                    : opening
                      ? "Draft"
                      : absent
                        ? "Set aside after absence"
                        : "Awaiting opening"}
                </li>
              );
            })}
          </ul>
        </details>
      )}
      {tab === "openings" && (
        <OpeningPanel
          view={view}
          member={member}
          me={me.id}
          organizer={organizer}
          adminMode={await isAdminModeEnabled(user)}
          type={league.seasonLocationType.name}
        />
      )}
      {board && (
        <TradingPanel
          board={board}
          view={view}
          me={me}
          members={league.members}
          organizer={organizer}
          limit={round.tradeLimit}
          card={q.card}
          historyStatus={q.status}
          historyMember={q.participant}
          initialOffer={q.offer}
          initialRequest={q.request}
          preferredPriceProvider={user.preferredPriceProvider}
          page={q.page}
          pageSize={listPageSize(q.pageSize, user.listPageSize ?? 25)}
        />
      )}
      {tab === "pods" && (
        <PodPanel view={view} round={round} me={me.id} organizer={organizer} />
      )}
      {tab === "prizes" && (
        <PrizePanel
          view={view}
          rounds={league.rounds}
          winners={league.prizeRollWinners}
          organizer={organizer}
        />
      )}
    </main>
  );
}
