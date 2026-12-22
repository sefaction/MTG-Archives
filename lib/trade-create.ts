import {
  InventoryLocationKind,
  Prisma,
  TradeLineSide,
  TradeStatus,
} from "@prisma/client";
import { ordinaryTradeStock } from "./trade-inventory";
import { assertCanCounterTrade } from "./trade-policy";
import {
  type TradeLineSelection,
  buildReservedInventoryQuantities,
} from "./trade-lines";
import { type TradeDeckSelection } from "./deck-trade-policy";
import {
  prepareTradeDeckBundles,
  reservePreparedTradeDecks,
} from "./deck-trade-store";
import { selectTradeCardPrice } from "./trade-value";
import { recordTradeEvent } from "./trade-notifications";
import {
  hasTradeContents,
  TradeProposalValidationError,
  asTradeProposalValidationError,
} from "./trade-proposal";
import { isTradeHoldingKind } from "./location-kinds";
const activeStatuses: TradeStatus[] = [
  TradeStatus.PROPOSED,
  TradeStatus.ACCEPTED_PENDING_EXCHANGE,
  TradeStatus.PARTIALLY_COMMITTED,
];
type ProposedTradeData = {
  proposerPlayerId: string;
  receiverPlayerId: string;
  offeredLines: TradeLineSelection[];
  requestedLines: TradeLineSelection[];
  offeredDecks?: TradeDeckSelection[];
  requestedDecks?: TradeDeckSelection[];
};
type InventoryForSnapshot = Awaited<
  ReturnType<typeof validateProposedTrade>
>["offered"][number]["item"];

function inventorySnapshot(
  item: InventoryForSnapshot,
  quantity: number,
  preferredPriceProvider?: string | null,
) {
  const price = selectTradeCardPrice(
    item.card.prices,
    item.foilStatus,
    preferredPriceProvider,
  );
  return {
    id: item.id,
    cardId: item.cardId,
    cardName: item.card.name,
    setCode: item.card.setCode,
    collectorNumber: item.card.collectorNumber,
    imageUri: item.card.imageUri,
    imageUris: item.card.imageUris,
    quantity: item.quantity,
    tradeQuantity: quantity,
    foil: item.foil,
    foilStatus: item.foilStatus,
    condition: item.condition,
    language: item.language,
    sourceType: item.sourceType,
    originalOpenerId: item.originalOpenerId,
    acquiredFromPullId: item.acquiredFromPullId,
    roundId: item.roundId,
    notes: item.notes,
    currentOwnerId: item.currentOwnerId,
    currentOwnerName: item.currentOwner.displayName,
    priceAmount: price.amount,
    priceLabel: price.label,
    priceProvider: price.provider,
  };
}

export async function validateProposedTrade(
  data: ProposedTradeData,
  ignoredReservationTradeId: string | undefined,
  tx: Prisma.TransactionClient,
) {
  if (data.proposerPlayerId === data.receiverPlayerId)
    throw new TradeProposalValidationError(
      "Proposer and recipient must be different users.",
    );
  if (
    !hasTradeContents(
      data.offeredLines.length + (data.offeredDecks?.length ?? 0),
      data.requestedLines.length + (data.requestedDecks?.length ?? 0),
    )
  ) {
    throw new TradeProposalValidationError(
      "Choose at least one card to offer or request. Both sides cannot be empty.",
    );
  }
  const selections = [...data.offeredLines, ...data.requestedLines];
  const itemIds = Array.from(
    new Set(selections.map((line) => line.inventoryItemId)),
  );
  const items = await tx.inventoryItem.findMany({
    where: { id: { in: itemIds }, ...ordinaryTradeStock },
    include: { currentOwner: true, card: true, location: true },
  });
  const itemById = new Map(items.map((item) => [item.id, item]));
  const resolveLines = (
    lines: TradeLineSelection[],
    expectedOwnerId: string,
    ownershipError: string,
  ) =>
    lines.map((line) => {
      const item = itemById.get(line.inventoryItemId);
      if (!item || item.currentOwnerId !== expectedOwnerId) {
        throw new TradeProposalValidationError(ownershipError);
      }
      if (item.location?.kind === InventoryLocationKind.DECK) {
        throw new TradeProposalValidationError(
          "Cards committed to decks are excluded from normal trade availability. Return them to inventory first.",
        );
      }
      if (isTradeHoldingKind(item.location?.kind)) {
        throw new TradeProposalValidationError(
          "Cards held for a trade can't be offered again. Put them away first.",
        );
      }
      return { item, quantity: line.quantity };
    });
  const offered = resolveLines(
    data.offeredLines,
    data.proposerPlayerId,
    "You can only offer cards from your own inventory.",
  );
  const requested = resolveLines(
    data.requestedLines,
    data.receiverPlayerId,
    "You can only request cards from the selected trade partner.",
  );
  const [reservationLines, legacyReservations] = await Promise.all([
    tx.tradeLine.findMany({
      where: {
        inventoryItemId: { in: itemIds },
        trade: {
          status: { in: activeStatuses },
          ...(ignoredReservationTradeId
            ? { id: { not: ignoredReservationTradeId } }
            : {}),
        },
      },
      select: { inventoryItemId: true, quantity: true },
    }),
    tx.trade.findMany({
      where: {
        status: { in: activeStatuses },
        ...(ignoredReservationTradeId
          ? { id: { not: ignoredReservationTradeId } }
          : {}),
        lines: { none: {} },
        OR: [
          { offeredInventoryItemId: { in: itemIds } },
          { requestedInventoryItemId: { in: itemIds } },
        ],
      },
      select: {
        offeredInventoryItemId: true,
        requestedInventoryItemId: true,
      },
    }),
  ]);
  const reserved = buildReservedInventoryQuantities(
    reservationLines,
    legacyReservations,
  );
  for (const line of [...offered, ...requested]) {
    if (
      line.item.quantity - (reserved.get(line.item.id) ?? 0) <
      line.quantity
    ) {
      throw new TradeProposalValidationError(
        "One or more selected quantities are already reserved or unavailable.",
      );
    }
  }
  return { offered, requested };
}

export async function createTradeInTransaction(
  tx: Prisma.TransactionClient,
  actor: {
    id: string;
    playerId: string | null;
    displayName: string;
    preferredPriceProvider?: string | null;
  },
  actorIsAdmin: boolean,
  data: ProposedTradeData,
  counterTradeId: string,
  message: string,
) {
  if (
    !actorIsAdmin &&
    (!actor.playerId || data.proposerPlayerId !== actor.playerId)
  )
    throw new Error("A trade requires the proposer's own account.");
  const counterSource = counterTradeId
    ? await tx.trade.findUnique({
        where: { id: counterTradeId },
        select: {
          id: true,
          proposerPlayerId: true,
          receiverPlayerId: true,
          status: true,
        },
      })
    : null;
  if (counterTradeId && !counterSource) {
    throw new TradeProposalValidationError(
      "The trade being countered no longer exists.",
    );
  }
  if (counterSource) {
    try {
      assertCanCounterTrade({
        actorOwnerId: actor.playerId,
        isAdmin: actorIsAdmin,
        proposerOwnerId: counterSource.proposerPlayerId,
        recipientOwnerId: counterSource.receiverPlayerId,
        status: counterSource.status,
        counterProposerOwnerId: data.proposerPlayerId,
        counterRecipientOwnerId: data.receiverPlayerId,
      });
    } catch (error) {
      throw asTradeProposalValidationError(error);
    }
  }
  // Match completion's Trade-before-Inventory lock order for counters, then
  // serialize overlapping reservation creation before reading current stock.
  if (counterSource) {
    await tx.$queryRaw`SELECT "id" FROM "Trade" WHERE "id" = ${counterSource.id} FOR UPDATE`;
  }
  const bundles = await prepareTradeDeckBundles(tx, {
    actorUserId: actor.id,
    proposerPlayerId: data.proposerPlayerId,
    receiverPlayerId: data.receiverPlayerId,
    offered: data.offeredDecks ?? [],
    requested: data.requestedDecks ?? [],
    counterTradeId: counterSource?.id,
  });
  const reservationItemIds = Array.from(
    new Set([
      ...[...data.offeredLines, ...data.requestedLines].map(
        (line) => line.inventoryItemId,
      ),
      ...bundles.flatMap((bundle) =>
        bundle.source.stock.map((item) => item.id),
      ),
    ]),
  ).sort();
  for (let offset = 0; offset < reservationItemIds.length; offset += 500) {
    await tx.$queryRaw`SELECT "id" FROM "InventoryItem"
        WHERE "id" IN (${Prisma.join(reservationItemIds.slice(offset, offset + 500))}) ORDER BY "id" FOR UPDATE`;
  }
  const { offered, requested } = await validateProposedTrade(
    data,
    counterSource?.id,
    tx,
  );
  const createData = {
    proposerPlayerId: data.proposerPlayerId,
    receiverPlayerId: data.receiverPlayerId,
    status: TradeStatus.PROPOSED,
    message: message || null,
    createdByUserId: actor.id,
    lines: {
      create: [
        ...offered.map((line, position) => ({
          side: TradeLineSide.PROPOSER,
          inventoryItemId: line.item.id,
          quantity: line.quantity,
          position,
          snapshotJson: inventorySnapshot(
            line.item,
            line.quantity,
            actor.preferredPriceProvider,
          ),
        })),
        ...requested.map((line, position) => ({
          side: TradeLineSide.RECEIVER,
          inventoryItemId: line.item.id,
          quantity: line.quantity,
          position,
          snapshotJson: inventorySnapshot(
            line.item,
            line.quantity,
            actor.preferredPriceProvider,
          ),
        })),
      ],
    },
  };

  if (counterSource) {
    const replaced = await tx.trade.updateMany({
      where: {
        id: counterSource.id,
        status: TradeStatus.PROPOSED,
      },
      data: {
        status: TradeStatus.DECLINED,
        declinedAt: new Date(),
      },
    });
    if (replaced.count !== 1) {
      throw new TradeProposalValidationError(
        "This trade changed before the counter was submitted. Reload and try again.",
      );
    }
    const counter = await tx.trade.create({ data: createData });
    await reservePreparedTradeDecks(tx, counter.id, bundles, counterSource.id);
    await recordTradeEvent(tx, {
      tradeId: counterSource.id,
      eventType: "countered",
      actorUserId: actor.id,
      actorPlayerId: actor.playerId,
      message: `Replaced by counter proposal ${counter.id}.`,
    });
    await recordTradeEvent(tx, {
      tradeId: counter.id,
      eventType: "counter_proposed",
      actorUserId: actor.id,
      actorPlayerId: actor.playerId,
      message: `Counter proposed with ${offered.length} offered and ${requested.length} requested card lines${bundles.length ? ` and ${bundles.length} whole decks` : ""}.`,
      notification: {
        type: "trade.countered",
        title: `${actor.displayName} countered your trade`,
        message: bundles.length
          ? "Review the updated whole decks and cards in Active Trades."
          : "Review the updated card exchange in Active Trades.",
        recipientPlayerIds: [data.receiverPlayerId],
      },
    });
    return { id: counter.id };
  }
  const trade = await tx.trade.create({ data: createData });
  await reservePreparedTradeDecks(tx, trade.id, bundles);
  await recordTradeEvent(tx, {
    tradeId: trade.id,
    eventType: "proposed",
    actorUserId: actor.id,
    actorPlayerId: actor.playerId,
    message: `Trade proposed with ${offered.length} offered and ${requested.length} requested card lines${bundles.length ? ` and ${bundles.length} whole decks` : ""}.`,
    notification: {
      type: "trade.proposed",
      title: `${actor.displayName} sent you a trade proposal`,
      message: bundles.length
        ? "Review the offered and requested whole decks and cards in Active Trades."
        : "Review the offered and requested cards in Active Trades.",
      recipientPlayerIds: [data.receiverPlayerId],
    },
  });
  return { id: trade.id };
}
