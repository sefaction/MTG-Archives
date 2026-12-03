import { Prisma, TradeStatus } from "@prisma/client";
import {
  assertCanAcceptTrade,
  assertCanDeclineTrade,
  assertCanCancelTrade,
} from "./trade-policy";
import { normalizeTradeActionNote } from "./trade-notes";
import { lockTradeDeckSources, readTradeDeck } from "./deck-trade-store";
import { assertDeckUnreserved } from "./deck-write-fence";
import { recordTradeEvent } from "./trade-notifications";

export async function respondToTrade(
  tx: Prisma.TransactionClient,
  actor: { id: string; playerId: string | null; displayName: string },
  actorIsAdmin: boolean,
  input: { tradeId: string; action: string; reason?: string },
) {
  const { tradeId, action } = input;
  await tx.$queryRaw`SELECT id FROM "Trade" WHERE id=${tradeId} FOR UPDATE`;
  const trade = await tx.trade.findUniqueOrThrow({
    where: { id: tradeId },
    include: { deckBundles: true },
  });
  if (
    !actorIsAdmin &&
    actor.playerId !== trade.proposerPlayerId &&
    actor.playerId !== trade.receiverPlayerId
  )
    throw new Error("You cannot act on another user's trade.");
  const now = new Date();
  if (action === "accept") {
    assertCanAcceptTrade({
      actorOwnerId: actor.playerId,
      isAdmin: actorIsAdmin,
      proposerOwnerId: trade.proposerPlayerId,
      recipientOwnerId: trade.receiverPlayerId,
      status: trade.status,
    });
    if (trade.deckBundles.length) {
      assertCanAcceptTrade({
        actorOwnerId: actor.playerId,
        isAdmin: false,
        proposerOwnerId: trade.proposerPlayerId,
        recipientOwnerId: trade.receiverPlayerId,
        status: trade.status,
      });
      await lockTradeDeckSources(
        tx,
        trade.deckBundles.map((bundle) => {
          if (!bundle.deckId) throw new Error("A traded deck is unavailable.");
          return bundle.deckId;
        }),
        [actor.id],
      );
      for (const bundle of trade.deckBundles) {
        const source = await readTradeDeck(
          tx,
          bundle.deckId!,
          bundle.side === "PROPOSER"
            ? trade.proposerPlayerId
            : trade.receiverPlayerId,
        );
        if (bundle.side === "RECEIVER" && source.deck.ownerUserId !== actor.id)
          throw new Error(
            "Only the actual deck owner can accept its transfer.",
          );
        if (source.digest !== bundle.snapshotDigest)
          throw new Error(
            "A traded deck changed. Cancel this offer and review its contents again.",
          );
        await assertDeckUnreserved(tx, bundle.deckId!, trade.id);
      }
    }
    await tx.trade.update({
      where: { id: trade.id },
      data: {
        status: TradeStatus.ACCEPTED_PENDING_EXCHANGE,
        acceptedAt: now,
      },
    });
    await recordTradeEvent(tx, {
      tradeId: trade.id,
      eventType: "accepted",
      actorUserId: actor.id,
      actorPlayerId: actor.playerId,
      message: "Trade accepted; awaiting physical exchange.",
      notification: {
        type: "trade.accepted",
        title: `${actor.displayName} accepted your trade`,
        message: "The trade is ready for physical exchange confirmation.",
        recipientPlayerIds: [trade.proposerPlayerId],
      },
    });
  } else if (action === "decline") {
    assertCanDeclineTrade({
      actorOwnerId: actor.playerId,
      isAdmin: actorIsAdmin,
      proposerOwnerId: trade.proposerPlayerId,
      recipientOwnerId: trade.receiverPlayerId,
      status: trade.status,
    });
    const reason = normalizeTradeActionNote(input.reason, "Trade declined.");
    await tx.trade.update({
      where: { id: trade.id },
      data: {
        status: TradeStatus.DECLINED,
        declinedAt: now,
      },
    });
    await recordTradeEvent(tx, {
      tradeId: trade.id,
      eventType: "declined",
      actorUserId: actor.id,
      actorPlayerId: actor.playerId,
      message: reason,
      notification: {
        type: "trade.declined",
        title: `${actor.displayName} declined your trade`,
        message: reason,
        recipientPlayerIds: [trade.proposerPlayerId],
      },
    });
  } else if (action === "cancel") {
    assertCanCancelTrade({
      actorOwnerId: actor.playerId,
      isAdmin: actorIsAdmin,
      proposerOwnerId: trade.proposerPlayerId,
      recipientOwnerId: trade.receiverPlayerId,
      status: trade.status,
    });
    const reason = String(input.reason || "Trade cancelled.");
    const eventType =
      actorIsAdmin && actor.playerId !== trade.proposerPlayerId
        ? "admin_cancelled"
        : "cancelled";
    await tx.trade.update({
      where: { id: trade.id },
      data: {
        status: TradeStatus.CANCELLED,
        cancelledAt: now,
      },
    });
    await recordTradeEvent(tx, {
      tradeId: trade.id,
      eventType,
      actorUserId: actor.id,
      actorPlayerId: actor.playerId,
      message: reason,
      notification: {
        type: "trade.cancelled",
        title: `${actor.displayName} cancelled a trade`,
        message: reason,
        recipientPlayerIds:
          eventType === "admin_cancelled"
            ? [trade.proposerPlayerId, trade.receiverPlayerId]
            : [trade.receiverPlayerId],
      },
    });
  } else {
    throw new Error("Unknown trade action.");
  }
  return { tradeId, action };
}
