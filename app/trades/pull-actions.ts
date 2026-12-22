"use server";

import { revalidatePath } from "next/cache";
import { requireLogin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pullTradeLineIntoHolding, putBackTradeLine, TradePullError } from "@/lib/trade-pull-holding";

/**
 * Mark one trade line pulled: its copies move into your Trade outgoing
 * location (#1401). Unmarking puts them back where they came from. The trade
 * is still confirmed with the exchange button.
 */
export async function setTradeLinePulled(tradeLineId: string, quantity: number): Promise<{ error?: string; notice?: string }> {
  const user = await requireLogin();
  if (!user.playerId) return { error: "Link your account to an inventory owner to pull trade cards." };
  const actor = { userId: user.id, playerId: user.playerId };
  try {
    const notice = await prisma.$transaction(async tx => {
      if (Number(quantity) > 0) {
        await pullTradeLineIntoHolding(tx, String(tradeLineId), actor);
        return undefined;
      }
      const put = await putBackTradeLine(tx, String(tradeLineId), actor);
      return put.fallback ? `Its old spot is gone, so it went to ${put.destination}.` : undefined;
    });
    revalidatePath("/trades/pull");
    revalidatePath("/trades/[tradeId]/pull", "page");
    revalidatePath("/inventory");
    return notice ? { notice } : {};
  } catch (error) {
    if (error instanceof TradePullError) return { error: error.message };
    throw error;
  }
}
