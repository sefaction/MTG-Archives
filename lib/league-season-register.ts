import { field, type SeasonContext } from "./league-season";
import { bulkReservations } from "./bulk-cleanup-service";
import { recordInventoryAudit } from "./inventory-audit";

const REGISTER_LIMIT = 200;

/** Makes every card already in a player's League storage tradeable, one physical copy at a time. */
export async function registerSeasonStock(ctx: SeasonContext, form: FormData) {
  const owner = ctx.league.members.find((m) => m.id === field(form, "memberId"));
  if (!owner?.user.playerId || (owner.id !== ctx.member.id && !ctx.organizer))
    throw new Error("Only the owner or organizer may register existing stock.");
  const lots = await ctx.tx.inventoryItem.findMany({
    where: {
      currentOwnerId: owner.user.playerId,
      quantity: { gt: 0 },
      seasonCopy: null,
      location: { active: true, kind: "NORMAL", type: ctx.type, commanderLeagueLinks: { some: { leagueId: ctx.league.id } } },
    },
    orderBy: { id: "asc" },
    select: { id: true, quantity: true },
  });
  let left = REGISTER_LIMIT;
  const reserved = await bulkReservations(ctx.tx, lots.map((lot) => lot.id));
  for (const lot of lots) {
    for (let free = lot.quantity - (reserved.get(lot.id) ?? 0); free > 0 && left > 0; free--, left--) {
      const { updatedAt } = await ctx.tx.inventoryItem.findUniqueOrThrow({ where: { id: lot.id }, select: { updatedAt: true } });
      const one = new FormData();
      one.set("inventoryItemId", lot.id);
      one.set("revision", updatedAt.toISOString());
      await registerSeasonCopy(ctx, one);
    }
  }
  if (left === REGISTER_LIMIT) throw new Error("There are no cards left to make tradeable.");
}

// Register just one existing physical card. Keep the lot's condition, finish,
// language and opener, and preserve its original row for prior audit references.
export async function registerSeasonCopy(ctx: SeasonContext, form: FormData) {
  const itemId = field(form, "inventoryItemId");
  const { tx } = ctx;
  await tx.$queryRaw`SELECT id FROM "InventoryItem" WHERE id = ${itemId} FOR UPDATE`;
  const item = await tx.inventoryItem.findFirstOrThrow({
    where: {
      id: itemId,
      quantity: { gt: 0 },
      seasonCopy: null,
      location: {
        active: true,
        kind: "NORMAL",
        type: ctx.type,
        commanderLeagueLinks: { some: { leagueId: ctx.league.id } },
      },
    },
  });
  if (item.updatedAt.toISOString() !== field(form, "revision"))
    throw new Error(
      "This inventory stack changed. Refresh before registering a copy.",
    );
  const owner = ctx.league.members.find(
    (m) => m.user.playerId === item.currentOwnerId,
  );
  if (!owner || (owner.id !== ctx.member.id && !ctx.organizer))
    throw new Error("Only the owner or organizer may register existing stock.");
  const reserved = (await bulkReservations(tx, [itemId])).get(itemId) ?? 0;
  if (item.quantity <= reserved)
    throw new Error("All copies are reserved in an existing trade.");
  let inventoryItemId = item.id;
  if (item.quantity > 1) {
    await tx.$queryRaw`SELECT set_config('mtg.registering_existing_league_stock', ${ctx.league.id}, true)`;
    await tx.inventoryItem.update({
      where: { id: itemId },
      data: { quantity: { decrement: 1 } },
    });
    const { id: _id, updatedAt: _updated, ...facts } = item;
    const unit = await tx.inventoryItem.create({
      data: { ...facts, quantity: 1 },
    });
    inventoryItemId = unit.id;
    await recordInventoryAudit({
      tx,
      inventoryItemId: item.id,
      actingUserId: ctx.userId,
      action: "league_copy_split",
      before: { quantity: item.quantity },
      after: { quantity: item.quantity - 1 },
      metadata: { inventoryItemId: unit.id },
    });
  }
  await tx.leagueOpeningCopy.create({
    data: {
      leagueId: ctx.league.id,
      inventoryItemId,
      originalCardId: item.cardId,
      sourceInventoryItemId: item.id,
    },
  });
  await recordInventoryAudit({
    tx,
    inventoryItemId,
    actingUserId: ctx.userId,
    action: "league_copy_registered",
    metadata: { sourceInventoryItemId: item.id, leagueId: ctx.league.id },
  });
}
