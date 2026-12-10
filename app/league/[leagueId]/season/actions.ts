"use server";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireLogin, isAdminModeEnabled } from "@/lib/auth";
import { field, withSeason } from "@/lib/league-season";
import {
  configureMonth,
  seatPods,
  updatePod,
  recordPrizeRoll,
} from "@/lib/league-season-pods";
import { correctPrinting, updateOpening } from "@/lib/league-season-openings";
import { registerSeasonCopy } from "@/lib/league-season-register";
import { addWish, changeSeasonTrade } from "@/lib/league-season-trades";

export async function seasonAction(form: FormData) {
  const user = await requireLogin();
  const adminMode = await isAdminModeEnabled(user);
  const leagueId = field(form, "leagueId");
  const action = field(form, "action");
  const path = `/league/${encodeURIComponent(leagueId)}/season`;
  const query = new URLSearchParams({
    month: field(form, "month"),
    tab: field(form, "tab"),
    player: field(form, "player"),
  });
  const tradeView = field(form, "view");
  if (["desk", "wishlist", "active", "history"].includes(tradeView))
    query.set("view", tradeView);
  try {
    await withSeason(leagueId, user.id, async (ctx) => {
      switch (action) {
        case "configure":
          return configureMonth(ctx, form);
        case "seat":
          return seatPods(ctx, form);
        case "submitDeck":
        case "saveOutcome":
        case "finalizePod":
          return updatePod(ctx, form, action);
        case "prizeRoll":
          return recordPrizeRoll(ctx, form);
        case "saveOpening":
        case "submitOpening":
        case "flagOpening":
          return updateOpening(ctx, form, action, adminMode);
        case "correct":
          return correctPrinting(ctx, form);
        case "register":
          return registerSeasonCopy(ctx, form);
        case "wish":
          return addWish(ctx, form);
        case "offer":
        case "accept":
        case "confirm":
        case "cancel":
          return changeSeasonTrade(ctx, form, action);
        default:
          throw new Error("Unknown season action.");
      }
    });
  } catch (error) {
    const message =
      error instanceof Prisma.PrismaClientKnownRequestError
        ? error.code === "P2002"
          ? "That record already exists. Refresh to see the current state."
          : "The record changed or is unavailable. Refresh and try again."
        : error instanceof Error
          ? error.message
          : "Unable to save the change.";
    query.set("error", message.slice(0, 300));
  }
  revalidatePath(`/league/${leagueId}`, "layout");
  redirect(`${path}?${query}`);
}

export async function submitLeagueProposal(
  leagueId: string,
  month: number,
  receiverMemberId: string,
  _previous: import("@/lib/trade-proposal").TradeProposalActionState,
  form: FormData,
): Promise<import("@/lib/trade-proposal").TradeProposalActionState> {
  const user = await requireLogin();
  try {
    const values = new FormData();
    for (const [linesKey, copyKey] of [
      ["offeredLinesJson", "offeredCopyId"],
      ["requestedLinesJson", "requestedCopyId"],
    ]) {
      const lines = JSON.parse(String(form.get(linesKey) ?? "[]"));
      if (
        !Array.isArray(lines) ||
        lines.length !== 1 ||
        lines[0]?.quantity !== 1 ||
        typeof lines[0].inventoryItemId !== "string"
      )
        return {
          status: "error",
          message: "Select exactly one League copy on each side.",
        };
      values.set(copyKey, lines[0].inventoryItemId);
    }
    values.set("month", String(month));
    values.set("receiverMemberId", receiverMemberId);
    await withSeason(leagueId, user.id, (ctx) =>
      changeSeasonTrade(ctx, values, "offer"),
    );
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error &&
        !(error instanceof Prisma.PrismaClientKnownRequestError)
          ? error.message
          : "The selected copies are unavailable. Refresh the draft.",
    };
  }
  revalidatePath(`/league/${leagueId}`, "layout");
  redirect(
    `/league/${leagueId}/season?tab=trades&month=${month}&player=${encodeURIComponent(receiverMemberId)}&view=active`,
  );
}
