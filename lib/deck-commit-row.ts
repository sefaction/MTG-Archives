import { replaceDeckProxies } from "./deck-proxy-replacement";
import { InventoryLocationKind, type Prisma } from "@prisma/client";
import { lockWritableDeck } from "./deck-write-fence";
import { requireMainDeck } from "./deck-versions";
import { getDeckRowCommittedQuantity, syncCommittedDeckPrintings } from "./deck-committed-printings";
import {
  matchesDeckCardPrinting,
  ensureDeckLocation,
  auditDeckMoveSnapshot,
} from "./deck-commitments";
import { moveInventoryQuantityWithinTransaction } from "./inventory-move";
import { recordInventoryAudit, inventoryAuditAction } from "./inventory-audit";
import { bulkReservations } from "./bulk-cleanup-service";
import { isHeldLocationKind } from "./location-kinds";

export async function commitInventoryToDeckRow(
  tx: Prisma.TransactionClient,
  actorId: string,
  ownerUserId: string,
  input: {
    deckId: string;
    deckCardId: string;
    inventoryItemId: string;
    sourceRevision?: string;
    quantity: number;
  },
) {
  const { deckId, deckCardId, inventoryItemId, quantity } = input;
  if (!Number.isSafeInteger(quantity) || quantity <= 0)
    throw new Error("Choose a positive quantity.");
  requireMainDeck(await lockWritableDeck(tx, deckId, ownerUserId));
  rejectLeagueInventoryCommitment({
    commanderLeagueDeck: await tx.commanderLeagueDeck.findUnique({
      where: { archiveDeckId: deckId },
      select: { id: true },
    }),
  });
  const deck = await tx.deck.findUniqueOrThrow({
    where: { id: deckId },
    include: { ownerUser: { select: { playerId: true } } },
  });
  if (!deck.ownerUser.playerId)
    throw new Error("Deck owner is not linked to inventory.");
  await tx.$queryRaw`SELECT id FROM "InventoryItem" WHERE id=${inventoryItemId} FOR UPDATE`;
  const [deckCard, source] = await Promise.all([
    tx.deckCard.findFirst({ where: { id: deckCardId, deckId } }),
    tx.inventoryItem.findFirst({
      where: {
        id: inventoryItemId,
        currentOwnerId: deck.ownerUser.playerId!,
        quantity: { gt: 0 },
      },
      include: { card: true, location: true },
    }),
  ]);
  if (!deckCard) throw new Error("Deck card not found.");
  if (!source) throw new Error("Available inventory copy not found.");
  if (input.sourceRevision && input.sourceRevision !== source.updatedAt.toISOString())
    throw new Error("The selected copy or its storage section changed. Refresh the deck and choose it again.");
  if (source.location && (!source.location.active || source.location.ownerPlayerId !== deck.ownerUser.playerId))
    throw new Error("This storage location is unavailable.");
  if (isHeldLocationKind(source.location?.kind)) {
    throw new Error(
      "Choose available inventory, not a card already committed to a deck or held for a trade.",
    );
  }
  const matchType = matchesDeckCardPrinting(deckCard, {
    id: source.id,
    cardId: source.cardId,
    quantity: source.quantity,
    card: source.card,
    location: source.location,
  });
  if (!matchType)
    throw new Error("Selected inventory does not match this deck card.");

  const deckLocation = await ensureDeckLocation(tx, deck);
  const committedItems = await tx.inventoryItem.findMany({
    where: {
      currentOwnerId: deck.ownerUser.playerId!,
      quantity: { gt: 0 },
      locationId: deckLocation.id,
    },
    include: { card: true, location: true },
  });
  const committed = await getDeckRowCommittedQuantity(
    tx,
    deck.id,
    deckCard.id,
    committedItems,
  );
  const remainingNeeded = Math.max(0, deckCard.quantity - committed);
  if (quantity > remainingNeeded) {
    throw new Error(
      `Only ${remainingNeeded} more cards can be committed for this deck row.`,
    );
  }

  const reserved =
    (await bulkReservations(tx, [source.id])).get(source.id) ?? 0;
  if (source.quantity - reserved < quantity)
    throw new Error("Some copies are reserved in an active trade.");
  const beforeSource = source;
  const move = await moveInventoryQuantityWithinTransaction(tx, {
    inventoryItemId: source.id,
    toLocationId: deckLocation.id,
    quantity,
  });
  await replaceDeckProxies(tx, ownerUserId, deckCard.id, quantity);
  if (matchType === "other") await syncCommittedDeckPrintings(tx, deck.id, deck.ownerUser.playerId, [deckCard.id]);
  const metadata = deckMoveAuditMetadata({
    deckId: deck.id,
    deckName: deck.name,
    cardName: source.card.name,
    sourceLocationId: beforeSource.locationId,
    sourceLocationName: source.location?.name ?? "Unassigned",
    destinationLocationId: deckLocation.id,
    destinationLocationName: deckLocation.name,
    quantityMoved: quantity,
    beforeSourceQuantity: beforeSource.quantity,
    afterSourceQuantity: move.sourceAfterQuantity,
    beforeDestinationQuantity: move.destinationBeforeQuantity,
    afterDestinationQuantity: move.destinationAfterQuantity,
  });
  await recordInventoryAudit({
    tx,
    inventoryItemId: move.auditInventoryItemId,
    actingUserId: actorId,
    action: inventoryAuditAction.committedToDeck,
    before: auditDeckMoveSnapshot(beforeSource, metadata),
    after: auditDeckMoveSnapshot(
      { ...beforeSource, locationId: deckLocation.id, quantity },
      metadata,
    ),
    reason: `Committed ${quantity} ${source.card.name} to ${deck.name}.`,
  });
}

export function rejectLeagueInventoryCommitment(deck: {
  commanderLeagueDeck?: unknown;
}) {
  if (deck.commanderLeagueDeck) {
    throw new Error(
      "League decks do not support physical inventory commitment.",
    );
  }
}

export function deckMoveAuditMetadata(input: {
  deckId: string;
  deckName: string;
  cardName: string;
  sourceLocationId: string | null;
  sourceLocationName: string;
  destinationLocationId: string;
  destinationLocationName: string;
  quantityMoved: number;
  beforeSourceQuantity: number;
  afterSourceQuantity: number;
  beforeDestinationQuantity: number;
  afterDestinationQuantity: number;
}) {
  return {
    deckId: input.deckId,
    deckName: input.deckName,
    cardName: input.cardName,
    sourceLocationId: input.sourceLocationId,
    sourceLocationName: input.sourceLocationName,
    destinationLocationId: input.destinationLocationId,
    destinationLocationName: input.destinationLocationName,
    quantityMoved: input.quantityMoved,
    beforeSourceQuantity: input.beforeSourceQuantity,
    afterSourceQuantity: input.afterSourceQuantity,
    beforeDestinationQuantity: input.beforeDestinationQuantity,
    afterDestinationQuantity: input.afterDestinationQuantity,
  };
}
