"use server";
import { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { requireLogin, isAdminModeEnabled, isAdminUser, setAdminMode } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { field, withSeason } from "@/lib/league-season";
import {
  configureMonth,
  seatPods,
  updatePod,
  recordPrizeRoll,
} from "@/lib/league-season-pods";
import { correctPrinting, linkOpeningScan, updateOpening } from "@/lib/league-season-openings";
import { registerSeasonCopy, registerSeasonStock } from "@/lib/league-season-register";
import { addWish, changeSeasonTrade, removeWish } from "@/lib/league-season-trades";

export async function seasonAction(
  _previous: { error?: string; message?: string } | null,
  form: FormData,
) {
  const user = await requireLogin();
  const adminMode = await isAdminModeEnabled(user);
  const leagueId = field(form, "leagueId");
  const action = field(form, "action");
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
        case "addOpening":
        case "flagOpening":
          return updateOpening(ctx, form, action);
        case "linkScan":
          return linkOpeningScan(ctx, form, adminMode);
        case "correct":
          return correctPrinting(ctx, form);
        case "register":
          return registerSeasonCopy(ctx, form);
        case "registerAll":
          return registerSeasonStock(ctx, form);
        case "wish":
          return addWish(ctx, form);
        case "removeWish":
          return removeWish(ctx, form);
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
    return { error: message.slice(0, 300) };
  }
  // LeagueActionForm loads the page fresh; see the note there before adding a refresh here.
  return {};
}

/** Opens the normal Scan page with the player, storage and month already chosen. */
export async function scanPacksForPlayer(form: FormData) {
  const user = await requireLogin();
  const leagueId = field(form, "leagueId");
  const member = await prisma.commanderLeagueMember.findFirst({
    where: {
      id: field(form, "memberId"), leagueId, active: true,
      league: { seasonLocationTypeId: { not: null }, members: { some: { userId: user.id, active: true } } },
    },
    select: { userId: true, user: { select: { playerId: true } }, league: { select: { createdByUserId: true } } },
  });
  if (!member?.user.playerId) redirect(`/league/${encodeURIComponent(leagueId)}`);
  if (member.userId !== user.id) {
    // The same rule as Scan as: only an Archive admin can scan for someone else.
    if (member.league.createdByUserId !== user.id || !isAdminUser(user))
      redirect(`/league/${leagueId}/season?tab=openings`);
    await setAdminMode(true);
  }
  const query = new URLSearchParams({
    input: "scanner", scanAs: member.user.playerId, league: leagueId, packs: field(form, "month"),
  });
  redirect(`/imports/scan?${query}#new-scan-batch`);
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
    values.set("counterTradeId", String(form.get("counterTradeId") ?? ""));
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
  return { status: "success", message: "League proposal sent. Awaiting the recipient’s acceptance." };
}
