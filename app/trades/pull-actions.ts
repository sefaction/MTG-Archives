"use server";

import { revalidatePath } from "next/cache";
import { requireLogin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PULLABLE_TRADE_STATUSES, pulledQuantity, viewerSide } from "@/lib/trade-pull";

/**
 * Record how many copies of one trade line the giver has found. Progress
 * only: nothing moves until the trade's exchange is confirmed.
 */
export async function setTradeLinePulled(tradeLineId: string, quantity: number): Promise<{ error?: string }> {
  const user = await requireLogin();
  if (!user.playerId) return { error: "Link your account to an inventory owner to pull trade cards." };
  const line = await prisma.tradeLine.findUnique({
    where: { id: String(tradeLineId) },
    select: { id: true, side: true, quantity: true, deckBundleId: true,
      trade: { select: { id: true, status: true, proposerPlayerId: true, receiverPlayerId: true } } },
  });
  if (!line || line.deckBundleId || viewerSide(line.trade, user.playerId) !== line.side) {
    return { error: "That card is not on your side of the trade." };
  }
  if (!PULLABLE_TRADE_STATUSES.includes(line.trade.status)) return { error: "This trade is no longer waiting for an exchange." };
  const pulled = pulledQuantity(quantity, line.quantity);
  if (pulled) {
    await prisma.tradePullProgress.upsert({
      where: { tradeLineId: line.id },
      create: { tradeLineId: line.id, pulledQuantity: pulled, updatedByUserId: user.id },
      update: { pulledQuantity: pulled, updatedByUserId: user.id },
    });
  } else {
    await prisma.tradePullProgress.deleteMany({ where: { tradeLineId: line.id } });
  }
  revalidatePath(`/trades/${line.trade.id}/pull`);
  revalidatePath("/trades/pull");
  return {};
}
