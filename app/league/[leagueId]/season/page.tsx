import Link from "next/link";
import { notFound } from "next/navigation";
import { LeagueNav } from "@/components/league/LeagueNav";
import { requireLogin, isAdminModeEnabled, isAdminUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readLeagueTradeBoard } from "@/lib/league-trade-board";
import { listPageSize } from "@/lib/list-browse";
import { LeagueMonthPicker } from "@/components/league/LeagueMonthPicker";
import { currentGameMonth } from "@/lib/league-opening-record";
import { cn, filterInputClass } from "@/components/filterStyles";
import { SeasonForm } from "./forms";
import { OpeningPanel } from "./opening-panel";
import { TradingPanel, type LeagueTradeParams } from "./trading-panel";
import { PodPanel, PrizePanel } from "./pod-panel";

export const dynamic = "force-dynamic";
const headings = {
  setup: "Month settings",
  openings: "Packs",
  trades: "Trades",
  pods: "Pods and decklists",
  prizes: "Prize packs",
};
export default async function SeasonPage({
  params,
  searchParams,
}: {
  params: Promise<{ leagueId: string }>;
  searchParams: Promise<LeagueTradeParams & {
    month?: string;
    tab?: string;
    error?: string;
    view?: string;
    pageSize?: string;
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
  const tab = q.tab && Object.hasOwn(headings, q.tab) ? (q.tab as keyof typeof headings) : "openings";
  // Packs and pods open on the game that is still to be finished.
  const month =
    league.rounds.find((r) => r.monthNumber === Number(q.month))?.monthNumber ??
    (tab === "openings" || tab === "pods" || tab === "setup"
      ? await currentGameMonth(prisma, leagueId)
      : today.getFullYear() === league.year ? today.getMonth() + 1 : 1);
  const round = league.rounds.find((r) => r.monthNumber === month)!;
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
  const board =
    tab === "trades"
      ? await readLeagueTradeBoard({ leagueId, me, organizer })
      : null;
  // Changing the month keeps the player and the cards already picked for a trade.
  const pageQuery = new URLSearchParams(Object.entries({
    tab, player: q.player, offer: q.offer, request: q.request,
    ...(tab === "trades" ? { view: tradeView } : {}),
  }).flatMap(([key, value]) => (value ? [[key, value]] : []))).toString();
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
      <header className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="collection-heading">{tab === "trades" && tradeView === "wishlist" ? "Wishlist" : headings[tab]}</h1>
        {tab !== "prizes" && (tab !== "trades" || tradeView === "desk") && (
          <LeagueMonthPicker month={month} base={`/league/${leagueId}/season?${pageQuery}`} />
        )}
      </header>
      {q.error && (
        <p role="alert" className="rounded border border-red-700 p-3">
          {q.error}
        </p>
      )}
      {tab === "setup" && (
        <section className="app-panel overflow-x-auto p-4">
          <h2 className="text-xl font-semibold">All months</h2>
          <table className="mt-2 w-full text-left text-sm">
            <thead><tr>{["Month", "Set", "Packs each", "Prize packs", "Trades per pair"].map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead>
            <tbody>
              {league.rounds.map((r) => (
                <tr key={r.id} className={r.id === round.id ? "bg-[var(--app-accent-soft)]" : undefined}>
                  <td className="p-2"><a className="underline" href={`/league/${leagueId}/season?tab=setup&month=${r.monthNumber}`}>{r.name}</a></td>
                  <td className="p-2">{r.setCode?.toUpperCase() ?? "Not set"}</td>
                  <td className="p-2">{r.packsPerPlayer ?? "Not set"}</td>
                  <td className="p-2">{r.prizePacks}</td>
                  <td className="p-2">{r.tradeLimit ?? "Not set"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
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
                  Set code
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
                  Trades allowed between each pair (can only go up)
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
              {month < 12 && (
                <label className="flex items-start gap-2">
                  <input type="checkbox" name="applyLater" className="mt-1" />
                  <span>Use the same packs, prize packs and trade limit for every later month. Each month still needs its own set.</span>
                </label>
              )}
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
      {tab === "openings" && await OpeningPanel({
        view, round, member, me: me.id, organizer, members: league.members,
        adminMode: await isAdminModeEnabled(user), siteAdmin: isAdminUser(user), type: league.seasonLocationType.name,
      })}
      {board && await TradingPanel({
        board, view, me, organizer, params: q, members: league.members, limit: round.tradeLimit,
        preferredPriceProvider: user.preferredPriceProvider, pageSize: listPageSize(q.pageSize, user.listPageSize ?? 25),
      })}
      {tab === "pods" && await PodPanel({
        view, round, me: me.id, organizer, adminMode: await isAdminModeEnabled(user),
      })}
      {tab === "prizes" && await PrizePanel({ view, organizer, rounds: league.rounds, winners: league.prizeRollWinners })}
    </main>
  );
}
