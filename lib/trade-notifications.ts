import type { Prisma } from "@prisma/client";
import { createNotification } from "@/lib/notifications";
import { TRADE_NOTIFICATION_CATEGORY } from "@/lib/notification-preferences";

type TradeNotificationStore = Pick<
  Prisma.TransactionClient,
  | "notification"
  | "notificationDeliveryJob"
  | "notificationPreference"
  | "notificationWebhookEndpoint"
  | "tradeEvent"
  | "user"
>;

export type RecordTradeEventInput = {
  tradeId: string;
  eventType: string;
  actorUserId?: string | null;
  actorPlayerId?: string | null;
  message?: string | null;
  metadata?: Prisma.InputJsonValue;
  notification?: {
    type: string;
    title: string;
    message?: string | null;
    recipientPlayerIds: string[];
  };
};

export async function recordTradeEvent(
  store: TradeNotificationStore,
  input: RecordTradeEventInput,
) {
  const event = await store.tradeEvent.create({
    data: {
      tradeId: input.tradeId,
      eventType: input.eventType,
      actorUserId: input.actorUserId,
      actorPlayerId: input.actorPlayerId,
      message: input.message,
      metadataJson: input.metadata,
    },
  });
  if (input.notification) await notifyTradePlayers(store, {
    ...input.notification,
    actorUserId: input.actorUserId,
    href: "/trades?view=active",
    sourceType: "trade_event",
    sourceId: event.id,
    metadata: { tradeId: input.tradeId, eventType: input.eventType },
  });
  return event;
}

/** Tells the other side of a trade; ordinary and League trades use the same setting. */
export async function notifyTradePlayers(
  store: Omit<TradeNotificationStore, "tradeEvent">,
  input: NonNullable<RecordTradeEventInput["notification"]> & {
    actorUserId?: string | null;
    href: string;
    sourceType: string;
    sourceId: string;
    metadata?: Prisma.InputJsonValue;
  },
) {
  const recipientPlayerIds = Array.from(new Set(input.recipientPlayerIds.filter(Boolean)));
  if (!recipientPlayerIds.length) return;
  const recipients = await store.user.findMany({
    where: {
      playerId: { in: recipientPlayerIds },
      isActive: true,
      ...(input.actorUserId ? { id: { not: input.actorUserId } } : {}),
    },
    select: {
      id: true,
      notificationPreferences: {
        where: { category: TRADE_NOTIFICATION_CATEGORY },
        select: { inAppEnabled: true },
      },
    },
  });

  for (const recipient of recipients) {
    if (recipient.notificationPreferences[0]?.inAppEnabled === false) continue;
    await createNotification(
      {
        recipientUserId: recipient.id,
        actorUserId: input.actorUserId,
        type: input.type,
        category: TRADE_NOTIFICATION_CATEGORY,
        title: input.title,
        message: input.message,
        href: input.href,
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        metadata: input.metadata,
      },
      store,
    );
  }
}
