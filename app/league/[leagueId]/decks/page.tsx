export const dynamic = "force-dynamic";

import { LeaguePageForm } from "@/components/league/LeagueActionForm";
import {
  DeckWorkspace,
  type DeckWorkspaceDeck,
} from "@/components/DeckWorkspace";
import {
  deckLibraryCardSelect,
  deckLibraryCardDetails,
} from "@/lib/deck-library-cards";
import { sharedDeckLibraryTags } from "@/lib/deck-tags";
import { bracketSelectOptions } from "@/lib/deck-brackets";
import { deckFormatLabel, leagueDeckRevealed, leagueDeckRevealSelect } from "@/lib/decks";
import { canonicalBrowseQuery } from "@/lib/list-browse";
import { notFound, redirect } from "next/navigation";
import { LeagueNav } from "@/components/league/LeagueNav";
import { isAdminModeEnabled, requireLogin } from "@/lib/auth";
import { DeckDeletionNotice } from "@/components/DeckDeletionNotice";
import { prisma } from "@/lib/prisma";
import { SubmitButton } from "@/components/feedback/SubmitButton";
import { cn, filterInputClass, filterPrimaryButtonClass } from "@/components/filterStyles";
import { createLeagueDeck } from "../../actions";
export default async function LeagueDecksPage({
  params,
  searchParams,
}: {
  params: Promise<{ leagueId: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await requireLogin();
  const { leagueId } = await params;
  const query = await searchParams;
  const canonical = canonicalBrowseQuery(query, [
    "tag",
    "excludeTag",
    "bracket",
    "excludeBracket",
  ]);
  if (canonical !== null)
    redirect(
      `/league/${encodeURIComponent(leagueId)}/decks${canonical ? `?${canonical}` : ""}`,
    );
  const league = await prisma.commanderLeague.findFirst({
    where: {
      id: leagueId,
      members: { some: { userId: user.id, active: true } },
    },
    include: {
      rounds: { orderBy: { monthNumber: "asc" } },
      members: {
        where: { active: true },
        include: {
          user: { select: { displayName: true } },
          decks: {
            include: {
              archiveDeck: {
                include: {
                  cards: { select: deckLibraryCardSelect },
                  tags: {
                    select: { tag: { select: { name: true } } },
                    orderBy: { tag: { name: "asc" } },
                  },
                },
              },
              round: true,
              ...leagueDeckRevealSelect,
            },
            orderBy: [{ round: { monthNumber: "asc" } }, { id: "asc" }],
          },
        },
        orderBy: [{ user: { displayName: "asc" } }, { id: "asc" }],
      },
    },
  });
  if (!league) notFound();
  const adminMode = await isAdminModeEnabled(user);
  // Other players' decks appear only after the game they were played in.
  let hidden = 0;
  for (const member of league.members) {
    if (adminMode || member.userId === user.id) continue;
    const shown = member.decks.filter(leagueDeckRevealed);
    hidden += member.decks.length - shown.length;
    member.decks = shown;
  }
  const myMembership = league.members.find(
    (member) => member.userId === user.id,
  )!;
  const canAssignPlayers = myMembership.role === "ADMIN";
  const undo = query.deletedDeck ? await prisma.deckListUndo.findFirst({
    where: {
      actorId: user.id, token: query.deletedDeck, expiresAt: { gt: new Date() },
      deck: { path: ["leagueDeck", "leagueId"], equals: leagueId },
      ...(canAssignPlayers || adminMode ? {} : { ownerId: user.id }),
    },
    select: { name: true, token: true, expiresAt: true },
  }) : null;
  const { workspaceTags, deckTags } = sharedDeckLibraryTags(
    league.members.flatMap((member) =>
      member.decks.map((deck) => deck.archiveDeck),
    ),
  );
  const decks: DeckWorkspaceDeck[] = league.members.flatMap((member) =>
    member.decks.map((deck) => {
      const archive = deck.archiveDeck;
      return {
        id: archive.id,
        name: archive.name,
        description: archive.description,
        format: archive.format,
        formatLabel: deckFormatLabel(archive.format),
        visibility: archive.visibility,
        visibilityLabel: "",
        folderId: null,
        folderPath: "",
        tags: deckTags.get(archive.id) ?? [],
        bracket: archive.bracket,
        ...deckLibraryCardDetails(archive.cards, archive.format),
        committedCardCount: 0,
        updatedAt: archive.updatedAt.toISOString(),
        ownerLabel: member.user.displayName,
        leagueEntry: {
          roundId: deck.roundId,
          month: deck.round.name,
          memberId: member.id,
          frozen: deck.submissions.length > 0,
        },
      };
    }),
  );

  const requestedRound = league.rounds.find((round) => round.id === query.round);
  const copyable = Boolean(league.seasonLocationTypeId) &&
    (canAssignPlayers ? league.members : [myMembership]).some((member) => member.decks.length > 0);
  const newDeck = (
        <details
          className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4"
          open={Boolean(query.error || requestedRound) || !decks.length}
        >
          <summary className="cursor-pointer font-semibold text-sky-100">
            New deck
          </summary>
          <LeaguePageForm
            action={createLeagueDeck}
            className="mt-4 grid gap-3 md:grid-cols-2"
          >
            <input type="hidden" name="leagueId" value={league.id} />
            {canAssignPlayers ? <label className="block text-sm">
              <span className="app-muted mb-1 block">Player</span>
              <select
                name="memberId"
                defaultValue={
                  league.members.some((m) => m.id === query.player)
                    ? query.player
                    : myMembership.id
                }
                className={cn(filterInputClass, "w-full")}
              >
                {league.members.map(
                  (member) => (
                    <option key={member.id} value={member.id}>
                      {member.user.displayName}
                    </option>
                  ),
                )}
              </select>
            </label> : <input type="hidden" name="memberId" value={myMembership.id} />}
            <label className="block text-sm">
              <span className="app-muted mb-1 block">Month</span>
              <select
                name="roundId"
                defaultValue={query.round}
                required
                className={cn(filterInputClass, "w-full")}
              >
                {league.rounds.map((round) => (
                  <option key={round.id} value={round.id}>
                    {round.name} {league.year}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="app-muted mb-1 block">Deck name</span>
              <input
                name="name"
                defaultValue={requestedRound ? `${requestedRound.name} deck` : undefined}
                required
                maxLength={120}
                className={cn(filterInputClass, "w-full")}
              />
            </label>
            <label className="block text-sm">
              <span className="app-muted mb-1 block">Description</span>
              <textarea
                name="description"
                maxLength={500}
                rows={3}
                className={cn(filterInputClass, "w-full")}
              />
            </label>
            {copyable && (
              <label className="flex items-start gap-2 text-sm md:col-span-2">
                <input type="checkbox" name="copyLast" defaultChecked className="mt-1" />
                <span>Start with the cards from {canAssignPlayers ? "the player’s" : "my"} last League deck, if there is one</span>
              </label>
            )}
            <SubmitButton pendingLabel="Creating…" className={filterPrimaryButtonClass}>
              Create league deck
              </SubmitButton>
          </LeaguePageForm>
        </details>
  );
  return (
    <main className="task-workspace min-w-0 space-y-6 p-4 sm:p-6 lg:p-8">
      <LeagueNav
        leagueId={league.id}
        name={league.name}
        active="decks"
        seasonInventory={!!league.seasonLocationTypeId}
      />
      {query.deletedDeck && (
        <DeckDeletionNotice receipt={undo ? { ...undo, expiresAt: undo.expiresAt.getTime() } : null} />
      )}
      <header>
        <h1 className="break-words text-3xl font-bold">League decks</h1>
        <p className="app-muted mt-2 max-w-3xl">
          {league.seasonLocationTypeId
            ? "Build with your own League cards and basic lands. Submit your deck from its page once the pods are drawn."
            : "Build with printings from linked public locations. Recording a game freezes its decklists."}
        </p>
        <p className="mt-2 text-sm">
          Other players see your deck after the game it is played in.
          {hidden > 0 && ` ${hidden} ${hidden === 1 ? "deck is" : "decks are"} hidden until then.`}
        </p>
      </header>
      {query.notice === "created" && <p role="status" className="rounded border border-zinc-700 p-3">Deck created. Its player can open and build it. To build it for them, turn on Admin mode.</p>}
      {query.error ? (
        <p className="rounded border border-red-800 bg-red-950/40 p-3 text-red-100">
          {query.error}
        </p>
      ) : null}

      {requestedRound && newDeck}
      <DeckWorkspace
        decks={decks}
        folders={[]}
        tags={workspaceTags}
        formatOptions={[]}
        visibilityOptions={[]}
        bracketOptions={bracketSelectOptions().filter((option) =>
          decks.some((deck) => String(deck.bracket) === option.value),
        )}
        readOnly
        showOwner
        league={{
          rounds: league.rounds.map((r) => ({ value: r.id, label: r.name })),
          players: league.members.map((m) => ({
            value: m.id,
            label: m.user.displayName,
          })),
        }}
      >
        {!requestedRound && newDeck}
      </DeckWorkspace>
    </main>
  );
}
