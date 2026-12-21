import assert from "node:assert/strict";
import test from "node:test";
import { DeliveryPermissionError } from "../lib/notification-delivery";
import { deliverNotificationWebhook, encryptWebhookValue } from "../lib/webhook-delivery";

test("every webhook attempt requires a current enabled user, owned notification and category", async t => {
  const original = process.env.NOTIFICATION_WEBHOOK_ENCRYPTION_KEY;
  process.env.NOTIFICATION_WEBHOOK_ENCRYPTION_KEY = Buffer.alloc(32, 2).toString("base64");
  t.after(() => {
    if (original === undefined) delete process.env.NOTIFICATION_WEBHOOK_ENCRYPTION_KEY;
    else process.env.NOTIFICATION_WEBHOOK_ENCRYPTION_KEY = original;
  });
  const endpoint = {
    enabled: true, deliveryType: "SIGNED_JSON", allowPrivateNetwork: false,
    urlEncrypted: encryptWebhookValue("https://example.test/target"), secretEncrypted: encryptWebhookValue("test"),
  };
  const user = { isActive: true, notifications: [{ category: "trade", type: "trade.accepted" }],
    notificationPreferences: [{ category: "trade" }] };
  const store = {
    notificationWebhookEndpoint: { findUnique: async ({ select }: any) => {
      assert.equal(select.user.select.notifications.where.id, "n1");
      assert.equal(select.user.select.notificationPreferences.where.webhookEnabled, true);
      return { ...endpoint, user };
    } },
    tradeAnnouncementWebhookEndpoint: { findUnique: async () => endpoint },
  } as never;
  const job = { idempotencyKey: "key", notificationId: "n1", sourceType: "notification",
    sourceId: "n1", destinationKey: "e1", payload: { test: false } };
  let sends = 0;
  const send = async () => { sends++; };
  const attempt = () => deliverNotificationWebhook(job, store, send);
  await attempt();
  user.notificationPreferences = [{ category: "other" }];
  await assert.rejects(attempt(), DeliveryPermissionError);
  job.payload.test = true;
  await assert.rejects(attempt(), DeliveryPermissionError);
  user.notifications = [];
  await assert.rejects(attempt(), DeliveryPermissionError);
  user.notifications = [{ category: "system", type: "system.webhook_test" }];
  endpoint.enabled = false;
  await attempt();
  user.isActive = false;
  await assert.rejects(attempt(), DeliveryPermissionError);
  assert.equal(sends, 2);
  endpoint.enabled = true;
  await deliverNotificationWebhook({ ...job, destinationKey: "trade-announcement:e1",
    sourceType: "trade.completed", notificationId: null, payload: { test: false } }, store, send);
  assert.equal(sends, 3, "shared announcements use their own endpoint settings");
});
