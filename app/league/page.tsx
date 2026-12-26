import { LeaguePageForm } from "@/components/league/LeagueActionForm";
import { LeaguePicker } from "@/components/league/LeaguePicker";
export const dynamic = "force-dynamic";

import Link from "next/link";
import { DefaultCollectionVisibility, Visibility } from "@prisma/client";
import { Nav } from "@/components/Nav";
import { requireLogin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SubmitButton } from "@/components/feedback/SubmitButton";
import { cn, filterInputClass, filterPrimaryButtonClass } from "@/components/filterStyles";
import { createCommanderLeague } from "./actions";

export default async function CommanderLeaguesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await requireLogin();
  const params = await searchParams;
  const [leagues, users] = await Promise.all([
    prisma.commanderLeague.findMany({
      where: { members: { some: { userId: user.id, active: true } } },
      include: {
        _count: { select: { members: true, games: true, locations: true } },
      },
      orderBy: [{ year: "desc" }, { name: "asc" }],
    }),
    prisma.user.findMany({
      where: { isActive: true, playerId: { not: null } },
      include: {
        player: {
          include: {
            inventoryLocations: {
              where: { active: true, kind: "NORMAL" },
              orderBy: { name: "asc" },
            },
          },
        },
      },
      orderBy: { displayName: "asc" },
    }),
  ]);
  const publicLocations = users.flatMap((candidate) =>
    (candidate.player?.inventoryLocations || [])
      .filter(
        (location) =>
          location.visibility === Visibility.PUBLIC ||
          (location.visibility === Visibility.INHERIT &&
            candidate.inventoryDefaultVisibility ===
              DefaultCollectionVisibility.PUBLIC),
      )
      .map((location) => ({
        ...location,
        ownerName: candidate.displayName,
        ownerUserId: candidate.id,
      })),
  );

  return (
    <main className="task-workspace mx-auto max-w-7xl min-w-0 space-y-4 p-4 sm:p-8">
      <Nav />
      <header>
        <h1 className="break-words text-3xl font-bold">Commander League</h1>

      </header>
      {params.error ? (
        <p className="rounded border border-red-800 bg-red-950/40 p-3 text-red-100">
          {params.error}
        </p>
      ) : null}

      <section aria-label="My leagues" className="grid gap-4 md:grid-cols-3">
        {leagues.map((league) => (
          <Link
            key={league.id}
            href={`/league/${league.id}`}
            className="app-card p-5"
          >
            <p className="text-sm text-cyan-300">
              {league.year} · {league.status.toLowerCase()}
            </p>
            <h2 className="mt-1 text-xl font-semibold">{league.name}</h2>
            <p className="app-muted mt-2 text-sm">
              {league._count.members} players · {league._count.games} games ·{" "}
              {league._count.locations} locations
            </p>
          </Link>
        ))}
        {!leagues.length ? (
          <p className="app-muted md:col-span-3">
            You have no leagues yet.
          </p>
        ) : null}
      </section>

      <details
        className="app-panel p-4"
        open={Boolean(params.error) || !leagues.length}
      >
        <summary className="cursor-pointer text-xl font-semibold">
          Create a yearly league
        </summary>
        <p className="app-muted mt-1 text-sm">
          Twelve monthly rounds are created automatically. Give the season a storage name to use packs, League trades, pods and prize packs.
        </p>
        <LeaguePageForm action={createCommanderLeague} className="mt-5 space-y-5">
          <div className="grid gap-4 md:grid-cols-5">
            <label className="md:col-span-2">
              <span className="mb-1 block text-sm app-muted">League name</span>
              <input
                name="name"
                required
                maxLength={120}
                className={cn(filterInputClass, "w-full")}
              />
            </label>
            <label>
              <span className="mb-1 block text-sm app-muted">Year</span>
              <input
                name="year"
                type="number"
                min={2020}
                max={2200}
                defaultValue={new Date().getMonth() >= 9 ? new Date().getFullYear() + 1 : new Date().getFullYear()}
                required
                className={cn(filterInputClass, "w-full")}
              />
            </label>
            <label>
              <span className="mb-1 block text-sm app-muted">Win points</span>
              <input
                name="winPoints"
                type="number"
                defaultValue={3}
                required
                className={cn(filterInputClass, "w-full")}
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label>
                <span className="mb-1 block text-sm app-muted">Draw</span>
                <input
                  name="drawPoints"
                  type="number"
                  defaultValue={1}
                  required
                  className={cn(filterInputClass, "w-full")}
                />
              </label>
              <label>
                <span className="mb-1 block text-sm app-muted">Loss</span>
                <input
                  name="lossPoints"
                  type="number"
                  defaultValue={0}
                  required
                  className={cn(filterInputClass, "w-full")}
                />
              </label>
            </div>
          </div>
          <label>
            <span className="mb-1 block text-sm app-muted">Description</span>
            <textarea
              name="description"
              rows={2}
              className={cn(filterInputClass, "w-full")}
            />
          </label>
          <label className="block">
            Season storage name
            <input name="seasonLocationType" placeholder="League 2027" maxLength={60} className={cn(filterInputClass, "block w-full")} />
            <span className="app-muted text-sm">Gives each player their own League storage with this name. Leave blank to share public locations instead.</span>
          </label>
          <div className="grid gap-5 lg:grid-cols-2">
            <fieldset className="min-w-0 rounded border border-zinc-800 p-4">
              <legend className="px-2 font-semibold">Archive players</legend>
              <LeaguePicker
                name="memberUserId"
                label="Archive players"
                multiple
                initialSelected={[user.id]}
                options={users.map((candidate) => ({
                  value: candidate.id,
                  label: candidate.displayName,
                  disabled: candidate.id === user.id,
                }))}
              />
            </fieldset>
            <details className="min-w-0 rounded border border-zinc-800 p-4">
              <summary className="cursor-pointer font-semibold">
                Share public locations instead
              </summary>
              <p className="app-muted my-2 text-sm">Not needed when the season has its own storage.</p>
              <LeaguePicker
                name="locationId"
                label="Public inventory locations"
                multiple
                options={publicLocations.map((location) => ({
                  value: location.id,
                  label: `${location.ownerName} · ${location.name}`,
                }))}
              />
            </details>
          </div>
          <SubmitButton pendingLabel="Creating…" className={filterPrimaryButtonClass}>
            Create Commander league
            </SubmitButton>
        </LeaguePageForm>
      </details>
    </main>
  );
}
