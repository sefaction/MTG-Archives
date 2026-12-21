import type { Prisma, PrismaClient } from "@prisma/client";

// Only on the root client, in a short autocommit statement BEFORE the read.
// An in-flight writer may already have advanced the sequence. Its shared
// transaction lock prevents us from associating that number with old stock.
// A busy writer makes this a cache miss without waiting behind its transaction.
export async function inventoryBrowseRevision(db: PrismaClient) {
  if (typeof db.$transaction !== "function") return null;
  const [row] = await db.$queryRaw<{ version: string | null }[]>`
    SELECT CASE WHEN pg_try_advisory_xact_lock(1111, 1174)
      THEN pg_sequence_last_value('inventory_browse_revision'::regclass)::text END AS version`;
  return row.version;
}

// A write starting between the probe and the repeatable-read snapshot
// invalidates the prior key. Later writes cannot change that snapshot.
export async function matchesBrowseRevision(tx: Prisma.TransactionClient, version: string) {
  const [row] = await tx.$queryRaw<{ matches: boolean }[]>`
    SELECT pg_sequence_last_value('inventory_browse_revision'::regclass)::text = ${version} AS matches`;
  return row.matches;
}
