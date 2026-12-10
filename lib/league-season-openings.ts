import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { field, whole, type SeasonContext } from "./league-season";
import { personalSeasonLocation } from "./league-season-storage";
import { fulfillSeasonWishes } from "./league-season-trades";
import { writeInventoryReceipt } from "./inventory-receipt";
import { lockAndReadInventoryCapacity } from "./inventory-capacity";
import { recordInventoryAudit } from "./inventory-audit";
import {
  previewAcquisitionCommitInTransaction,
  commitAcquisitionCardsInTransaction,
} from "./acquisition-commit-service";

const manualEntry = z.object({
  cardId: z.string().min(1),
  quantity: z.number().int().min(1).max(999),
  finish: z.enum(["NONFOIL", "FOIL", "ETCHED"]),
});
const draftSchema = z.object({
  entries: z.array(manualEntry),
  scanCards: z.array(
    z
      .object({
        photoId: z.string(),
        name: z.string(),
        cardId: z.string(),
        setCode: z.string(),
        collectorNumber: z.string(),
        finish: z.string(),
        language: z.string(),
        condition: z.string(),
      })
      .passthrough(),
  ),
});
export type OpeningDraft = z.infer<typeof draftSchema>;
const json = (value: unknown): Prisma.InputJsonValue =>
  JSON.parse(JSON.stringify(value));

async function previewScan(
  ctx: SeasonContext,
  batch: number,
  playerId: string,
  locationId: string,
  adminMode: boolean,
) {
  await ctx.tx
    .$queryRaw`SELECT id FROM "AcquisitionSession" WHERE "batchNumber" = ${batch} AND "ownerPlayerId" = ${playerId} AND "locationId" = ${locationId} FOR UPDATE`;
  const session = await ctx.tx.acquisitionSession.findFirst({
    where: {
      batchNumber: batch,
      ownerPlayerId: playerId,
      locationId,
      intent: "ADD_NEW",
      trashedAt: null,
      deletedAt: null,
    },
    include: {
      run: {
        select: {
          candidates: {
            where: { ignored: false, excluded: false },
            select: { physicalId: true, receipt: true },
          },
          slots: {
            select: {
              id: true,
              generation: true,
              photos: {
                where: { side: "FRONT", ready: true, purgedAt: null },
                select: { id: true, generation: true },
              },
            },
          },
        },
      },
    },
  });
  if (!session?.run || session.run.candidates.some((c) => c.receipt))
    throw new Error(
      "Choose a reviewed, uncommitted scan batch for this player's season location.",
    );
  const slots = new Map(session.run.slots.map((s) => [s.id, s]));
  const photoIds = session.run.candidates.map((c) => {
    const slot = slots.get(c.physicalId);
    const photo = slot?.photos.find((p) => p.generation === slot.generation);
    if (!photo)
      throw new Error(
        "Finish reviewing every physical card in this scan batch first.",
      );
    return photo.id;
  });
  if (!photoIds.length) throw new Error("This batch has no reviewed cards.");
  const selection = { photoIds, locationId, section: session.section };
  const actor = { userId: ctx.userId, adminMode };
  const preview = await previewAcquisitionCommitInTransaction(
    ctx.tx,
    actor,
    session.id,
    selection,
  );
  if (preview.overfill)
    throw new Error("The selected season location has insufficient capacity.");
  if (
    preview.cards.some((c) => c.openerPlayerId && c.openerPlayerId !== playerId)
  )
    throw new Error(
      "A reviewed card has a different opener. Correct the scan first.",
    );
  return { preview, selection, session, actor };
}

export async function updateOpening(
  ctx: SeasonContext,
  form: FormData,
  action: string,
  adminMode: boolean,
) {
  const memberId = field(form, "memberId");
  const member = ctx.league.members.find((m) => m.id === memberId);
  const playerId = member?.user.playerId;
  if (!playerId || (ctx.member.id !== memberId && !ctx.organizer))
    throw new Error("Select your own opening.");
  const leagueId = ctx.league.id,
    gameMonth = whole(form, "gameMonth", 1, 12);
  const where = {
    leagueId_memberId_gameMonth: { leagueId, memberId, gameMonth },
  };
  const opening = await ctx.tx.leagueOpening.findUnique({
    where,
    include: { scanSession: { select: { batchNumber: true } } },
  });
  if (action === "flagOpening") {
    const errorFlag = field(form, "errorFlag");
    if (!opening?.submittedAt || !errorFlag || errorFlag.length > 1000)
      throw new Error("Describe the printing that needs correction.");
    await ctx.tx.leagueOpening.update({ where, data: { errorFlag } });
    return;
  }
  if (opening?.submittedAt)
    throw new Error("This opening has already been submitted.");
  if (whole(form, "revision", 0, 2147483647) !== (opening?.revision ?? 0))
    throw new Error("The opening draft changed. Reload it before editing.");
  const location = await personalSeasonLocation(ctx.tx, playerId, ctx.type);
  if (action === "saveOpening") {
    const openingMonth = whole(form, "openingMonth", 1, 12);
    const entries = z
      .array(manualEntry)
      .parse(JSON.parse(field(form, "entries") || "[]"));
    const batch = field(form, "batchNumber");
    const scan = batch
      ? await previewScan(
          ctx,
          whole(form, "batchNumber", 1, 2147483647),
          playerId,
          location.id,
          adminMode,
        )
      : null;
    const draft = json({ entries, scanCards: scan?.preview.cards ?? [] });
    const data = {
      openingMonth,
      draft,
      scanSessionId: scan?.session.id ?? null,
    };
    await ctx.tx.leagueOpening.upsert({
      where,
      create: {
        ...data,
        leagueId,
        memberId,
        gameMonth,
        createdByUserId: ctx.userId,
        revision: 1,
      },
      update: { ...data, revision: { increment: 1 } },
    });
    return;
  }
  if (!opening)
    throw new Error("Save and review the opening draft before submitting.");
  const draft = draftSchema.parse(opening.draft);
  if (!draft.entries.length && !draft.scanCards.length)
    throw new Error("Add at least one card or a reviewed scan batch.");
  const scan = opening.scanSession
    ? await previewScan(
        ctx,
        opening.scanSession.batchNumber,
        playerId,
        location.id,
        adminMode,
      )
    : null;
  if (
    (scan &&
      !draft.scanCards.every((saved, i) => {
        const current = scan.preview.cards[i];
        return (
          current &&
          Object.entries(saved).every(
            ([key, value]) =>
              (current as Record<string, unknown>)[key] === value,
          )
        );
      })) ||
    (scan?.preview.count ?? 0) !== draft.scanCards.length
  )
    throw new Error(
      "The scan changed. Save a fresh draft and review it before submitting.",
    );
  const capacity = await lockAndReadInventoryCapacity(ctx.tx, {
    ownerPlayerId: playerId,
    locationId: location.id,
    section: null,
  });
  const total = draft.entries.reduce(
    (sum, row) => sum + row.quantity,
    scan?.preview.count ?? 0,
  );
  if (
    capacity.totalCapacity !== null &&
    capacity.totalQuantity + total > capacity.totalCapacity
  )
    throw new Error("The season location has insufficient capacity.");
  const cards = await ctx.tx.card.findMany({
    where: { id: { in: draft.entries.map((e) => e.cardId) } },
  });
  const names = new Set<string>();
  if (scan) {
    const receipt = await commitAcquisitionCardsInTransaction(
      ctx.tx,
      scan.actor,
      scan.session.id,
      {
        ...scan.selection,
        previewToken: scan.preview.token,
        requestKey: randomUUID(),
        overfillReason: null,
      },
      { openerPlayerId: playerId },
    );
    const stock = await ctx.tx.inventoryItem.findMany({
      where: { id: { in: receipt.inventoryItemIds } },
    });
    await ctx.tx.leagueOpeningCopy.createMany({
      data: stock.map((item) => ({
        leagueId,
        inventoryItemId: item.id,
        originalCardId: item.cardId,
        openingId: opening.id,
      })),
    });
    for (const card of scan.preview.cards) names.add(card.name);
  }
  for (const entry of draft.entries) {
    const card = cards.find((c) => c.id === entry.cardId);
    if (
      !card ||
      card.digital ||
      (Array.isArray(card.finishes) &&
        card.finishes.length &&
        !card.finishes.includes(entry.finish.toLowerCase()))
    )
      throw new Error("Choose a paper printing with an available finish.");
    names.add(card.name);
    for (let i = 0; i < entry.quantity; i++) {
      const { inventory } = await writeInventoryReceipt(ctx.tx, {
        merge: null,
        lot: {
          cardId: card.id,
          quantity: 1,
          currentOwnerId: playerId,
          originalOpenerId: playerId,
          foilStatus: entry.finish,
          sourceType: "MANUAL",
          condition: "NM",
          language: card.lang || "EN",
          locationId: location.id,
          locationSection: null,
          notes: null,
          acquiredFromPullId: null,
          roundId: null,
        },
        audit: {
          action: "league_opening_submitted",
          actingUserId: ctx.userId,
          metadata: { openingId: opening.id },
        },
      });
      await ctx.tx.leagueOpeningCopy.create({
        data: {
          leagueId,
          openingId: opening.id,
          originalCardId: card.id,
          inventoryItemId: inventory.id,
        },
      });
    }
  }
  await fulfillSeasonWishes(ctx, memberId, [...names]);
  await ctx.tx.leagueOpening.update({
    where,
    data: {
      submittedAt: new Date(),
      submittedByUserId: ctx.userId,
      revision: { increment: 1 },
    },
  });
}

export async function correctPrinting(ctx: SeasonContext, form: FormData) {
  ctx.requireOrganizer();
  const copy = await ctx.tx.leagueOpeningCopy.findFirstOrThrow({
    where: { id: field(form, "copyId"), opening: { leagueId: ctx.league.id } },
    include: { inventoryItem: { include: { card: true } } },
  });
  const item = copy.inventoryItem;
  const card = await ctx.tx.card.findUniqueOrThrow({
    where: { id: field(form, "cardId") },
  });
  if (item.cardId !== field(form, "previousCardId"))
    throw new Error("The printing has changed. Review the current copy.");
  if (
    card.digital ||
    card.id === item.cardId ||
    card.name.toLowerCase() !== item.card.name.toLowerCase() ||
    (card.oracleId &&
      item.card.oracleId &&
      card.oracleId !== item.card.oracleId) ||
    (Array.isArray(card.finishes) &&
      card.finishes.length &&
      !card.finishes.includes(item.foilStatus.toLowerCase()))
  )
    throw new Error(
      "Choose another paper printing of the same card that supports this copy's finish.",
    );
  await ctx.tx
    .$queryRaw`SELECT set_config('mtg.league_copy_write', ${item.id}, true)`;
  await ctx.tx.inventoryItem.update({
    where: { id: item.id },
    data: { cardId: card.id, language: card.lang ?? item.language },
  });
  await ctx.tx.leaguePrintingCorrection.create({
    data: {
      copyId: copy.id,
      previousCardId: item.cardId,
      correctedCardId: card.id,
      actorUserId: ctx.userId,
    },
  });
  await recordInventoryAudit({
    tx: ctx.tx,
    inventoryItemId: item.id,
    actingUserId: ctx.userId,
    action: "league_printing_corrected",
    before: { cardId: item.cardId },
    after: { cardId: card.id },
    metadata: { openingId: copy.openingId },
  });
  if (copy.openingId)
    await ctx.tx.leagueOpening.update({
      where: { id: copy.openingId },
      data: { errorFlag: null },
    });
}
