import { LeaguePageForm } from "@/components/league/LeagueActionForm";
import Link from "next/link";
import { CardLink } from "@/components/CardLink";
import { ViewerTime } from "@/components/ViewerTime";
import { SubmitButton } from "@/components/feedback/SubmitButton";
import { cn, filterButtonClass, filterInputClass, filterPrimaryButtonClass } from "@/components/filterStyles";
import { OpeningEntries, SeasonPrintingPicker } from "@/components/league/SeasonPrintingPicker";
import { acquisitionPhaseLabel } from "@/lib/acquisition-phase-label";
import { readOpeningDraft } from "@/lib/league-opening-record";
import { productLabel, type MonthBox } from "@/lib/league-boxes";
import { prisma } from "@/lib/prisma";
import { scanPacksForPlayer } from "./actions";
import { SeasonForm, type SeasonView, monthName } from "./forms";

type Member = { id: string; userId: string; user: { displayName: string; playerId: string | null } };

export async function OpeningPanel({ view, round, member, members, me, organizer, type, adminMode, siteAdmin }: {
  view: SeasonView;
  round: { setCode: string | null; packsPerPlayer: number | null; boxes: MonthBox[] };
  member: Member;
  members: Member[];
  me: string;
  organizer: boolean;
  type: string;
  adminMode: boolean;
  siteAdmin: boolean;
}) {
  const { leagueId, month } = view;
  const [openings, absences, batches, finished] = await Promise.all([
    prisma.leagueOpening.findMany({
      where: { leagueId, gameMonth: month },
      select: { memberId: true, draft: true, submittedAt: true, _count: { select: { copies: true } } },
    }),
    month > 1
      ? prisma.commanderLeagueGameParticipant.findMany({
          where: { absent: true, game: { leagueId, outcomeRecorded: true, round: { monthNumber: month - 1 } } },
          select: { memberId: true },
        })
      : [],
    // Batches that still hold cards nobody has added or ignored.
    prisma.acquisitionSession.findMany({
      where: {
        ownerPlayerId: { in: members.flatMap((m) => m.user.playerId ?? []) },
        location: { type, active: true, commanderLeagueLinks: { some: { leagueId } } },
        intent: "ADD_NEW", trashedAt: null, deletedAt: null, phase: { not: "CANCELLED" },
        OR: [
          { phase: { in: ["DRAFT", "CAPTURING", "PAUSED", "STOPPING"] } },
          { run: { candidates: { some: { ignored: false, receipt: { is: null } } } } },
        ],
      },
      orderBy: { batchNumber: "desc" },
      select: { id: true, batchNumber: true, phase: true, ownerPlayerId: true },
    }),
    prisma.commanderLeagueGameParticipant.findMany({
      where: { game: { leagueId, status: "COMPLETED", round: { monthNumber: month } } },
      select: { memberId: true },
    }),
  ]);
  const opening = await prisma.leagueOpening.findUnique({
    where: { leagueId_memberId_gameMonth: { leagueId, memberId: member.id, gameMonth: month } },
    include: {
      copies: {
        include: {
          corrections: { orderBy: { recordedAt: "asc" } },
          inventoryItem: { include: { card: true, currentOwner: { select: { displayName: true } } } },
        },
        orderBy: [{ inventoryItem: { card: { name: "asc" } } }, { id: "asc" }],
      },
    },
  });
  const isFinished = (id: string) => finished.some((row) => row.memberId === id);
  const canAdd = (id: string) => organizer || (me === id && !isFinished(id));
  const canScan = (m: Member) => !!m.user.playerId && canAdd(m.id) && (m.id === me || siteAdmin);
  const draft = readOpeningDraft(opening?.draft);
  const labels = new Map((await prisma.card.findMany({
    where: { id: { in: [
      ...draft.entries.map((entry) => entry.cardId),
      ...(opening?.copies.flatMap((copy) => copy.corrections.length
        ? [copy.originalCardId, ...copy.corrections.map((r) => r.correctedCardId)] : []) ?? []),
    ] } },
    select: { id: true, name: true, setCode: true, collectorNumber: true },
  })).map((card) => [card.id, `${card.name} · ${card.setCode.toUpperCase()} #${card.collectorNumber}`]));
  const fields = { memberId: member.id, gameMonth: month, revision: opening?.revision ?? 0 };
  const mine = member.id === me;
  const whose = mine ? "Your" : `${member.user.displayName}’s`;
  return (
    <>
      <section className="app-panel space-y-3 p-4">
        <div>
          <h2 className="text-xl font-semibold">Packs for the {monthName(month)} game</h2>
          <p className="text-sm text-[var(--app-muted)]">
            {round.boxes.length ? `Each player opens ${round.boxes.filter((box) => box.packsPerPlayer).map((box) => `${box.packsPerPlayer} ${productLabel(box.product)}`).join(" + ") || "no"} packs`
              : `${round.setCode ? productLabel(round.setCode) : "Set not chosen yet"} · ${round.packsPerPlayer === null ? "pack count not set" : `${round.packsPerPlayer} packs each`}`}
            {organizer && <>{" · "}<a className="underline" href={`/league/${leagueId}/season?tab=setup&month=${month}`}>Change</a></>}
          </p>
          {month === 1 && <p className="text-sm">Scan Command Tower, Sol Ring and Commander&apos;s Sphere with the first packs. Players bring their own basic lands.</p>}
        </div>
        <ul className="divide-y divide-[var(--app-border)]" aria-label="Players">
          {members.map((m) => {
            const row = openings.find((o) => o.memberId === m.id);
            const count = row?._count.copies ?? 0;
            // A batch already assigned to another month belongs on that month's page.
            const open = batches.filter((b) => b.ownerPlayerId === m.user.playerId &&
              readOpeningDraft(row?.draft).batches.includes(b.id));
            const status = [
              count ? `${count} ${count === 1 ? "card" : "cards"} added` : "",
              row && readOpeningDraft(row.draft).entries.length ? "list saved, not added" : "",
              !count && !open.length && absences.some((a) => a.memberId === m.id) ? "packs set aside after an absence" : "",
            ].filter(Boolean).join(" · ") || (open.length ? "" : "No cards yet");
            return (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <a className="font-semibold underline" aria-current={m.id === member.id ? "true" : undefined}
                    href={`/league/${leagueId}/season?tab=openings&month=${month}&player=${m.id}#packs`}>
                    {m.user.displayName}{m.id === me ? " (you)" : ""}
                  </a>
                  <p className="text-sm text-[var(--app-muted)]">
                    {status}
                    {open.map((b, i) => (
                      <span key={b.id}>{(status || i) ? " · " : ""}
                        {m.id === me || adminMode
                          ? <a className="underline" href={`/imports/scan?batch=${b.id}`}>Finish batch {b.batchNumber}</a>
                          : `Batch ${b.batchNumber}`} ({acquisitionPhaseLabel(b.phase).toLowerCase()})
                      </span>
                    ))}
                  </p>
                </div>
                {canScan(m) && (
                  <LeaguePageForm action={scanPacksForPlayer}>
                    <input type="hidden" name="leagueId" value={leagueId} />
                    <input type="hidden" name="memberId" value={m.id} />
                    <input type="hidden" name="month" value={month} />
                    <SubmitButton pendingLabel="Opening scanner…"
                      className={m.id !== me ? filterButtonClass : filterPrimaryButtonClass}>
                      {m.id === me ? "Scan my packs" : `Scan for ${m.user.displayName}`}
                    </SubmitButton>
                  </LeaguePageForm>
                )}
              </li>
            );
          })}
        </ul>
        {organizer && siteAdmin && !adminMode && <p className="text-sm">Scanning for another player turns on Admin mode, the same as Scan as.</p>}
      </section>
      <section id="packs" className="app-panel scroll-mt-4 space-y-4 p-4">
        <div>
          <h2 className="text-xl font-semibold">{whose} cards from these packs</h2>
          {opening?.submittedAt && (
            <p className="text-sm text-[var(--app-muted)]">
              {opening.copies.length} {opening.copies.length === 1 ? "card" : "cards"} · opened in {monthName(opening.openingMonth)} · first added{" "}
              <ViewerTime value={opening.submittedAt} />
            </p>
          )}
        </div>
        {opening?.errorFlag && (organizer || mine) && (
          <p role="status" className="rounded border border-amber-700 p-2">Reported for the organizer: {opening.errorFlag}</p>
        )}
        {!opening?.copies.length && <p>No cards added for this game yet.</p>}
        {!!opening?.copies.length && (
          <ul className="divide-y divide-[var(--app-border)]">
            {opening.copies.map((copy) => {
              const { card, foilStatus, currentOwner, currentOwnerId } = copy.inventoryItem;
              return (
                <li key={copy.id} className="space-y-1 py-2">
                  <CardLink className="card-link font-semibold" name={card.name} cardId={card.id} finish={foilStatus} />
                  {" · "}{card.setCode.toUpperCase()} #{card.collectorNumber}
                  {foilStatus !== "NONFOIL" && ` · ${foilStatus === "FOIL" ? "Foil" : "Etched"}`}
                  {currentOwnerId !== member.user.playerId && ` · now held by ${currentOwner.displayName}`}{" "}
                  <Link className="text-sm underline" href={`/league/${leagueId}/season/copies/${copy.id}`}
                    aria-label={`History for ${card.name}`}>History</Link>
                  {!!copy.corrections.length && (
                    <p className="text-sm text-[var(--app-muted)]">
                      Printing corrected from {labels.get(copy.originalCardId)}
                    </p>
                  )}
                  {organizer && (
                    <details>
                      <summary className="cursor-pointer text-sm">Wrong printing?</summary>
                      <SeasonForm view={view} action="correct" submit="Save printing"
                        fields={{ copyId: copy.id, previousCardId: copy.inventoryItem.cardId }}>
                        <SeasonPrintingPicker leagueId={leagueId} initialQuery={card.name} />
                      </SeasonForm>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {canAdd(member.id) && (
          <details open={!!draft.entries.length} className="border-t border-[var(--app-border)] pt-3">
            <summary className="cursor-pointer font-semibold">Add cards without scanning</summary>
            <div className="mt-3">
              <SeasonForm view={view} action="addOpening" fields={fields} submit="Add to League inventory"
                pending="Adding cards…" tone="primary" secondary={{ action: "saveOpening", label: "Save list for later" }}>
                <OpeningEntries setCode={round.boxes.length ? round.boxes.flatMap((box) => box.product ?? []).join(",") : round.setCode} key={`${member.id}-${month}-${opening?.revision ?? 0}`} leagueId={leagueId}
                  initial={draft.entries.map((entry) => ({ ...entry, label: labels.get(entry.cardId) ?? entry.cardId }))} />
              </SeasonForm>
            </div>
          </details>
        )}
        {!!opening?.submittedAt && mine && !organizer && (
          <details className="border-t border-[var(--app-border)] pt-3">
            <summary className="cursor-pointer font-semibold">Report a wrong card</summary>
            <div className="mt-3">
              <SeasonForm view={view} action="flagOpening" fields={fields} submit="Send to organizer">
                <label>
                  What is wrong?
                  <input name="errorFlag" required maxLength={1000} className={cn(filterInputClass, "block w-full")} />
                </label>
              </SeasonForm>
            </div>
          </details>
        )}
      </section>
    </>
  );
}
