import Link from "next/link";
import { notFound } from "next/navigation";
import { LeagueNav } from "@/components/league/LeagueNav";
import { requireLogin, isAdminModeEnabled } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { MonthOptions, monthName, SeasonForm } from "./forms";
import { OpeningPanel } from "./opening-panel";
import { TradingPanel } from "./trading-panel";
import { PodPanel, PrizePanel } from "./pod-panel";

export const dynamic = "force-dynamic";
const tabs = {
  setup: "Month settings",
  openings: "Openings",
  trades: "Trades & wishes",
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
  const tab = q.tab && Object.hasOwn(tabs, q.tab) ? q.tab : "openings";
  const member = league.members.find((m) => m.id === q.player) ?? me;
  const view = { leagueId, month, tab, player: member.id };
  const fields = "block w-full rounded border p-2";
  return (
    <main className="task-workspace mx-auto max-w-6xl space-y-5 p-4 sm:p-8">
      <LeagueNav leagueId={leagueId} />
      <header>
        <Link href={`/league/${leagueId}`} className="underline">
          {league.name}
        </Link>
        <h1 className="text-3xl font-bold">Season play</h1>
      </header>
      <nav aria-label="Season play" className="flex flex-wrap gap-3">
        {Object.entries(tabs).map(([key, label]) => (
          <Link
            key={key}
            className="app-nav-link"
            aria-current={key === tab ? "page" : undefined}
            href={`?tab=${key}&month=${month}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      {q.error && (
        <p role="alert" className="rounded border border-red-700 p-3">
          {q.error}
        </p>
      )}
      {tab !== "prizes" && (
        <form className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="tab" value={tab} />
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
          <button className="rounded border px-3 py-2">Show</button>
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
        <OpeningPanel
          view={view}
          member={member}
          me={me.id}
          organizer={organizer}
          adminMode={await isAdminModeEnabled(user)}
          type={league.seasonLocationType.name}
        />
      )}
      {tab === "trades" && (
        <TradingPanel
          view={view}
          me={me}
          members={league.members}
          organizer={organizer}
          limit={round.tradeLimit}
          card={q.card}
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
