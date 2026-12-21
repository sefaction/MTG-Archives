import type { Prisma } from "@prisma/client";

// A concurrent commit can change any one of these rows. Never compare just
// the newest one: concurrent transactions can commit in either order.
export async function inventoryBrowseRevision(db: Pick<Prisma.TransactionClient, "$queryRaw">) {
  const [row] = await db.$queryRaw<{ version: string | null }[]>`
    SELECT string_agg(revision::text, ',' ORDER BY backend) AS version FROM inventory_browse_revision`;
  return row.version;
}
