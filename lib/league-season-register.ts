import { field, type SeasonContext } from "./league-season";
import { bulkReservations } from "./bulk-cleanup-service";
import { recordInventoryAudit } from "./inventory-audit";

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
