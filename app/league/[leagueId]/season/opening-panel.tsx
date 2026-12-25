import Link from "next/link";
import { CardLink } from "@/components/CardLink";
import { ViewerTime } from "@/components/ViewerTime";
import { cn, filterInputClass, filterSelectClass } from "@/components/filterStyles";
import { prisma } from "@/lib/prisma";
import type { OpeningDraft } from "@/lib/league-season-openings";
import {
  OpeningEntries,
  SeasonPrintingPicker,
} from "@/components/league/SeasonPrintingPicker";
import {
  SeasonForm,
  type SeasonView,
  MonthOptions,
  monthName,
} from "./forms";

export async function OpeningPanel({
  view,
  member,
  me,
  organizer,
  type,
  adminMode,
}: {
  view: SeasonView;
  member: {
    id: string;
    user: { displayName: string; playerId: string | null };
  };
  me: string;
  organizer: boolean;
  type: string;
  adminMode: boolean;
}) {
  const { leagueId, month } = view;
  const opening = await prisma.leagueOpening.findUnique({
    where: {
      leagueId_memberId_gameMonth: {
        leagueId,
        memberId: member.id,
        gameMonth: month,
      },
    },
    include: {
      scanSession: { select: { batchNumber: true } },
      copies: {
        include: {
          corrections: { orderBy: { recordedAt: "asc" } },
          inventoryItem: {
            include: {
              card: true,
              currentOwner: { select: { displayName: true } },
            },
          },
        },
        orderBy: { id: "asc" },
      },
    },
  });
  const canEdit = organizer || me === member.id;
  if (!opening?.submittedAt && !canEdit)
    return <p>This player&apos;s opening has not been submitted.</p>;
  const draft = opening?.draft as OpeningDraft | undefined;
  const printIds = new Set([
    ...(draft?.entries.map((e) => e.cardId) ?? []),
    ...(opening?.copies.flatMap((c) => [
      c.originalCardId,
      ...c.corrections.flatMap((r) => [r.previousCardId, r.correctedCardId]),
    ]) ?? []),
  ]);
  const cards = await prisma.card.findMany({
    where: { id: { in: [...printIds] } },
    select: { id: true, name: true, setCode: true, collectorNumber: true },
  });
  const label = (c: (typeof cards)[number]) =>
    `${c.name} · ${c.setCode.toUpperCase()} #${c.collectorNumber}`;
  const labels = new Map(cards.map((c) => [c.id, label(c)]));
  const fields = {
    memberId: member.id,
    gameMonth: month,
    revision: opening?.revision ?? 0,
  };
  const batches =
    !opening?.submittedAt &&
    canEdit &&
    member.user.playerId &&
    (me === member.id || adminMode)
      ? await prisma.acquisitionSession.findMany({
          where: {
            ownerPlayerId: member.user.playerId,
            location: { type, active: true },
            intent: "ADD_NEW",
            trashedAt: null,
            deletedAt: null,
            OR: [
              { leagueOpening: null },
              { leagueOpening: { id: opening?.id ?? "" } },
            ],
          },
          select: { batchNumber: true, phase: true },
          orderBy: { batchNumber: "desc" },
        })
      : [];
  return (
    <section className="app-panel space-y-4 p-4">
      <h2 className="text-xl font-semibold">
        {member.user.displayName} · Packs for the {monthName(month)} game
      </h2>
      {month === 1 && (
        <p>
          Include Command Tower, Sol Ring, and Commander&apos;s Sphere with the
          first packs. Players supply their own basic lands.
        </p>
      )}
      {opening?.submittedAt ? (
        <>
          <p>
            Opened in {monthName(opening.openingMonth)} · Submitted{" "}
            <ViewerTime value={opening.submittedAt} /> · {opening.copies.length}{" "}
            physical copies
            {opening.scanSession &&
              ` · Scan batch #${opening.scanSession.batchNumber}`}
          </p>
          {opening.errorFlag && (
            <p role="status">Flagged printing · {opening.errorFlag}</p>
          )}
          <ul className="divide-y">
            {opening.copies.map((c) => (
              <li key={c.id} className="py-2">
                <CardLink
                  className="card-link font-semibold"
                  name={c.inventoryItem.card.name}
                  cardId={c.inventoryItem.card.id}
                  finish={c.inventoryItem.foilStatus}
                />{" "}
                · {c.inventoryItem.card.setCode.toUpperCase()} #
                {c.inventoryItem.card.collectorNumber}{" "}
                <Link
                  className="text-sm underline"
                  href={`/league/${leagueId}/season/copies/${c.id}`}
                  aria-label={`Copy history for ${label(c.inventoryItem.card)}`}
                >
                  (copy history)
                </Link>{" "}
                · {c.inventoryItem.foilStatus} · Held by{" "}
                {c.inventoryItem.currentOwner.displayName}
                {!!c.corrections.length && (
                  <details>
                    <summary>Printing history</summary>
                    <p>Submitted as {labels.get(c.originalCardId)}</p>
                    {c.corrections.map((r) => (
                      <p key={r.id}>
                        <ViewerTime value={r.recordedAt} /> ·{" "}
                        {labels.get(r.previousCardId)} →{" "}
                        {labels.get(r.correctedCardId)}
                      </p>
                    ))}
                  </details>
                )}
                {organizer && (
                  <details>
                    <summary>Correct printing</summary>
                    <SeasonForm
                      view={view}
                      action="correct"
                      fields={{
                        copyId: c.id,
                        previousCardId: c.inventoryItem.cardId,
                      }}
                      submit="Save printing correction"
                    >
                      <SeasonPrintingPicker
                        leagueId={leagueId}
                        initialQuery={c.inventoryItem.card.name}
                      />
                    </SeasonForm>
                  </details>
                )}
              </li>
            ))}
          </ul>
          {canEdit && (
            <SeasonForm
              view={view}
              action="flagOpening"
              fields={fields}
              submit="Flag printing for organizer"
            >
              <label>
                Printing to check
                <input
                  name="errorFlag"
                  required
                  maxLength={1000}
                  className={cn(filterInputClass, "block w-full")}
                />
              </label>
            </SeasonForm>
          )}
        </>
      ) : (
        <>
          <SeasonForm
            view={view}
            action="saveOpening"
            fields={fields}
            submit="Save opening draft"
          >
            <label>
              Opening month{" "}
              <select
                name="openingMonth"
                className={filterSelectClass}
                defaultValue={opening?.openingMonth ?? Math.max(1, month - 1)}
              >
                <MonthOptions />
              </select>
            </label>
            <p>
              <a className="underline" href="/imports/scan" target="_blank" rel="noopener noreferrer">
                Open Archive scanner in a new tab
              </a>{" "}
              · Scan into this player&apos;s {type} location and finish
              reviewing the batch before attaching it here.
            </p>
            <label>
              Reviewed scan batch{" "}
              <select
                name="batchNumber"
                className={filterSelectClass}
                defaultValue={opening?.scanSession?.batchNumber ?? ""}
              >
                <option value="">Card list only</option>
                {batches.map((b) => (
                  <option key={b.batchNumber} value={b.batchNumber}>
                    #{b.batchNumber} · {b.phase.toLowerCase()}
                  </option>
                ))}
              </select>
            </label>
            <OpeningEntries
              key={`${member.id}-${month}-${opening?.revision ?? 0}`}
              leagueId={leagueId}
              initial={(draft?.entries ?? []).map((e) => ({
                ...e,
                label: labels.get(e.cardId) ?? e.cardId,
              }))}
            />
          </SeasonForm>
          {draft && (
            <div className="space-y-2 border-t pt-3">
              <h3 className="font-semibold">Saved draft</h3>
              <p>
                {draft.entries.reduce((n, e) => n + e.quantity, 0)} listed cards
                · {draft.scanCards.length} scanned cards
              </p>
              {!!draft.scanCards.length && (
                <details>
                  <summary>Reviewed scan list</summary>
                  {draft.scanCards.map((c) => (
                    <p key={c.photoId}>
                      <CardLink name={c.name} cardId={c.cardId} setCode={c.setCode}
                        collectorNumber={c.collectorNumber}
                        finish={c.finish === "FOIL" || c.finish === "ETCHED" ? c.finish : "NONFOIL"} />
                      {" "}· {c.setCode} #{c.collectorNumber} · {c.finish}
                    </p>
                  ))}
                </details>
              )}
              <SeasonForm
                view={view}
                action="submitOpening"
                fields={fields}
                submit="Submit saved opening to inventory"
                pending="Adding cards…"
                tone="primary"
                confirm="Submit this opening? The cards are added to League inventory and the list is locked. Only the organizer can correct a printing afterwards."
              />
            </div>
          )}
        </>
      )}
    </section>
  );
}
