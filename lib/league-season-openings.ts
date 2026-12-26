import { field, whole, type SeasonContext } from "./league-season";
import { personalSeasonLocation } from "./league-season-storage";
import { fulfillSeasonWishes } from "./league-season-trades";
import { writeInventoryReceipt } from "./inventory-receipt";
import { lockAndReadInventoryCapacity } from "./inventory-capacity";
import { recordInventoryAudit } from "./inventory-audit";
import {
  openedInMonth,
  openingEntriesSchema,
  openingForBatch,
  openingJson,
  readOpeningDraft,
  requireOpenOpening,
} from "./league-opening-record";

function openingMember(ctx: SeasonContext, memberId: string) {
  const member = ctx.league.members.find((m) => m.id === memberId);
  const playerId = member?.user.playerId;
  if (!playerId || (ctx.member.id !== memberId && !ctx.organizer))
    throw new Error("Select your own opening.");
  return playerId;
}

/** Saves a hand-typed list for later, or adds its cards to League inventory now. */
export async function updateOpening(ctx: SeasonContext, form: FormData, action: string) {
  const memberId = field(form, "memberId");
  const playerId = openingMember(ctx, memberId);
  const leagueId = ctx.league.id,
    gameMonth = whole(form, "gameMonth", 1, 12);
  const where = { leagueId_memberId_gameMonth: { leagueId, memberId, gameMonth } };
  const opening = await ctx.tx.leagueOpening.findUnique({ where });
  if (action === "flagOpening") {
    const errorFlag = field(form, "errorFlag");
    if (!opening?.submittedAt || !errorFlag || errorFlag.length > 1000)
      throw new Error("Describe the printing that needs correction.");
    await ctx.tx.leagueOpening.update({ where, data: { errorFlag } });
    return;
  }
  if (whole(form, "revision", 0, 2147483647) !== (opening?.revision ?? 0))
    throw new Error("Someone else changed these packs. Reload the page to see the current cards.");
  await requireOpenOpening(ctx.tx, leagueId, memberId, gameMonth, ctx.organizer);
  const entries = openingEntriesSchema.parse(JSON.parse(field(form, "entries") || "[]"));
  const draft = readOpeningDraft(opening?.draft);
  if (action === "saveOpening") {
    const saved = openingJson({ ...draft, entries });
    await ctx.tx.leagueOpening.upsert({
      where,
      create: {
        leagueId, memberId, gameMonth, openingMonth: openedInMonth(gameMonth),
        createdByUserId: ctx.userId, draft: saved, revision: 1,
      },
      update: { draft: saved, revision: { increment: 1 } },
    });
    return;
  }
  if (!entries.length) throw new Error("Find at least one card to add first.");
  const location = await personalSeasonLocation(ctx.tx, playerId, ctx.type);
  const capacity = await lockAndReadInventoryCapacity(ctx.tx, {
    ownerPlayerId: playerId, locationId: location.id, section: null,
  });
  const total = entries.reduce((sum, row) => sum + row.quantity, 0);
  if (capacity.totalCapacity !== null && capacity.totalQuantity + total > capacity.totalCapacity)
    throw new Error("The season location has insufficient capacity.");
  const cards = await ctx.tx.card.findMany({ where: { id: { in: entries.map((e) => e.cardId) } } });
  const now = new Date();
  const recorded = openingJson({ ...draft, entries: [], added: [...draft.added, ...entries] });
  const saved = await ctx.tx.leagueOpening.upsert({
    where,
    create: {
      leagueId, memberId, gameMonth, openingMonth: openedInMonth(gameMonth), createdByUserId: ctx.userId,
      draft: recorded, revision: 1, submittedAt: now, submittedByUserId: ctx.userId,
    },
    update: {
      draft: recorded, revision: { increment: 1 },
      submittedAt: opening?.submittedAt ?? now, submittedByUserId: opening?.submittedByUserId ?? ctx.userId,
    },
  });
  const names = new Set<string>();
  for (const entry of entries) {
    const card = cards.find((c) => c.id === entry.cardId);
    if (
      !card ||
      card.digital ||
      (Array.isArray(card.finishes) &&
        card.finishes.length &&
        !card.finishes.includes(entry.finish.toLowerCase()))
    )
      throw new Error(`${card?.name ?? "A card"} is not available in that finish. Choose another printing or finish.`);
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
          metadata: { openingId: saved.id },
        },
      });
      await ctx.tx.leagueOpeningCopy.create({
        data: { leagueId, openingId: saved.id, originalCardId: card.id, inventoryItemId: inventory.id },
      });
    }
  }
  await fulfillSeasonWishes(ctx, memberId, [...names]);
}

/** Chooses which month's packs a scan batch belongs to, before its cards are added. */
export async function linkOpeningScan(ctx: SeasonContext, form: FormData, adminMode: boolean) {
  const { tx, league } = ctx;
  const gameMonth = whole(form, "gameMonth", 1, 12);
  const session = await tx.acquisitionSession.findFirst({
    where: {
      id: field(form, "batchId"), intent: "ADD_NEW", trashedAt: null, deletedAt: null,
      location: { active: true, type: ctx.type, commanderLeagueLinks: { some: { leagueId: league.id } } },
    },
    select: { id: true, ownerPlayerId: true, run: { select: { candidates: { where: { receipt: { isNot: null } }, take: 1, select: { id: true } } } } },
  });
  const member = league.members.find((m) => m.user.playerId === session?.ownerPlayerId);
  if (!session || !member || (member.id !== ctx.member.id && !(ctx.organizer && adminMode)))
    throw new Error("This scan batch is not in a League location you can change.");
  if (session.run?.candidates.length)
    throw new Error("Cards from this batch were already added, so its month cannot change.");
  await requireOpenOpening(tx, league.id, member.id, gameMonth, ctx.organizer);
  const previous = await openingForBatch(tx, member.id, session.id);
  if (previous?.gameMonth === gameMonth) return;
  if (previous) {
    const draft = readOpeningDraft(previous.draft);
    await tx.leagueOpening.update({
      where: { id: previous.id },
      data: {
        draft: openingJson({ ...draft, batches: draft.batches.filter((id) => id !== session.id) }),
        revision: { increment: 1 },
        ...(previous.scanSessionId === session.id ? { scanSessionId: null } : {}),
      },
    });
  }
  const where = { leagueId_memberId_gameMonth: { leagueId: league.id, memberId: member.id, gameMonth } };
  const draft = readOpeningDraft((await tx.leagueOpening.findUnique({ where, select: { draft: true } }))?.draft);
  const saved = openingJson({ ...draft, batches: [...draft.batches, session.id] });
  await tx.leagueOpening.upsert({
    where,
    create: {
      leagueId: league.id, memberId: member.id, gameMonth, openingMonth: openedInMonth(gameMonth),
      createdByUserId: ctx.userId, draft: saved, revision: 1,
    },
    update: { draft: saved, revision: { increment: 1 } },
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
