import { Prisma, type PrismaClient } from "@prisma/client";

const receiptTables = [
  Prisma.sql`"DeckFolderUndo"`,
  Prisma.sql`"DeckListUndo"`,
  Prisma.sql`"InventoryDeleteUndo"`,
  Prisma.sql`"LocationParentUndo"`,
  Prisma.sql`"StorageMoveUndo"`, // Includes its child lines via ON DELETE CASCADE.
  Prisma.sql`"UnusedLocationUndo"`,
  Prisma.sql`"WishlistRemoval"`,
];

export async function removeExpiredRecords(db: Pick<PrismaClient, "$executeRaw">) {
  let receipts = 0;
  for (const table of receiptTables) {
    // Use the same clock comparison as undo. Lock only this batch, never
    // queue behind a receipt currently being replaced or restored.
    receipts += await db.$executeRaw`
      WITH expired AS (
        SELECT ctid FROM ${table} WHERE "expiresAt" <= statement_timestamp()
        ORDER BY "expiresAt" LIMIT 100 FOR UPDATE SKIP LOCKED
      )
      DELETE FROM ${table} r USING expired WHERE r.ctid = expired.ctid`;
  }

  // Prisma DateTimes on connector rows are UTC timestamps without a zone.
  const cutoff = Prisma.sql`(statement_timestamp() AT TIME ZONE 'UTC' - interval '7 days')`;
  const codes = await db.$executeRaw`
    WITH expired AS (
      SELECT hash FROM "ScanConnectorCode" WHERE "expiresAt" <= ${cutoff}
      ORDER BY "expiresAt" LIMIT 500 FOR UPDATE SKIP LOCKED
    )
    DELETE FROM "ScanConnectorCode" c USING expired WHERE c.hash = expired.hash`;

  // Access expiry alone says nothing about refresh validity. Rotated hashes
  // are also needed for replay detection. Retire the whole family by FK
  // cascade only after its grant has been unusable for a week.
  const grants = await db.$executeRaw`
    WITH expired AS (
      SELECT id FROM "ScanConnectorGrant"
      WHERE "expiresAt" <= ${cutoff} OR "revokedAt" <= ${cutoff}
      ORDER BY LEAST("expiresAt", "revokedAt") LIMIT 10 FOR UPDATE SKIP LOCKED
    )
    DELETE FROM "ScanConnectorGrant" g USING expired WHERE g.id = expired.id`;
  return { receipts, codes, grants };
}
