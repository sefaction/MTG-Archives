import {
  InventoryLocationKind,
  Prisma,
  TradeLineSide,
  TradeStatus,
} from "@prisma/client";
import { ensureTradeHoldingLocation } from "./trade-holding-locations";
import { DeckTradeValidationError } from "./deck-trade-policy";
import { isTerminalTradeStatus } from "./trade-policy";
import { fulfillCompletedTradeWishlists } from "./trade-wishlist";
import { recordTradeEvent } from "./trade-notifications";
import { receivedTradeInventoryData } from "./trade-inventory";
import { enqueueTradeAnnouncementDeliveries } from "./webhook-delivery";
import { lockTradeDeckSources, readTradeDeck } from "./deck-trade-store";
import {
  recordTradeDeckReceipts,
  transferConfirmedTradeDecks,
  type TradeDeckReceiptSelection,
} from "./deck-trade-transfer";
type Participant = { id: string; playerId: string | null; displayName: string };
export const physicalStatuses: TradeStatus[] = [
  TradeStatus.ACCEPTED_PENDING_EXCHANGE,
  TradeStatus.PARTIALLY_COMMITTED,
];

export async function loadTradeForAction(
  tradeId: string,
  store: Pick<Prisma.TransactionClient, "trade">,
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

/**
 * Where a member's incoming loose cards land: the box they chose at
 * confirmation, else their Trade received location to put away later (#1401).
 * A chosen box that has since become unusable also falls back to Trade
 * received, except in deck trades where the member must choose again.
 */
async function resolveReceivingLocation(tx: Prisma.TransactionClient, ownerId: string, requestedId: string | null,
  allowDefault: boolean) {
  const lockActive = async (id: string) => {
    const [location] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "InventoryLocation"
      WHERE id=${id} AND "ownerPlayerId"=${ownerId} AND active AND kind='NORMAL' AND NOT "systemManaged"
      FOR UPDATE`;
    return location?.id;
  };
  if (requestedId) {
    const chosen = await lockActive(requestedId);
    if (chosen) return chosen;
  }
  if (requestedId && !allowDefault) throw new DeckTradeValidationError("A loose-card destination changed. Reload Trades to choose an active box.");
  const received = await ensureTradeHoldingLocation(tx, ownerId, InventoryLocationKind.TRADE_RECEIVED);
  const [locked] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "InventoryLocation"
    WHERE id=${received.id} AND "ownerPlayerId"=${ownerId} AND kind='TRADE_RECEIVED' FOR UPDATE`;
  if (!locked) throw new Error("The recipient's Trade received location is unavailable.");
  return locked.id;
}

async function addToReceiver(
  tx: any,
  tradeId: string,
  item: NonNullable<
    Awaited<ReturnType<typeof loadTradeForAction>>["offeredInventoryItem"]
  >,
  quantity: number,
  toPlayerId: string,
  destinationLocationId: string,
  actorUserId: string,
  reason: string,
) {
  // Keep this received lot separate: matching printings do not imply matching
  // provenance, notes, acquisition history or existing trade references.
  const created = await tx.inventoryItem.create({
    data: receivedTradeInventoryData(
      item,
      quantity,
      toPlayerId,
      destinationLocationId,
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

export async function completeTradeInTransaction(
  tx: Prisma.TransactionClient,
  tradeId: string,
  actorUserId: string,
  force = false,
) {
  // Serialize every completion of this trade, including admin overrides. Read
  // readiness, destinations and stock only after the previous completer commits.
  await tx.$queryRaw`SELECT "id" FROM "Trade" WHERE "id" = ${tradeId} FOR UPDATE`;
  const trade = await loadTradeForAction(tradeId, tx);
  if (isTerminalTradeStatus(trade.status)) return;
  if (!force && (!trade.proposerCommittedAt || !trade.receiverCommittedAt))
    return;
  if (force && trade.deckBundles.length)
    throw new Error(
      "Whole-deck trades require both participants' confirmations and recipient settings.",
    );
  const lines =
    trade.lines.length || trade.deckBundles.length
      ? trade.lines
          .filter((line) => !line.deckBundleId)
          .map((line) => ({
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
    const receiverUsers = trade.deckBundles.map((bundle) => {
      const receipt = bundle.receiptJson;
      if (
        !receipt ||
        typeof receipt !== "object" ||
        Array.isArray(receipt) ||
        typeof receipt.ownerUserId !== "string"
      )
        throw new Error(
          "The recipient must choose organization and confirm deck visibility.",
        );
      return receipt.ownerUserId;
    });
    await lockTradeDeckSources(
      tx,
      trade.deckBundles.map((bundle) => {
        if (!bundle.deckId) throw new Error("A traded deck is unavailable.");
        return bundle.deckId;
      }),
      receiverUsers,
    );
    for (const bundle of trade.deckBundles) {
      const source = await readTradeDeck(
        tx,
        bundle.deckId!,
        bundle.side === "PROPOSER"
          ? trade.proposerPlayerId
          : trade.receiverPlayerId,
      );
      deckStockIds.push(...source.stock.map((item) => item.id));
    }
  }
  const itemIds = Array.from(
    new Set([...lines.map((line) => line.inventoryItem!.id), ...deckStockIds]),
  ).sort();
  // Distinct trades can consume one lot. Serialize the fresh stock read so
  // audit quantities and full-versus-partial removal use its current state.
  // Lock in a common order across all trade completions.
  for (let offset = 0; offset < itemIds.length; offset += 500)
    await tx.$queryRaw`SELECT "id" FROM "InventoryItem"
        WHERE "id" IN (${Prisma.join(itemIds.slice(offset, offset + 500))}) ORDER BY "id" FOR UPDATE`;
  if (trade.deckBundles.length)
    await transferConfirmedTradeDecks(tx, tradeId, actorUserId);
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
  // Resolve and lock each receiving location once, in a consistent owner
  // order, before changing any lot. The completion event records a fallback.
  const destinations = new Map<string, string>();
  const fallbackMessages: string[] = [];
  const recipients = [
    { side: TradeLineSide.RECEIVER, id: trade.proposerPlayerId, requested: trade.proposerDestinationLocationId, name: trade.proposerPlayer.displayName },
    { side: TradeLineSide.PROPOSER, id: trade.receiverPlayerId, requested: trade.receiverDestinationLocationId, name: trade.receiverPlayer.displayName },
  ].sort((a, b) => a.id.localeCompare(b.id));
  for (const recipient of recipients) {
    if (!resolvedLines.some(line => line.side === recipient.side)) continue;
    const destination = await resolveReceivingLocation(tx, recipient.id, recipient.requested, !trade.deckBundles.length);
    destinations.set(recipient.id, destination);
    if (recipient.requested && destination !== recipient.requested) {
      fallbackMessages.push(`The box chosen by ${recipient.name} was unavailable, so their incoming cards went to Trade received.`);
    } else if (!recipient.requested) {
      fallbackMessages.push(`${recipient.name}'s incoming cards are in Trade received, ready to put away from Inventory.`);
    }
  }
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
      destinations.get(proposerSide ? trade.receiverPlayerId : trade.proposerPlayerId)!,
      actorUserId,
      reason,
    );
  }
  const receivedLines = [
    ...resolvedLines,
    ...trade.lines
      .filter((line) => line.deckBundleId)
      .map((line) => ({
        side: line.side,
        quantity: line.quantity,
        inventoryItem: line.inventoryItem!,
      })),
  ];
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
      proposerDestinationLocationId: destinations.get(trade.proposerPlayerId),
      receiverDestinationLocationId: destinations.get(trade.receiverPlayerId),
      proposerCommittedAt: trade.proposerCommittedAt ?? new Date(),
      receiverCommittedAt: trade.receiverCommittedAt ?? new Date(),
    },
  });
  await recordTradeEvent(tx, {
    tradeId,
    eventType: "completed",
    actorUserId,
    message: [reason, ...fallbackMessages].join(" "),
    notification: {
      type: "trade.completed",
      title: "Trade completed",
      message: [`${trade.proposerPlayer.displayName} and ${trade.receiverPlayer.displayName}'s inventory has been updated.`, ...fallbackMessages].join(" "),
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
  db: Pick<Prisma.TransactionClient, "inventoryLocation">,
  locationId: string,
  ownerPlayerId: string,
) {
  if (!locationId) {
    throw new Error("Choose a destination location for the incoming cards.");
  }
  const location = await db.inventoryLocation.findFirst({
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

// The caller holds the trade row lock. An unavailable loose-card destination
// pauses a mixed trade without invalidating either participant's deck choices.
export async function checkMixedDestination(
  tx: Prisma.TransactionClient, trade: Awaited<ReturnType<typeof loadTradeForAction>>,
  actor: Participant, replacement?: string,
) {
  const proposer = Boolean(trade.proposerCommittedAt);
  const owner = proposer ? trade.proposerPlayer : trade.receiverPlayer;
  const saved = proposer ? trade.proposerDestinationLocationId : trade.receiverDestinationLocationId;
  const incoming = proposer ? TradeLineSide.RECEIVER : TradeLineSide.PROPOSER;
  const replacing = replacement !== undefined;
  const eligible = trade.deckBundles.length && proposer !== Boolean(trade.receiverCommittedAt) &&
    trade.lines.some(line => !line.deckBundleId && line.side === incoming);
  const stale = "Reload Trades. This exchange no longer needs a replacement location.";
  if (!eligible || (replacing && actor.playerId !== owner.id)) {
    if (replacing) throw new DeckTradeValidationError(stale);
    return;
  }
  const lock = async (id: string | null) => id && (await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "InventoryLocation" WHERE id = ${id} AND "ownerPlayerId" = ${owner.id}
    AND active AND kind = 'NORMAL' AND NOT "systemManaged" FOR UPDATE`)[0];
  // No saved box means Trade received, which is always available.
  if (!saved || await lock(saved)) {
    if (replacing) throw new DeckTradeValidationError(stale);
    return;
  }
  const event = { tradeId: trade.id, actorUserId: actor.id, actorPlayerId: actor.playerId };
  const participants = [trade.proposerPlayerId, trade.receiverPlayerId];
  if (replacing) {
    if (!await lock(replacement)) throw new DeckTradeValidationError("Choose an active normal location for the incoming cards.");
    await tx.trade.update({ where: { id: trade.id }, data: proposer
      ? { proposerDestinationLocationId: replacement } : { receiverDestinationLocationId: replacement } });
    await recordTradeEvent(tx, { ...event, eventType: "loose_destination_replaced",
      message: "The receiving location for loose cards was updated.",
      notification: { type: "trade.destination_updated", title: "Your trade can continue",
        message: "The receiving location was updated. Confirm the exchange when ready.", recipientPlayerIds: participants } });
    return;
  }
  const message = owner.displayName + " needs to choose another location for the loose cards before you can confirm.";
  const last = await tx.tradeEvent.findFirst({ where: { tradeId: trade.id,
    eventType: { in: ["loose_destination_unavailable", "loose_destination_replaced"] } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: { eventType: true } });
  if (last?.eventType !== "loose_destination_unavailable") {
    await recordTradeEvent(tx, { ...event, eventType: "loose_destination_unavailable",
      message: "Exchange paused until the loose-card recipient updates their location.",
      notification: { type: "trade.destination_unavailable", title: "Choose another box for your trade",
        message: "Your loose-card location is unavailable. Choose another in Trades. Your deck settings are saved.",
        recipientPlayerIds: [owner.id] } });
  }
  return message;
}

export async function planPhysicalConfirmation(
  db: Pick<Prisma.TransactionClient, "inventoryLocation">,
  actor: Participant,
  trade: Awaited<ReturnType<typeof loadTradeForAction>>,
  destinationLocationId: string,
) {
  if (!physicalStatuses.includes(trade.status))
    throw new Error("This trade is not awaiting physical confirmation.");
  const data: Prisma.TradeUncheckedUpdateManyInput = {
    status: TradeStatus.PARTIALLY_COMMITTED,
  };
  let eventType: string;
  let otherParticipantId: string;
  let willComplete = false;
  const needsLooseDestination =
    !trade.deckBundles.length ||
    trade.lines.some(
      (line) =>
        !line.deckBundleId &&
        line.side ===
          (actor.playerId === trade.proposerPlayerId ? "RECEIVER" : "PROPOSER"),
    );
  if (actor.playerId === trade.proposerPlayerId) {
    if (trade.proposerCommittedAt)
      throw new Error("You have already confirmed this physical exchange.");
    // A box is optional: without one, incoming cards land in Trade received.
    if (needsLooseDestination && destinationLocationId)
      await assertTradeDestinationLocation(
        db,
        destinationLocationId,
        actor.playerId,
      );
    data.proposerDestinationLocationId = needsLooseDestination && destinationLocationId
      ? destinationLocationId
      : null;
    data.proposerCommittedAt = new Date();
    eventType = "proposer_confirmed_physical_exchange";
    otherParticipantId = trade.receiverPlayerId;
    willComplete = Boolean(trade.receiverCommittedAt);
  } else if (actor.playerId === trade.receiverPlayerId) {
    if (trade.receiverCommittedAt)
      throw new Error("You have already confirmed this physical exchange.");
    // A box is optional: without one, incoming cards land in Trade received.
    if (needsLooseDestination && destinationLocationId)
      await assertTradeDestinationLocation(
        db,
        destinationLocationId,
        actor.playerId,
      );
    data.receiverDestinationLocationId = needsLooseDestination && destinationLocationId
      ? destinationLocationId
      : null;
    data.receiverCommittedAt = new Date();
    eventType = "receiver_confirmed_physical_exchange";
    otherParticipantId = trade.proposerPlayerId;
    willComplete = Boolean(trade.proposerCommittedAt);
  } else {
    throw new Error(
      "Only trade participants can confirm the physical exchange.",
    );
  }
  return { data, eventType, willComplete, otherParticipantId };
}
export async function recordPhysicalConfirmation(
  tx: Prisma.TransactionClient,
  actor: Participant,
  trade: Awaited<ReturnType<typeof loadTradeForAction>>,
  plan: Awaited<ReturnType<typeof planPhysicalConfirmation>>,
  receipts: TradeDeckReceiptSelection[],
) {
  if (trade.deckBundles.length)
    await recordTradeDeckReceipts(tx, trade.id, actor.id, receipts);
  const confirmed = await tx.trade.updateMany({
    where: {
      id: trade.id,
      status: { in: physicalStatuses },
      ...(actor.playerId === trade.proposerPlayerId
        ? { proposerCommittedAt: null }
        : { receiverCommittedAt: null }),
    },
    data: plan.data,
  });
  if (confirmed.count !== 1) {
    throw new Error(
      "This physical exchange was already confirmed or is no longer awaiting confirmation.",
    );
  }
  await recordTradeEvent(tx, {
    tradeId: trade.id,
    eventType: plan.eventType,
    actorUserId: actor.id,
    actorPlayerId: actor.playerId,
    message: "Physical exchange confirmed.",
    notification: plan.willComplete
      ? undefined
      : {
          type: "trade.physical_confirmed",
          title: `${actor.displayName} confirmed the physical exchange`,
          message: "Confirm your side when the cards have changed hands.",
          recipientPlayerIds: [plan.otherParticipantId],
        },
  });
}
