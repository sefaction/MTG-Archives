import { Prisma, TradeWishlistStatus } from "@prisma/client";
import { buildPublicInventoryWhere } from "./public-collection";
import { recordTradeWishlistNotificationActivity } from "./wishlist-notification-digests";
type Actor = { id: string; playerId: string | null };
export async function readPublicWishTarget(
  tx: Prisma.TransactionClient,
  user: Actor,
  inventoryItemId: string,
) {
  if (!user.playerId)
    throw new Error("Your account is not linked to an inventory owner.");
  const item = await tx.inventoryItem.findFirst({
    where: {
      ...buildPublicInventoryWhere({}),
      id: inventoryItemId,
      quantity: { gt: 0 },
    },
    include: {
      card: true,
      currentOwner: true,
    },
  });
  if (!item) throw new Error("That public inventory item is not available.");
  if (item.currentOwnerId === user.playerId)
    throw new Error("You cannot trade-wishlist your own card.");

  return item;
}
export async function savePublicTradeWish(
  tx: Prisma.TransactionClient,
  user: Actor,
  inventoryItemId: string,
  quantity: number,
  notes: string | null | undefined,
) {
  const item = await readPublicWishTarget(tx, user, inventoryItemId);
  const existing = await tx.tradeWishlistItem.findUnique({
    where: {
      ownerUserId_targetOwnerPlayerId_cardId: {
        ownerUserId: user.id,
        targetOwnerPlayerId: item.currentOwnerId,
        cardId: item.cardId,
      },
    },
    select: { quantity: true, status: true },
  });
  const wishlistItem = await tx.tradeWishlistItem.upsert({
    where: {
      ownerUserId_targetOwnerPlayerId_cardId: {
        ownerUserId: user.id,
        targetOwnerPlayerId: item.currentOwnerId,
        cardId: item.cardId,
      },
    },
    create: {
      ownerUserId: user.id,
      targetOwnerPlayerId: item.currentOwnerId,
      targetInventoryItemId: item.id,
      cardId: item.cardId,
      quantity,
      notes,
      status: TradeWishlistStatus.OPEN,
    },
    update: {
      quantity,
      targetInventoryItemId: item.id,
      notes,
      status: TradeWishlistStatus.OPEN,
    },
  });
  const previouslyOpenQuantity =
    existing?.status === TradeWishlistStatus.OPEN ? existing.quantity : 0;
  const quantityAdded = Math.max(0, quantity - previouslyOpenQuantity);
  if (quantityAdded > 0) {
    await recordTradeWishlistNotificationActivity(tx, {
      actorUserId: user.id,
      targetOwnerPlayerId: item.currentOwnerId,
      tradeWishlistItemId: wishlistItem.id,
      cardName: item.card.name,
      quantityAdded,
    });
  }
  return {
    id: wishlistItem.id,
    cardId: item.cardId,
    quantity,
    targetOwnerPlayerId: item.currentOwnerId,
  };
}
