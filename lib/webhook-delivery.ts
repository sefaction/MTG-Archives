import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from "node:crypto";
import { lookup } from "node:dns/promises";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import type { Prisma } from "@prisma/client";
import {
  enqueueEventDelivery,
  enqueueNotificationDelivery,
  DeliveryPermissionError,
  type NotificationDeliveryHandlerContext,
} from "@/lib/notification-delivery";
import { prisma } from "@/lib/prisma";
import { loadWebhookEncryptionKey } from "@/lib/webhook-encryption-key";

export const WEBHOOK_TRANSPORT = "webhook";
export const WEBHOOK_PAYLOAD_VERSION = "1";
export const TRADE_ANNOUNCEMENT_DESTINATION_PREFIX = "trade-announcement:";
export const WEBHOOK_ENDPOINT_TYPES = {
  signedJson: "SIGNED_JSON",
  discord: "DISCORD",
} as const;
export type WebhookEndpointType =
  (typeof WEBHOOK_ENDPOINT_TYPES)[keyof typeof WEBHOOK_ENDPOINT_TYPES];
export type TradeAnnouncementCard = {
  name: string;
  quantity: number;
  setCode?: string | null;
  collectorNumber?: string | null;
  imageUrl?: string | null;
};
export type TradeAnnouncementInput = {
  tradeId: string;
  proposerName: string;
  receiverName: string;
  offeredCards: TradeAnnouncementCard[];
  requestedCards: TradeAnnouncementCard[];
  createdAt: Date;
  test?: boolean;
};
export const WEBHOOK_NOTIFICATION_CATEGORIES = [
  "trades",
  "wishlist_digest",
] as const;

const MAX_URL_LENGTH = 2_048;
const MAX_RESPONSE_BYTES = 16 * 1_024;
const DEFAULT_TIMEOUT_MS = 8_000;
const ENCRYPTED_VALUE_VERSION = "v1";
const discordWebhookHosts = new Set([
  "discord.com",
  "canary.discord.com",
  "ptb.discord.com",
  "discordapp.com",
  "canary.discordapp.com",
  "ptb.discordapp.com",
]);

const alwaysBlocked = new BlockList();
alwaysBlocked.addSubnet("0.0.0.0", 8, "ipv4");
alwaysBlocked.addSubnet("127.0.0.0", 8, "ipv4");
alwaysBlocked.addSubnet("169.254.0.0", 16, "ipv4");
alwaysBlocked.addSubnet("224.0.0.0", 4, "ipv4");
alwaysBlocked.addSubnet("240.0.0.0", 4, "ipv4");
alwaysBlocked.addAddress("::", "ipv6");
alwaysBlocked.addAddress("::1", "ipv6");
alwaysBlocked.addSubnet("fe80::", 10, "ipv6");
alwaysBlocked.addSubnet("ff00::", 8, "ipv6");

const privateBlocked = new BlockList();
privateBlocked.addSubnet("10.0.0.0", 8, "ipv4");
privateBlocked.addSubnet("100.64.0.0", 10, "ipv4");
privateBlocked.addSubnet("172.16.0.0", 12, "ipv4");
privateBlocked.addSubnet("192.168.0.0", 16, "ipv4");
privateBlocked.addSubnet("198.18.0.0", 15, "ipv4");
privateBlocked.addSubnet("fc00::", 7, "ipv6");

const blockedHostnames = new Set([
  "localhost",
  "metadata.amazonaws.com",
  "metadata.google.internal",
]);

export function webhookEncryptionAvailable() {
  try {
    loadWebhookEncryptionKey();
    return true;
  } catch {
    return false;
  }
}

export function encryptWebhookValue(value: string) {
  const normalized = value.trim();
  if (!normalized) throw new Error("Encrypted webhook value is required.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", loadWebhookEncryptionKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(normalized, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [
    ENCRYPTED_VALUE_VERSION,
    iv.toString("base64url"),
    tag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
}

export function decryptWebhookValue(value: string) {
  const [version, ivText, tagText, ciphertextText, extra] = value.split(".");
  if (
    version !== ENCRYPTED_VALUE_VERSION ||
    !ivText ||
    !tagText ||
    !ciphertextText ||
    extra
  ) {
    throw new Error("Encrypted webhook value is invalid.");
  }
  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      loadWebhookEncryptionKey(),
      Buffer.from(ivText, "base64url"),
    );
    decipher.setAuthTag(Buffer.from(tagText, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(ciphertextText, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw new Error(
      "Webhook credentials could not be decrypted with the configured key.",
    );
  }
}

export function webhookSecretHint(secret: string) {
  const normalized = secret.trim();
  return `••••${normalized.slice(-4)}`;
}

export function validateWebhookUrlSyntax(
  value: string,
  allowPrivateNetwork: boolean,
) {
  const normalized = value.trim();
  if (!normalized || normalized.length > MAX_URL_LENGTH) {
    throw new Error(
      "Webhook URL is required and must be 2,048 characters or fewer.",
    );
  }
  let url: URL;
  try {
    url = new URL(normalized);
  } catch {
    throw new Error("Webhook URL is invalid.");
  }
  const allowedProtocols = allowPrivateNetwork
    ? ["https:", "http:"]
    : ["https:"];
  if (!allowedProtocols.includes(url.protocol)) {
    throw new Error(
      allowPrivateNetwork
        ? "Webhook URL must use HTTP or HTTPS."
        : "Public webhook URLs must use HTTPS.",
    );
  }
  if (!url.hostname || url.username || url.password) {
    throw new Error(
      "Webhook URLs cannot include embedded usernames or passwords.",
    );
  }
  if (url.hash) throw new Error("Webhook URLs cannot include fragments.");
  return url;
}

export function parseWebhookEndpointType(value: unknown): WebhookEndpointType {
  return value === WEBHOOK_ENDPOINT_TYPES.discord
    ? WEBHOOK_ENDPOINT_TYPES.discord
    : WEBHOOK_ENDPOINT_TYPES.signedJson;
}

export function validateDiscordWebhookUrl(value: string) {
  const url = validateWebhookUrlSyntax(value, false);
  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!discordWebhookHosts.has(hostname)) {
    throw new Error(
      "Discord destinations must use an official Discord webhook URL.",
    );
  }
  if (
    !/^\/api(?:\/v\d+)?\/webhooks\/\d+\/[A-Za-z0-9._-]+\/?$/.test(url.pathname)
  ) {
    throw new Error("Discord webhook URL is invalid.");
  }
  return url;
}

export function webhookUrlHint(value: string) {
  const url = new URL(value);
  return `${url.protocol}//${url.host}/…`;
}

function addressBlocked(
  address: string,
  family: 4 | 6,
  allowPrivateNetwork: boolean,
) {
  const type = family === 4 ? "ipv4" : "ipv6";
  return (
    (family === 6 && address.toLowerCase().startsWith("::ffff:")) ||
    alwaysBlocked.check(address, type) ||
    (!allowPrivateNetwork && privateBlocked.check(address, type))
  );
}

export async function resolveWebhookTarget(
  input: string,
  allowPrivateNetwork: boolean,
) {
  const url = validateWebhookUrlSyntax(input, allowPrivateNetwork);
  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  if (
    blockedHostnames.has(hostname) ||
    hostname.endsWith(".localhost") ||
    (!allowPrivateNetwork && hostname.endsWith(".local"))
  ) {
    throw new Error("Webhook destination hostname is blocked.");
  }
  const literalFamily = isIP(hostname);
  const addresses = literalFamily
    ? [{ address: hostname, family: literalFamily as 4 | 6 }]
    : await lookup(hostname, { all: true, verbatim: true });
  if (!addresses.length)
    throw new Error("Webhook destination did not resolve.");
  for (const result of addresses) {
    const family: 4 | 6 = result.family === 6 ? 6 : 4;
    if (addressBlocked(result.address, family, allowPrivateNetwork)) {
      throw new Error(
        allowPrivateNetwork
          ? "Webhook destination resolves to a blocked local or link-local address."
          : "Webhook destination resolves to a private or blocked address.",
      );
    }
  }
  return {
    url,
    address: {
      address: addresses[0].address,
      family: addresses[0].family === 6 ? (6 as const) : (4 as const),
    },
  };
}

export function buildWebhookPayload(input: {
  notificationId: string;
  type: string;
  category: string;
  title: string;
  message: string | null;
  href: string | null;
  createdAt: Date;
  test?: boolean;
}): Prisma.InputJsonObject {
  return {
    version: WEBHOOK_PAYLOAD_VERSION,
    event: input.test ? "notification.test" : "notification.created",
    createdAt: input.createdAt.toISOString(),
    test: Boolean(input.test),
    notification: {
      id: input.notificationId,
      type: input.type,
      category: input.category,
      title: input.title,
      message: input.message,
      href: input.href,
    },
  };
}

function boundedAnnouncementCards(cards: TradeAnnouncementCard[]) {
  return cards.slice(0, 50).map((card) => ({
    name: card.name.trim().slice(0, 160) || "Unknown card",
    quantity: Math.min(Math.max(Math.floor(card.quantity), 1), 999),
    setCode: card.setCode?.trim().toUpperCase().slice(0, 12) || null,
    collectorNumber: card.collectorNumber?.trim().slice(0, 32) || null,
    imageUrl: card.imageUrl?.trim().slice(0, MAX_URL_LENGTH) || null,
  }));
}

export function buildTradeAnnouncementPayload(
  input: TradeAnnouncementInput,
): Prisma.InputJsonObject {
  return {
    version: WEBHOOK_PAYLOAD_VERSION,
    event: input.test ? "trade.announcement_test" : "trade.completed",
    createdAt: input.createdAt.toISOString(),
    test: Boolean(input.test),
    trade: {
      id: input.tradeId.trim().slice(0, 160),
      proposer: {
        name: input.proposerName.trim().slice(0, 160) || "Proposer",
        cards: boundedAnnouncementCards(input.offeredCards),
      },
      receiver: {
        name: input.receiverName.trim().slice(0, 160) || "Recipient",
        cards: boundedAnnouncementCards(input.requestedCards),
      },
    },
  };
}

function jsonRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function jsonText(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function jsonNumber(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function discordTradeCardList(value: unknown) {
  if (!Array.isArray(value)) return "No cards listed.";
  const lines = value.slice(0, 50).map((entry) => {
    const card = jsonRecord(entry);
    const name = jsonText(card?.name, "Unknown card").slice(0, 160);
    const quantity = Math.max(1, Math.floor(jsonNumber(card?.quantity, 1)));
    const setCode = jsonText(card?.setCode).toUpperCase();
    const collectorNumber = jsonText(card?.collectorNumber);
    const printing = setCode
      ? ` · ${setCode}${collectorNumber ? ` #${collectorNumber}` : ""}`
      : "";
    return `${quantity}× ${name}${printing}`;
  });
  let result = lines.join("\n") || "No cards listed.";
  if (result.length > 1_024) result = `${result.slice(0, 1_010)}…`;
  return result;
}

function discordTradeAnnouncementPayload(
  root: Record<string, unknown>,
): Prisma.InputJsonObject | null {
  const trade = jsonRecord(root.trade);
  const proposer = jsonRecord(trade?.proposer);
  const receiver = jsonRecord(trade?.receiver);
  if (!trade || !proposer || !receiver) return null;
  const proposerName = jsonText(proposer.name, "Proposer").slice(0, 160);
  const receiverName = jsonText(receiver.name, "Recipient").slice(0, 160);
  const createdAt = jsonText(root.createdAt);
  const imageEmbeds: Prisma.InputJsonObject[] = [];
  const cards = [
    ...(Array.isArray(proposer.cards) ? proposer.cards : []),
    ...(Array.isArray(receiver.cards) ? receiver.cards : []),
  ];
  for (const entry of cards) {
    if (imageEmbeds.length >= 8) break;
    const card = jsonRecord(entry);
    const imageUrl = jsonText(card?.imageUrl).trim();
    if (!imageUrl) continue;
    const name = jsonText(card?.name, "Card").slice(0, 240);
    const quantity = Math.max(1, Math.floor(jsonNumber(card?.quantity, 1)));
    imageEmbeds.push({
      title: quantity > 1 ? `${quantity}× ${name}` : name,
      color: 0xa855f7,
      image: { url: imageUrl },
    });
  }
  return {
    username: "MTG Archives",
    allowed_mentions: { parse: [] },
    embeds: [
      {
        title:
          root.test === true ? "Trade announcement test" : "Trade completed",
        description: `${proposerName} and ${receiverName} completed a trade.`,
        color: 0xa855f7,
        fields: [
          {
            name: `${proposerName} sent`,
            value: discordTradeCardList(proposer.cards),
            inline: true,
          },
          {
            name: `${receiverName} sent`,
            value: discordTradeCardList(receiver.cards),
            inline: true,
          },
        ],
        footer: {
          text:
            root.test === true
              ? "Test delivery · MTG Archives"
              : "MTG Archives trade announcement",
        },
        ...(createdAt ? { timestamp: createdAt } : {}),
      },
      ...imageEmbeds,
    ],
  };
}

export function buildDiscordWebhookPayload(
  payload: unknown,
): Prisma.InputJsonObject {
  const root = jsonRecord(payload);
  if (
    root &&
    (root.event === "trade.completed" ||
      root.event === "trade.announcement_test")
  ) {
    const announcement = discordTradeAnnouncementPayload(root);
    if (announcement) return announcement;
  }
  const notification = jsonRecord(root?.notification);
  const title = jsonText(notification?.title, "MTG Archives notification")
    .trim()
    .slice(0, 256);
  const message = jsonText(
    notification?.message,
    "A new notification is available.",
  )
    .trim()
    .slice(0, 4_096);
  const category = jsonText(notification?.category, "system")
    .trim()
    .slice(0, 1_024);
  const href = jsonText(notification?.href).trim().slice(0, 1_024);
  const createdAt = jsonText(root?.createdAt);
  const fields: Prisma.InputJsonObject[] = [
    { name: "Category", value: category || "system", inline: true },
  ];
  if (href) {
    fields.push({
      name: "Open in MTG Archives",
      value: `\`${href}\``,
      inline: false,
    });
  }
  return {
    username: "MTG Archives",
    allowed_mentions: { parse: [] },
    embeds: [
      {
        title: title || "MTG Archives notification",
        description: message || "A new notification is available.",
        color: 0x22d3ee,
        fields,
        footer: {
          text: root?.test === true ? "Test delivery" : "MTG Archives",
        },
        ...(createdAt ? { timestamp: createdAt } : {}),
      },
    ],
  };
}

export function webhookSignature(
  secret: string,
  timestamp: string,
  rawBody: string,
) {
  return createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
}

export function createPinnedLookup(address: {
  address: string;
  family: 4 | 6;
}): LookupFunction {
  return (_hostname, options, callback) => {
    if (options.all) {
      callback(null, [address]);
      return;
    }
    callback(null, address.address, address.family);
  };
}

type WebhookEnqueueStore = Pick<
  Prisma.TransactionClient,
  | "notificationDeliveryJob"
  | "notificationPreference"
  | "notificationWebhookEndpoint"
>;

type TradeAnnouncementEnqueueStore = Pick<
  Prisma.TransactionClient,
  "notificationDeliveryJob" | "tradeAnnouncementWebhookEndpoint"
>;

export function tradeAnnouncementDestinationKey(endpointId: string) {
  return `${TRADE_ANNOUNCEMENT_DESTINATION_PREFIX}${endpointId}`;
}

export async function enqueueTradeAnnouncementDeliveries(
  input: TradeAnnouncementInput,
  store: TradeAnnouncementEnqueueStore = prisma,
) {
  const endpoints = await store.tradeAnnouncementWebhookEndpoint.findMany({
    where: { enabled: true },
    select: { id: true },
  });
  const payload = buildTradeAnnouncementPayload(input);
  return Promise.all(
    endpoints.map((endpoint) =>
      enqueueEventDelivery(
        {
          sourceType: input.test
            ? "trade.announcement_test"
            : "trade.completed",
          sourceId: input.tradeId,
          transport: WEBHOOK_TRANSPORT,
          destinationKey: tradeAnnouncementDestinationKey(endpoint.id),
          payload,
          ...(input.test ? { maxAttempts: 1 } : {}),
        },
        store,
      ),
    ),
  );
}

export async function enqueueWebhookDeliveriesForNotification(
  notification: {
    id: string;
    recipientUserId: string;
    type: string;
    category: string;
    title: string;
    message: string | null;
    href: string | null;
    createdAt: Date;
  },
  store: WebhookEnqueueStore = prisma,
) {
  const preference = await store.notificationPreference.findUnique({
    where: {
      userId_category: {
        userId: notification.recipientUserId,
        category: notification.category,
      },
    },
    select: { webhookEnabled: true },
  });
  if (preference?.webhookEnabled !== true) return [];
  const endpoints = await store.notificationWebhookEndpoint.findMany({
    where: { userId: notification.recipientUserId, enabled: true },
    select: { id: true },
  });
  const payload = buildWebhookPayload({
    notificationId: notification.id,
    type: notification.type,
    category: notification.category,
    title: notification.title,
    message: notification.message,
    href: notification.href,
    createdAt: notification.createdAt,
  });
  return Promise.all(
    endpoints.map((endpoint) =>
      enqueueNotificationDelivery(
        {
          notificationId: notification.id,
          transport: WEBHOOK_TRANSPORT,
          destinationKey: endpoint.id,
          payload,
        },
        store,
      ),
    ),
  );
}

function payloadIsTest(payload: Prisma.JsonValue) {
  return (
    typeof payload === "object" &&
    payload !== null &&
    !Array.isArray(payload) &&
    payload.test === true
  );
}

async function postWebhook(input: {
  url: string;
  allowPrivateNetwork: boolean;
  secret?: string;
  idempotencyKey: string;
  payload: Prisma.JsonValue | Prisma.InputJsonValue;
  timeoutMs?: number;
}) {
  const target = await resolveWebhookTarget(
    input.url,
    input.allowPrivateNetwork,
  );
  const body = JSON.stringify(input.payload);
  const timestamp = Math.floor(Date.now() / 1_000).toString();
  const signature = input.secret
    ? webhookSignature(input.secret, timestamp, body)
    : null;
  const request = target.url.protocol === "https:" ? httpsRequest : httpRequest;
  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      if (error) reject(error);
      else resolve();
    };
    const req = request(
      target.url,
      {
        method: "POST",
        agent: false,
        maxHeaderSize: 16 * 1_024,
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
          "User-Agent": "MTG-Archives-Webhook/1",
          ...(signature
            ? {
                "X-MTG-Archives-Webhook-Id": input.idempotencyKey,
                "X-MTG-Archives-Webhook-Timestamp": timestamp,
                "X-MTG-Archives-Webhook-Signature": `v1=${signature}`,
              }
            : {}),
        },
        lookup: createPinnedLookup(target.address),
      },
      (response) => {
        let bytes = 0;
        response.on("data", (chunk: Buffer) => {
          bytes += chunk.length;
          if (bytes > MAX_RESPONSE_BYTES) {
            response.destroy(
              new Error("Webhook response exceeded the 16 KiB limit."),
            );
          }
        });
        response.on("error", (error) => finish(error));
        response.on("end", () => {
          const status = response.statusCode ?? 0;
          if (status < 200 || status >= 300) {
            finish(new Error(`Webhook returned HTTP ${status}.`));
          } else {
            finish();
          }
        });
      },
    );
    req.setTimeout(input.timeoutMs ?? DEFAULT_TIMEOUT_MS, () => {
      req.destroy(new Error("Webhook request timed out."));
    });
    req.on("error", (error) => finish(error));
    req.end(body);
  });
}

export async function deliverNotificationWebhook(
  { idempotencyKey, destinationKey, payload, notificationId, sourceType }: NotificationDeliveryHandlerContext,
  store: Pick<typeof prisma, "tradeAnnouncementWebhookEndpoint" | "notificationWebhookEndpoint"> = prisma,
  send = postWebhook,
) {
  const endpointSelect = {
    enabled: true,
    deliveryType: true,
    allowPrivateNetwork: true,
    urlEncrypted: true,
    secretEncrypted: true,
  } as const;
  const announcementEndpointId = destinationKey.startsWith(
    TRADE_ANNOUNCEMENT_DESTINATION_PREFIX,
  )
    ? destinationKey.slice(TRADE_ANNOUNCEMENT_DESTINATION_PREFIX.length)
    : null;
  const announcement = announcementEndpointId
    ? await store.tradeAnnouncementWebhookEndpoint.findUnique({
        where: { id: announcementEndpointId },
        select: endpointSelect,
      }) : null;
  const personal = announcementEndpointId ? null
    : await store.notificationWebhookEndpoint.findUnique({
        where: { id: destinationKey },
        select: {
          ...endpointSelect,
          user: { select: {
            isActive: true,
            notifications: { where: { id: notificationId ?? "" }, select: { category: true, type: true } },
            notificationPreferences: { where: { webhookEnabled: true }, select: { category: true } },
          } },
        },
      });
  const endpoint = announcement ?? personal;
  if (!endpoint) throw new DeliveryPermissionError("Webhook endpoint no longer exists.");
  if (personal) {
    // Read the notification through the current endpoint owner. A deleted
    // notification or reassigned endpoint must never deliver an old payload.
    const notification = personal.user.notifications[0];
    if (!personal.user.isActive || !notificationId || !notification || sourceType !== "notification") {
      throw new DeliveryPermissionError("Webhook recipient is inactive or the notification is unavailable.");
    }
    const explicitTest = notification.type === "system.webhook_test" && payloadIsTest(payload);
    if (!explicitTest && (!endpoint.enabled ||
        !personal.user.notificationPreferences.some(row => row.category === notification.category))) {
      throw new DeliveryPermissionError("Webhook delivery is disabled for this destination or category.");
    }
  } else if (!endpoint.enabled && !(sourceType === "trade.announcement_test" && payloadIsTest(payload))) {
    throw new DeliveryPermissionError("Webhook endpoint is disabled.");
  }
  const url = decryptWebhookValue(endpoint.urlEncrypted);
  if (endpoint.deliveryType === WEBHOOK_ENDPOINT_TYPES.discord) {
    const discordUrl = validateDiscordWebhookUrl(url);
    discordUrl.searchParams.set("wait", "true");
    await send({
      url: discordUrl.toString(),
      allowPrivateNetwork: false,
      idempotencyKey,
      payload: buildDiscordWebhookPayload(payload),
    });
    return;
  }
  if (!endpoint.secretEncrypted) {
    throw new Error("Signed webhook endpoint has no signing secret.");
  }
  await send({
    url,
    allowPrivateNetwork: endpoint.allowPrivateNetwork,
    secret: decryptWebhookValue(endpoint.secretEncrypted),
    idempotencyKey,
    payload,
  });
}
