import { PrismaClient } from "@prisma/client";
import { decryptWebhookValue } from "./webhook-delivery";

export const webhookKeyWarning =
  "Some saved webhook credentials cannot be decrypted. Restore the original webhook key from protected storage before resuming deliveries, or recreate those destinations.";
const unavailable = "Unable to check the saved webhook credentials. Verify the original encryption key before resuming deliveries.";

export async function checkBackupWebhooks(db: Pick<PrismaClient, "$queryRaw">) {
  try {
    // Return only an operator warning. Neither destinations nor secrets
    // belong in the restore result, logs or administrator page.
    const endpoints = await db.$queryRaw<{ urlEncrypted: string; secretEncrypted: string | null }[]>`
      SELECT "urlEncrypted", "secretEncrypted" FROM "NotificationWebhookEndpoint"
      UNION ALL SELECT "urlEncrypted", "secretEncrypted" FROM "TradeAnnouncementWebhookEndpoint"`;
    try {
      for (const endpoint of endpoints) {
        decryptWebhookValue(endpoint.urlEncrypted);
        if (endpoint.secretEncrypted !== null) decryptWebhookValue(endpoint.secretEncrypted);
      }
    } catch { return webhookKeyWarning; }
    return null;
  } catch { return unavailable; }
}

export async function checkRestoredWebhooks(databaseUrl: string) {
  // Restore can replace the schema behind the application connection pool.
  // Use a fresh connection to the exact restore target after commit.
  try {
    const db = new PrismaClient({ datasourceUrl: databaseUrl });
    try { return await checkBackupWebhooks(db); }
    finally { await db.$disconnect(); }
  } catch { return unavailable; }
}
