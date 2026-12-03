"use server";

import { prisma } from "@/lib/prisma";
import { getAccessScope, requireLogin } from "@/lib/auth";
import {
  InventoryLocationKind,
  TradeLineSide,
  TradeStatus,
  TradeWishlistStatus,
  Prisma,
} from "@prisma/client";
import { ensureDefaultLocation } from "@/lib/inventory-locations";
import { revalidatePath } from "next/cache";
import {
  isTerminalTradeStatus,
} from "@/lib/trade-policy";
import { fulfillCompletedTradeWishlists } from "@/lib/trade-wishlist";
import {
  parseTradeLineSelections,
} from "@/lib/trade-lines";
import { recordTradeEvent } from "@/lib/trade-notifications";
import {
  asTradeProposalValidationError,
  tradeProposalValidationState,
  type TradeProposalActionState,
} from "@/lib/trade-proposal";
import { receivedTradeInventoryData } from "@/lib/trade-inventory";
import { enqueueTradeAnnouncementDeliveries } from "@/lib/webhook-delivery";
import { lockTradeDeckSources, readTradeDeck, isDeckTradeUserError } from "@/lib/deck-trade-store";
import { parseTradeDeckSelections } from "@/lib/deck-trade-policy";
import { createTradeInTransaction } from "@/lib/trade-create";
import { respondToTrade } from "@/lib/trade-response";
import { parseTradeDeckReceipts, recordTradeDeckReceipts, transferConfirmedTradeDecks } from "@/lib/deck-trade-transfer";
import { tradeActionFeedback } from "@/lib/trade-action-feedback";

const physicalStatuses: TradeStatus[] = [
  TradeStatus.ACCEPTED_PENDING_EXCHANGE,
  TradeStatus.PARTIALLY_COMMITTED,
];

function tradeLinesFromForm(fd: FormData) {
  const legacyOfferedId = String(fd.get("offeredInventoryItemId") || "");
  const legacyRequestedId = String(fd.get("requestedInventoryItemId") || "");
  try {
    return {
      offeredLines: parseTradeLineSelections(
        fd.get("offeredLinesJson"),
        legacyOfferedId || undefined,
      ),
      requestedLines: parseTradeLineSelections(
        fd.get("requestedLinesJson"),
        legacyRequestedId || undefined,
      ),
      offeredDecks: parseTradeDeckSelections(fd.get("offeredDecksJson")),
      requestedDecks: parseTradeDeckSelections(fd.get("requestedDecksJson")),
    };
  } catch (error) {
    throw asTradeProposalValidationError(error);
  }
}

async function loadTradeForAction(
  tradeId: string,
  store: Pick<Prisma.TransactionClient, "trade"> = prisma,
) {
  const trade = await store.trade.findUnique({
    where: { id: tradeId },
    include: {
      proposerPlayer: true,
      receiverPlayer: true,
      deckBundles: true,
      lines: {
        orderBy: [{ side: "asc" }, { position: "asc" }],
        include: {
          inventoryItem: {
            include: {
              card: true,
              currentOwner: true,
            },
          },
        },
      },
      offeredInventoryItem: {
        include: {
          card: true,
          currentOwner: true,
        },
      },
      requestedInventoryItem: {
        include: {
          card: true,
          currentOwner: true,
        },
      },
    },
  });
  if (!trade) throw new Error("Trade not found.");
  return trade;
}

async function createTradeMutation(fd: FormData) {
  const actor = await requireLogin();
  const actorScope = await getAccessScope(actor);
  const actorIsAdmin = actorScope?.mode === "admin";
  const proposerPlayerId = actorIsAdmin
    ? String(fd.get("proposerPlayerId") || "")
    : actor.playerId!;
  if (!actorIsAdmin && proposerPlayerId !== actor.playerId)
    throw new Error("Users cannot propose trades for another user.");
  const lineSelections = tradeLinesFromForm(fd);
  const data = {
    proposerPlayerId,
    receiverPlayerId: String(fd.get("receiverPlayerId") || ""),
    ...lineSelections,
  };
  const counterTradeId = String(fd.get("counterTradeId") || "").trim();
  await prisma.$transaction(tx => createTradeInTransaction(tx, actor, actorIsAdmin, data, counterTradeId, String(fd.get("message") || "")),
    data.offeredDecks.length || data.requestedDecks.length ? { timeout: 30000 } : undefined);
  revalidatePath("/trades");
  revalidatePath("/notifications");
}

export async function createTrade(
  _previousState: TradeProposalActionState,
  fd: FormData,
): Promise<TradeProposalActionState> {
  try {
    await createTradeMutation(fd);
    return {
      status: "success",
      message: "Trade proposal sent.",
    };
  } catch (error) {
    if (isDeckTradeUserError(error)) error = asTradeProposalValidationError(error);
    const validationState = tradeProposalValidationState(error);
    if (validationState) return validationState;
    throw error;
  }
}

export async function cancelTradeWishlistItem(fd: FormData) {
  const actor = await requireLogin();
  const actorScope = await getAccessScope(actor);
  const actorIsAdmin = actorScope?.mode === "admin";
  const tradeWishlistItemId = String(fd.get("tradeWishlistItemId") || "");
  const item = await prisma.tradeWishlistItem.findUnique({
    where: { id: tradeWishlistItemId },
    select: { id: true, ownerUserId: true },
  });
  if (!item) throw new Error("Trade wishlist item not found.");
  if (!actorIsAdmin && item.ownerUserId !== actor.id)
    throw new Error("You can only cancel your own trade wishlist cards.");
  await prisma.tradeWishlistItem.update({
    where: { id: item.id },
    data: { status: TradeWishlistStatus.CANCELLED },
  });
  revalidatePath("/trades");
}

export async function updateTradeWishlistQuantity(fd: FormData) {
  const actor = await requireLogin();
  const actorScope = await getAccessScope(actor);
  const actorIsAdmin = actorScope?.mode === "admin";
  const tradeWishlistItemId = String(fd.get("tradeWishlistItemId") || "");
  const quantity = Number(fd.get("quantity"));
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
    throw new Error("Trade wishlist quantity must be between 1 and 999.");
  }
  const item = await prisma.tradeWishlistItem.findUnique({
    where: { id: tradeWishlistItemId },
    select: { id: true, ownerUserId: true, status: true },
  });
  if (!item) throw new Error("Trade wishlist item not found.");
  if (!actorIsAdmin && item.ownerUserId !== actor.id) {
    throw new Error("You can only update your own trade wishlist cards.");
  }
  if (item.status !== TradeWishlistStatus.OPEN) {
    throw new Error("Only open trade wishlist cards can be updated.");
  }
  await prisma.tradeWishlistItem.update({
    where: { id: item.id },
    data: { quantity },
  });
  revalidatePath("/trades");
  revalidatePath("/public/inventory");
}

export async function actOnTrade(fd: FormData) {
  const actor = await requireLogin();
  const actorScope = await getAccessScope(actor);
  const input = { tradeId: String(fd.get("tradeId") || ""), action: String(fd.get("action") || ""), reason: String(fd.get("reason") || "") };
  await prisma.$transaction(tx => respondToTrade(tx, actor, actorScope?.mode === "admin", input));
  revalidatePath("/trades");
  revalidatePath("/notifications");
}

async function removeFromSource(
  tx: any,
  tradeId: string,
  item: NonNullable<
    Awaited<ReturnType<typeof loadTradeForAction>>["offeredInventoryItem"]
  >,
  quantity: number,
  actorUserId: string,
  reason: string,
) {
  // Item reads exclude prior audit rows: spreading that history here would
  // recursively duplicate old snapshots instead of keeping canonical records.
  const beforeJson = {
    ...item,
    previousOwnerId: item.currentOwnerId,
    quantityTransferred: quantity,
  } as any;
  if (item.quantity > quantity) {
    const updated = await tx.inventoryItem.update({
      where: { id: item.id },
      data: { quantity: { decrement: quantity } },
    });
    await tx.inventoryAuditLog.create({
      data: {
        inventoryItemId: updated.id,
        changedByUserId: actorUserId,
        tradeId,
        changeType: "trade_completed",
        beforeJson,
        afterJson: {
          ...updated,
          previousOwnerId: item.currentOwnerId,
          newOwnerId: item.currentOwnerId,
          quantityTransferred: quantity,
        } as any,
        reason,
      },
    });
    return;
  }
  await tx.inventoryAuditLog.create({
    data: {
      inventoryItemId: item.id,
      changedByUserId: actorUserId,
      tradeId,
      changeType: "trade_completed",
      beforeJson,
      afterJson: {
        ...beforeJson,
        quantity: 0,
        deleted: true,
        previousOwnerId: item.currentOwnerId,
        newOwnerId: null,
        quantityTransferred: quantity,
      },
      reason,
    },
  });
  await tx.inventoryItem.delete({ where: { id: item.id } });
}

async function addToReceiver(
  tx: any,
  tradeId: string,
  item: NonNullable<
    Awaited<ReturnType<typeof loadTradeForAction>>["offeredInventoryItem"]
  >,
  quantity: number,
  toPlayerId: string,
  destinationLocationId: string | null | undefined,
  actorUserId: string,
  reason: string,
) {
  const destinationLocation = destinationLocationId
    ? await tx.inventoryLocation.findFirst({
        where: {
          id: destinationLocationId,
          ownerPlayerId: toPlayerId,
          active: true,
          kind: InventoryLocationKind.NORMAL,
          systemManaged: false,
        },
      })
    : await ensureDefaultLocation(tx, toPlayerId);
  if (!destinationLocation) {
    throw new Error("Selected trade destination location is not available.");
  }
  // Keep this received lot separate: matching printings do not imply matching
  // provenance, notes, acquisition history or existing trade references.
  const created = await tx.inventoryItem.create({
    data: receivedTradeInventoryData(
      item,
      quantity,
      toPlayerId,
      destinationLocation.id,
    ),
  });
  await tx.inventoryAuditLog.create({
    data: {
      inventoryItemId: created.id,
      changedByUserId: actorUserId,
      tradeId,
      changeType: "trade_completed",
      beforeJson: {
        previousOwnerId: item.currentOwnerId,
        newOwnerId: toPlayerId,
        quantityTransferred: quantity,
      },
      afterJson: {
        ...created,
        previousOwnerId: item.currentOwnerId,
        newOwnerId: toPlayerId,
        quantityTransferred: quantity,
      } as any,
      reason,
    },
  });
}

async function completeTradeIfReady(
  tradeId: string,
  actorUserId: string,
  force = false,
) {
  await prisma.$transaction(tx => completeTradeInTransaction(tx, tradeId, actorUserId, force));
}

async function completeTradeInTransaction(tx: Prisma.TransactionClient, tradeId: string, actorUserId: string, force = false) {
    // Serialize every completion of this trade, including admin overrides. Read
    // readiness, destinations and stock only after the previous completer commits.
    await tx.$queryRaw`SELECT "id" FROM "Trade" WHERE "id" = ${tradeId} FOR UPDATE`;
    const trade = await loadTradeForAction(tradeId, tx);
    if (isTerminalTradeStatus(trade.status)) return;
    if (!force && (!trade.proposerCommittedAt || !trade.receiverCommittedAt))
      return;
    if (force && trade.deckBundles.length) throw new Error("Whole-deck trades require both participants' confirmations and recipient settings.");
    const lines = trade.lines.length || trade.deckBundles.length
      ? trade.lines.filter(line => !line.deckBundleId).map((line) => ({
          side: line.side,
          inventoryItem: line.inventoryItem,
          quantity: line.quantity,
        }))
      : [
          {
            side: TradeLineSide.PROPOSER,
            inventoryItem: trade.offeredInventoryItem,
            quantity: 1,
          },
          {
            side: TradeLineSide.RECEIVER,
            inventoryItem: trade.requestedInventoryItem,
            quantity: 1,
          },
        ];
    if (
      (!lines.length && !trade.deckBundles.length) ||
      lines.some((line) => !line.inventoryItem || line.quantity < 1)
    ) {
      throw new Error("One or more traded cards are no longer available.");
    }
    const reason = `Completed trade between ${trade.proposerPlayer.displayName} and ${trade.receiverPlayer.displayName}`;
    const deckStockIds: string[] = [];
    if (trade.deckBundles.length) {
      const receiverUsers = trade.deckBundles.map(bundle => {
        const receipt = bundle.receiptJson;
        if (!receipt || typeof receipt !== "object" || Array.isArray(receipt) || typeof receipt.ownerUserId !== "string")
          throw new Error("The recipient must choose organization and confirm deck visibility.");
        return receipt.ownerUserId;
      });
      await lockTradeDeckSources(tx, trade.deckBundles.map(bundle => {
        if (!bundle.deckId) throw new Error("A traded deck is unavailable.");
        return bundle.deckId;
      }), receiverUsers);
      for (const bundle of trade.deckBundles) {
        const source = await readTradeDeck(tx, bundle.deckId!, bundle.side === "PROPOSER" ? trade.proposerPlayerId : trade.receiverPlayerId);
        deckStockIds.push(...source.stock.map(item => item.id));
      }
    }
    const itemIds = Array.from(new Set([...lines.map((line) => line.inventoryItem!.id), ...deckStockIds])).sort();
    // Distinct trades can consume one lot. Serialize the fresh stock read so
    // audit quantities and full-versus-partial removal use its current state.
    // Lock in a common order across all trade completions.
    for (let offset = 0; offset < itemIds.length; offset += 500)
      await tx.$queryRaw`SELECT "id" FROM "InventoryItem"
        WHERE "id" IN (${Prisma.join(itemIds.slice(offset, offset + 500))}) ORDER BY "id" FOR UPDATE`;
    if (trade.deckBundles.length) await transferConfirmedTradeDecks(tx, tradeId, actorUserId);
    const currentItems = await tx.inventoryItem.findMany({
      where: { id: { in: itemIds } },
      include: {
        card: true,
        currentOwner: true,
      },
    });
    const currentById = new Map(currentItems.map((item) => [item.id, item]));
    const resolvedLines = lines.map((line) => {
      const item = currentById.get(line.inventoryItem!.id);
      const expectedOwnerId =
        line.side === TradeLineSide.PROPOSER
          ? trade.proposerPlayerId
          : trade.receiverPlayerId;
      if (!item || item.quantity < line.quantity) {
        throw new Error("One or more traded cards are no longer available.");
      }
      if (item.currentOwnerId !== expectedOwnerId) {
        throw new Error("Trade inventory ownership changed before completion.");
      }
      return { ...line, inventoryItem: item };
    });
    for (const line of resolvedLines) {
      await removeFromSource(
        tx,
        tradeId,
        line.inventoryItem as any,
        line.quantity,
        actorUserId,
        reason,
      );
    }
    for (const line of resolvedLines) {
      const proposerSide = line.side === TradeLineSide.PROPOSER;
      await addToReceiver(
        tx,
        tradeId,
        line.inventoryItem as any,
        line.quantity,
        proposerSide ? trade.receiverPlayerId : trade.proposerPlayerId,
        proposerSide
          ? trade.receiverDestinationLocationId
          : trade.proposerDestinationLocationId,
        actorUserId,
        reason,
      );
    }
    const receivedLines = [...resolvedLines, ...trade.lines.filter(line => line.deckBundleId).map(line => ({
      side: line.side, quantity: line.quantity, inventoryItem: line.inventoryItem!,
    }))];
    await fulfillCompletedTradeWishlists(tx, {
      proposerPlayerId: trade.proposerPlayerId,
      receiverPlayerId: trade.receiverPlayerId,
      offeredCards: receivedLines
        .filter((line) => line.side === TradeLineSide.PROPOSER)
        .map((line) => ({
          cardId: line.inventoryItem.cardId,
          quantity: line.quantity,
        })),
      requestedCards: receivedLines
        .filter((line) => line.side === TradeLineSide.RECEIVER)
        .map((line) => ({
          cardId: line.inventoryItem.cardId,
          quantity: line.quantity,
        })),
    });
    await tx.trade.update({
      where: { id: tradeId },
      data: {
        status: TradeStatus.COMPLETED,
        completedAt: new Date(),
        proposerCommittedAt: trade.proposerCommittedAt ?? new Date(),
        receiverCommittedAt: trade.receiverCommittedAt ?? new Date(),
      },
    });
    await recordTradeEvent(tx, {
      tradeId,
      eventType: "completed",
      actorUserId,
      message: reason,
      notification: {
        type: "trade.completed",
        title: "Trade completed",
        message: `${trade.proposerPlayer.displayName} and ${trade.receiverPlayer.displayName}'s inventory has been updated.`,
        recipientPlayerIds: [trade.proposerPlayerId, trade.receiverPlayerId],
      },
    });
    await enqueueTradeAnnouncementDeliveries(
      {
        tradeId,
        proposerName: trade.proposerPlayer.displayName,
        receiverName: trade.receiverPlayer.displayName,
        offeredCards: receivedLines
          .filter((line) => line.side === TradeLineSide.PROPOSER)
          .map((line) => {
            const images = line.inventoryItem.card.imageUris as {
              normal?: string;
              small?: string;
              large?: string;
            } | null;
            return {
              name: line.inventoryItem.card.name,
              quantity: line.quantity,
              setCode: line.inventoryItem.card.setCode,
              collectorNumber: line.inventoryItem.card.collectorNumber,
              imageUrl:
                images?.normal ??
                images?.large ??
                images?.small ??
                line.inventoryItem.card.imageUri,
            };
          }),
        requestedCards: receivedLines
          .filter((line) => line.side === TradeLineSide.RECEIVER)
          .map((line) => {
            const images = line.inventoryItem.card.imageUris as {
              normal?: string;
              small?: string;
              large?: string;
            } | null;
            return {
              name: line.inventoryItem.card.name,
              quantity: line.quantity,
              setCode: line.inventoryItem.card.setCode,
              collectorNumber: line.inventoryItem.card.collectorNumber,
              imageUrl:
                images?.normal ??
                images?.large ??
                images?.small ??
                line.inventoryItem.card.imageUri,
            };
          }),
        createdAt: new Date(),
      },
      tx,
    );
}

async function assertTradeDestinationLocation(
  locationId: string,
  ownerPlayerId: string,
) {
  if (!locationId) {
    throw new Error("Choose a destination location for the incoming cards.");
  }
  const location = await prisma.inventoryLocation.findFirst({
    where: {
      id: locationId,
      ownerPlayerId,
      active: true,
      kind: InventoryLocationKind.NORMAL,
      systemManaged: false,
    },
    select: { id: true },
  });
  if (!location) {
    throw new Error("Choose an active normal location for the incoming card.");
  }
}

export async function confirmPhysicalTrade(fd: FormData) {
  const actor = await requireLogin();
  const actorScope = await getAccessScope(actor);
  const actorIsAdmin = actorScope?.mode === "admin";
  const trade = await loadTradeForAction(String(fd.get("tradeId") || ""));
  if (!physicalStatuses.includes(trade.status))
    throw new Error("This trade is not awaiting physical confirmation.");
  const data: any = { status: TradeStatus.PARTIALLY_COMMITTED };
  const destinationLocationId = String(fd.get("destinationLocationId") || "");
  let eventType = "physical_confirmed";
  if (actorIsAdmin && fd.get("forceComplete")) {
    if (trade.deckBundles.length) throw new Error("Whole-deck trades require both participants' confirmations and recipient settings.");
    const reason = String(fd.get("reason") || "");
    if (!reason) throw new Error("Admin force complete requires a reason.");
    await prisma.$transaction((tx) =>
      recordTradeEvent(tx, {
        tradeId: trade.id,
        eventType: "admin_force_complete",
        actorUserId: actor.id,
        actorPlayerId: actor.playerId,
        message: reason,
      }),
    );
    await completeTradeIfReady(trade.id, actor.id, true);
    revalidatePath("/trades");
    revalidatePath("/notifications");
    return;
  }
  let otherParticipantId: string;
  let willComplete = false;
  const needsLooseDestination = !trade.deckBundles.length || trade.lines.some(line =>
    !line.deckBundleId && line.side === (actor.playerId === trade.proposerPlayerId ? "RECEIVER" : "PROPOSER"));
  if (actor.playerId === trade.proposerPlayerId) {
    if (trade.proposerCommittedAt)
      throw new Error("You have already confirmed this physical exchange.");
    if (needsLooseDestination) await assertTradeDestinationLocation(
      destinationLocationId,
      actor.playerId,
    );
    data.proposerDestinationLocationId = needsLooseDestination ? destinationLocationId : null;
    data.proposerCommittedAt = new Date();
    eventType = "proposer_confirmed_physical_exchange";
    otherParticipantId = trade.receiverPlayerId;
    willComplete = Boolean(trade.receiverCommittedAt);
  } else if (actor.playerId === trade.receiverPlayerId) {
    if (trade.receiverCommittedAt)
      throw new Error("You have already confirmed this physical exchange.");
    if (needsLooseDestination) await assertTradeDestinationLocation(
      destinationLocationId,
      actor.playerId,
    );
    data.receiverDestinationLocationId = needsLooseDestination ? destinationLocationId : null;
    data.receiverCommittedAt = new Date();
    eventType = "receiver_confirmed_physical_exchange";
    otherParticipantId = trade.proposerPlayerId;
    willComplete = Boolean(trade.proposerCommittedAt);
  } else {
    throw new Error(
      "Only trade participants can confirm the physical exchange.",
    );
  }
  await prisma.$transaction(async (tx) => {
    if (trade.deckBundles.length)
      await recordTradeDeckReceipts(tx, trade.id, actor.id, parseTradeDeckReceipts(fd.get("deckReceiptsJson")));
    const confirmed = await tx.trade.updateMany({
      where: {
        id: trade.id,
        status: { in: physicalStatuses },
        ...(actor.playerId === trade.proposerPlayerId
          ? { proposerCommittedAt: null }
          : { receiverCommittedAt: null }),
      },
      data,
    });
    if (confirmed.count !== 1) {
      throw new Error("This physical exchange was already confirmed or is no longer awaiting confirmation.");
    }
    await recordTradeEvent(tx, {
      tradeId: trade.id,
      eventType,
      actorUserId: actor.id,
      actorPlayerId: actor.playerId,
      message: "Physical exchange confirmed.",
      notification: willComplete
        ? undefined
        : {
            type: "trade.physical_confirmed",
            title: `${actor.displayName} confirmed the physical exchange`,
            message: "Confirm your side when the cards have changed hands.",
            recipientPlayerIds: [otherParticipantId],
          },
    });
    if (trade.deckBundles.length) await completeTradeInTransaction(tx, trade.id, actor.id);
  }, trade.deckBundles.length ? { timeout: 30000 } : undefined);
  if (!trade.deckBundles.length) await completeTradeIfReady(trade.id, actor.id);
  revalidatePath("/trades");
  revalidatePath("/notifications");
}

export async function confirmPhysicalTradeWithFeedback(_previous: TradeProposalActionState, fd: FormData): Promise<TradeProposalActionState> {
  try {
    await confirmPhysicalTrade(fd);
    return { status: "success", message: "Physical exchange confirmed." };
  } catch (error) { return tradeActionFeedback(error); }
}

export async function acceptTradeWithFeedback(_previous: TradeProposalActionState, fd: FormData): Promise<TradeProposalActionState> {
  const acceptance = new FormData();
  acceptance.set("tradeId", String(fd.get("tradeId") || ""));
  acceptance.set("action", "accept");
  try {
    await actOnTrade(acceptance);
    return { status: "success", message: "Offer accepted. Both participants must confirm physical exchange." };
  } catch (error) { return tradeActionFeedback(error); }
}
