import Link from "next/link";
import { notFound } from "next/navigation";
import { LeagueNav } from "@/components/league/LeagueNav";
import { CardLink } from "@/components/CardLink";
import { requireLogin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ViewerTime } from "@/components/ViewerTime";
import { monthName } from "../../forms";

export const dynamic = "force-dynamic";
export default async function LeagueCopyHistory({
  params,
}: {
  params: Promise<{ leagueId: string; copyId: string }>;
}) {
  const user = await requireLogin();
  const { leagueId, copyId } = await params;
  const copy = await prisma.leagueOpeningCopy.findFirst({
    where: {
      id: copyId,
      leagueId,
      league: { members: { some: { active: true, userId: user.id } } },
    },
    include: {
      league: { select: { name: true } },
      originalCard: true,
      inventoryItem: {
        include: { card: true, currentOwner: true, originalOpener: true },
      },
      opening: {
        include: {
          member: { include: { user: { select: { displayName: true } } } },
          scanSession: { select: { batchNumber: true } },
        },
      },
      corrections: {
        orderBy: { recordedAt: "asc" },
        include: { previousCard: true, correctedCard: true },
      },
    },
  });
  if (!copy) notFound();
  const item = copy.inventoryItem;
  const [trades, appearances, people] = await Promise.all([
    prisma.leagueSeasonTrade.findMany({
      where: {
        leagueId,
        OR: [{ offeredCopyId: copyId }, { requestedCopyId: copyId }],
        acceptedAt: { not: null },
      },
      orderBy: { acceptedAt: "asc" },
      include: {
        proposer: { include: { user: true } },
        receiver: { include: { user: true } },
      },
    }),
    prisma.commanderLeagueDeckSubmission.findMany({
      where: {
        participant: { absent: false, game: { leagueId, status: "COMPLETED" } },
        cards: {
          some: {
            cardName: { equals: item.card.name, mode: "insensitive" },
            section: { in: ["MAINBOARD", "COMMANDER"] },
          },
        },
      },
      select: {
        id: true,
        deckName: true,
        participant: {
          select: {
            member: { include: { user: { select: { displayName: true } } } },
            game: { include: { round: true } },
          },
        },
      },
    }),
    prisma.commanderLeagueMember.findMany({
      where: { leagueId },
      select: { userId: true, user: { select: { displayName: true } } },
    }),
  ]);
  const person = (id: string | null) =>
    people.find((p) => p.userId === id)?.user.displayName ?? "Unknown";
  const printing = (c: {
    name: string;
    setCode: string;
    collectorNumber: string;
  }) => `${c.name} · ${c.setCode.toUpperCase()} #${c.collectorNumber}`;
  return (
    <main className="task-workspace mx-auto max-w-4xl space-y-4 p-4 sm:p-8">
      <LeagueNav leagueId={leagueId} name={copy.league.name} seasonInventory active="inventory" />
      <Link className="underline" href={`/league/${leagueId}/inventory`}>
        League inventory
      </Link>
      <h1 className="text-3xl font-bold">
        <CardLink name={item.card.name} cardId={item.card.id} finish={item.foilStatus} />
        {` · ${item.card.setCode.toUpperCase()} #${item.card.collectorNumber}`}
      </h1>
      <section className="app-panel space-y-2 p-4">
        <h2 className="text-xl font-semibold">Physical copy</h2>
        <p>
          Held by {item.currentOwner.displayName} · {item.foilStatus} ·{" "}
          {item.language}
        </p>
        {copy.opening ? (
          <>
            <p>
              Opened by {copy.opening.member.user.displayName} in{" "}
              {monthName(copy.opening.openingMonth)} for the{" "}
              {monthName(copy.opening.gameMonth)} game.
            </p>
            <Link className="underline" href={`/league/${leagueId}/season?tab=openings&month=${copy.opening.gameMonth}&player=${copy.opening.memberId}`}>Review opening and printing record</Link>
            <p>
              Submitted by {person(copy.opening.submittedByUserId)} ·{" "}
              {copy.opening.submittedAt && <ViewerTime value={copy.opening.submittedAt} />}
              {copy.opening.scanSession &&
                ` · Scan batch #${copy.opening.scanSession.batchNumber}`}
            </p>
          </>
        ) : (
          <p>
            Registered from existing inventory · Original opener{" "}
            {item.originalOpener?.displayName ?? "unknown"}
          </p>
        )}
        <p>Originally recorded as {printing(copy.originalCard)}</p>
        {copy.corrections.map((r) => (
          <p key={r.id}>
            <ViewerTime value={r.recordedAt} /> · {person(r.actorUserId)} corrected{" "}
            {printing(r.previousCard)} to {printing(r.correctedCard)}.
          </p>
        ))}
      </section>
      <section className="app-panel space-y-2 p-4">
        <h2 className="text-xl font-semibold">Copy trades</h2>
        {!trades.length && <p>No accepted trades for this copy.</p>}
        {trades.map((t) => (
          <p key={t.id}>
            {monthName(t.month)} ·{" "}
            {t.offeredCopyId === copyId
              ? t.proposer.user.displayName
              : t.receiver.user.displayName}{" "}
            →{" "}
            {t.offeredCopyId === copyId
              ? t.receiver.user.displayName
              : t.proposer.user.displayName}
            {" · "}
            {t.acceptedAt && <ViewerTime value={t.acceptedAt} />}
            {t.cancelledAt && (
              <>
                {" "}· Reversed or cancelled <ViewerTime value={t.cancelledAt} /> by{" "}
                {person(t.cancelledByUserId)}
              </>
            )}
          </p>
        ))}
      </section>
      <section className="app-panel space-y-2 p-4">
        <h2 className="text-xl font-semibold">
          Match decks that played {item.card.name}
        </h2>
        <p>Deck appearances are recorded by card name across printings.</p>
        {!appearances.length && <p>No finalized match lists this card yet.</p>}
        {appearances.map((a) => (
          <p key={a.id}>
            {a.participant.game.round.name} · Pod {a.participant.game.podNumber}{" "}
            · {a.participant.member.user.displayName} · {a.deckName}
          </p>
        ))}
      </section>
    </main>
  );
}
