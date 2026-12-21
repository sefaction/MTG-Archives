"use server";

import { revalidatePath } from "next/cache";
import { TradeWishlistStatus } from "@prisma/client";
import { requireLogin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readPublicWishTarget, savePublicTradeWish } from "@/lib/public-trade-wish";
import { parseMatchRequests } from "@/lib/wishlist-match-requests";

/**
 * Ask members for cards found in Matches. Each request is a member wish
 * (the same record as "Add to trade wishlist" on public inventory), so the
 * member is notified and the trade desk shows it. A request never lowers a
 * quantity already asked for.
 */
export async function requestMatchesFromMembers(_previous: string, fd: FormData): Promise<string> {
  const user = await requireLogin();
  if (!user.playerId) return "Link your account to an inventory owner before requesting cards.";
  const requests = parseMatchRequests(fd.getAll("request"));
  if (!requests.length) return "Choose at least one card to request.";
  try {
    const saved = await prisma.$transaction(async tx => {
      let cards = 0;
      const members = new Set<string>();
      for (const request of requests) {
        const item = await readPublicWishTarget(tx, user, request.inventoryItemId);
        const existing = await tx.tradeWishlistItem.findUnique({
          where: { ownerUserId_targetOwnerPlayerId_cardId: {
            ownerUserId: user.id, targetOwnerPlayerId: item.currentOwnerId, cardId: item.cardId } },
          select: { quantity: true, status: true, notes: true },
        });
        const open = existing?.status === TradeWishlistStatus.OPEN ? existing.quantity : 0;
        await savePublicTradeWish(tx, user, item.id, Math.max(open, request.quantity), existing?.notes ?? null);
        cards += 1;
        members.add(item.currentOwner.displayName);
      }
      return { cards, members: [...members] };
    });
    revalidatePath("/wishlist");
    revalidatePath("/trades");
    return `Requested ${saved.cards} ${saved.cards === 1 ? "card" : "cards"} from ${saved.members.join(", ")}.`;
  } catch (error) {
    return error instanceof Error ? error.message : "The request could not be saved.";
  }
}
