import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { podStatusLabel } from "@/lib/league-season-rules";
import { currentGameMonth } from "@/lib/league-opening-record";
import { leagueMonthName } from "@/lib/league-months";
import { cn, filterButtonClass, filterPrimaryButtonClass } from "../filterStyles";

type Step = { title: string; status: string; href: string; action: string; todo: boolean };

/** Season home: what this player, and the organizer, has to do for the next game. */
export async function LeagueMonthSummary({ leagueId, me, organizer }: { leagueId: string; me: string; organizer: boolean }) {
  const month = await currentGameMonth(prisma, leagueId);
  const [round, opening, drafts, trades, pods, packs, members] = await Promise.all([
    prisma.commanderLeagueRound.findUniqueOrThrow({ where: { leagueId_monthNumber: { leagueId, monthNumber: month } } }),
    prisma.leagueOpening.findUnique({
      where: { leagueId_memberId_gameMonth: { leagueId, memberId: me, gameMonth: month } },
      select: { _count: { select: { copies: true } } },
    }),
    prisma.commanderLeagueDeck.findMany({
      where: { leagueId, memberId: me, submissions: { none: {} } },
      select: { archiveDeckId: true, archiveDeck: { select: { name: true } } },
    }),
    prisma.leagueSeasonTrade.count({
      where: {
        leagueId, cancelledAt: null,
        OR: [
          { receiverId: me, acceptedAt: null },
          { receiverId: me, acceptedAt: { not: null }, receiverConfirmedAt: null },
          { proposerId: me, acceptedAt: { not: null }, proposerConfirmedAt: null },
        ],
      },
    }),
    prisma.commanderLeagueGame.findMany({
      where: { leagueId, round: { monthNumber: month }, podNumber: { not: null } },
      orderBy: { podNumber: "asc" },
      select: {
        podNumber: true, status: true, outcomeRecorded: true,
        participants: {
          select: { memberId: true, absent: true, member: { select: { user: { select: { displayName: true } } } }, deckSubmission: { select: { deckName: true, sourceLeagueDeck: { select: { archiveDeckId: true } } } } },
        },
      },
    }),
    prisma.leagueOpening.count({ where: { leagueId, gameMonth: month, copies: { some: {} } } }),
    prisma.commanderLeagueMember.count({ where: { leagueId, active: true } }),
  ]);
  const season = (tab: string) => `/league/${leagueId}/season?tab=${tab}&month=${month}`;
  const name = leagueMonthName(month);
  const pod = pods.find((game) => game.participants.some((p) => p.memberId === me));
  const seat = pod?.participants.find((p) => p.memberId === me);
  const submitted = seat?.deckSubmission;
  const deck = drafts.length === 1 ? drafts[0] : null;
  const deckId = submitted ? submitted.sourceLeagueDeck?.archiveDeckId : deck?.archiveDeckId;
  const cards = opening?._count.copies ?? 0;
  const steps: Step[] = [
    { title: "My packs", status: cards ? `${cards} ${cards === 1 ? "card" : "cards"} added` : "No cards added yet", todo: !cards,
      href: season("openings"), action: cards ? "View my packs" : "Scan my packs" },
    { title: "My deck", todo: !seat?.deckSubmission && !seat?.absent,
      status: submitted ? `${submitted.deckName} · submitted` : drafts.length > 1 ? `${drafts.length} decks · none submitted yet`
        : deck ? `${deck.archiveDeck.name} · not submitted yet` : "No deck yet",
      href: deckId ? `/decks/${deckId}` : submitted || drafts.length ? `/league/${leagueId}/decks?player=${me}` : `/league/${leagueId}/decks?new=1`,
      action: deckId ? "Open my deck" : submitted || drafts.length ? "Open my decks" : "Create my deck" },
    { title: "My trades", todo: trades > 0, status: trades ? `${trades} ${trades === 1 ? "needs" : "need"} my answer` : "Nothing waiting for me",
      href: trades ? `/league/${leagueId}/season?tab=trades&view=active` : `/league/${leagueId}/season?tab=trades`,
      action: trades ? "Answer trades" : "Open the Trade desk" },
    { title: "My pod", todo: false,
      status: pod ? `Pod ${pod.podNumber} with ${pod.participants.filter((p) => p.memberId !== me).map((p) => p.member.user.displayName).join(", ")}` : "Seats not drawn yet",
      href: season("pods"), action: "View pods" },
  ];
  const missing = pods.flatMap((game) => game.participants).filter((p) => !p.absent && !p.deckSubmission).length;
  const organizing = [
    ...(round.setCode === null || round.tradeLimit === null
      ? [{ text: `Choose the ${name} set, packs and trade limit`, href: season("setup") }] : []),
    ...(packs < members ? [{ text: `Packs added for ${packs} of ${members} players`, href: season("openings") }] : []),
    ...(!pods.length ? [{ text: `Draw the ${name} pods`, href: season("pods") }]
      : [
          ...(missing ? [{ text: `${missing} ${missing === 1 ? "decklist" : "decklists"} still to submit`, href: season("pods") }] : []),
          ...pods.filter((game) => game.status !== "COMPLETED")
            .map((game) => ({ text: `Pod ${game.podNumber}: ${podStatusLabel(game)}`, href: season("pods") })),
        ]),
  ];
  return (
    <section aria-label="This month" className="space-y-3">
      <h2 className="text-2xl font-semibold">{name} game</h2>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {steps.map((step) => (
          <li key={step.title} className="app-panel flex flex-col items-start justify-between gap-3 p-4">
            <div className="min-w-0">
              <h3 className="font-semibold">{step.title}</h3>
              <p className="break-words text-sm text-[var(--app-muted)]">{step.status}</p>
            </div>
            <Link href={step.href} className={cn(step.todo ? filterPrimaryButtonClass : filterButtonClass)}>{step.action}</Link>
          </li>
        ))}
      </ul>
      {organizer && organizing.length > 0 && (
        <div className="app-panel p-4">
          <h3 className="font-semibold">For the organizer</h3>
          <ul className="mt-2 space-y-1">
            {organizing.map((item) => <li key={item.text}><Link className="underline" href={item.href}>{item.text}</Link></li>)}
          </ul>
        </div>
      )}
    </section>
  );
}
