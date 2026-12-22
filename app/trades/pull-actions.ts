"use server";

import { revalidatePath } from "next/cache";
import { requireLogin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pullTradeLineIntoHolding, putBackTradeLine, TradePullError } from "@/lib/trade-pull-holding";
import { PutBackError } from "@/lib/trade-put-back";

type Result = { error?: string; notice?: string };

function refresh() {
  revalidatePath("/trades/pull");
  revalidatePath("/trades/[tradeId]/pull", "page");
  revalidatePath("/trades");
  revalidatePath("/inventory");
  revalidatePath("/dashboard");
}

async function act(run: (actor: { userId: string; playerId: string }) => Promise<string | undefined>): Promise<Result> {
  const user = await requireLogin();
  if (!user.playerId) return { error: "Link your account to an inventory owner to pull trade cards." };
  try {
    const notice = await run({ userId: user.id, playerId: user.playerId });
    refresh();
    return notice ? { notice } : {};
  } catch (error) {
    if (error instanceof TradePullError || error instanceof PutBackError) return { error: error.message };
    throw error;
  }
}

/**
 * Mark one trade line pulled: its copies move into your Trade outgoing
 * location (#1401). Unmarking puts them back in the recommended spot. The
 * trade is still confirmed with the exchange button.
 */
export async function setTradeLinePulled(tradeLineId: string, quantity: number): Promise<Result> {
  return act(actor => prisma.$transaction(async tx => {
    if (Number(quantity) > 0) {
      await pullTradeLineIntoHolding(tx, String(tradeLineId), actor);
      return undefined;
    }
    const put = await putBackTradeLine(tx, String(tradeLineId), actor);
    return put.destination && put.reason !== "original" ? `Its spot was full or gone, so it went to ${put.destination}.` : undefined;
  }));
}

/**
 * Put held copies back: each line into its shown spot, or into a spot the
 * member chose. Each line moves in its own transaction so one full spot does
 * not undo the others.
 */
export async function putBackTradeCards(choices: Array<{ lineId: string; locationId: string; section: string | null }>): Promise<Result> {
  const list = Array.isArray(choices) ? choices.slice(0, 200) : [];
  if (!list.length) return { error: "Choose cards to put back." };
  const placed: string[] = [];
  const failed: string[] = [];
  const result = await act(async actor => {
    for (const choice of list) {
      try {
        const put = await prisma.$transaction(tx => putBackTradeLine(tx, String(choice.lineId), actor,
          { locationId: String(choice.locationId), section: choice.section ? String(choice.section).slice(0, 100) : null }));
        if (put.destination) placed.push(put.destination);
      } catch (error) {
        if (!(error instanceof TradePullError || error instanceof PutBackError)) throw error;
        failed.push(error.message);
      }
    }
    return undefined;
  });
  if (result.error) return result;
  const done = placed.length ? `Put ${placed.length === 1 ? "1 card line" : `${placed.length} card lines`} back.` : "";
  return failed.length ? { error: [done, ...new Set(failed)].filter(Boolean).join(" ") } : { notice: done };
}
