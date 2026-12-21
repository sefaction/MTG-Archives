import type { Prisma } from "@prisma/client";
import { inventoryCardMatchesPostFilters, type InventoryFilters } from "./inventory-filters";

export const matchingBatchSize = 1000;

// Materialize only a narrow manifest before changing any rows. New splits must
// never re-enter a later page. The caller keeps selection, writes and the
// single undo receipt in one serializable transaction.
export async function matchingInventory(
  tx: Prisma.TransactionClient,
  where: Prisma.InventoryItemWhereInput,
  filters: InventoryFilters,
) {
  // Local Scryfall residuals put a positive ID list at the top level. Keep a
  // large list outside Prisma's bind parameters and intersect it on each page.
  const card = where.cardId;
  const external = card && typeof card === "object" && Object.keys(card).length === 1 &&
    Array.isArray(card.in) && card.in.length > matchingBatchSize ? new Set<string>(card.in) : undefined;
  const base = external ? { ...where, cardId: undefined } : where;
  const needsFacts = Boolean(filters.colorIdentity.length || filters.colors.length || filters.keyword ||
    filters.priceMin !== undefined || filters.priceMax !== undefined);
  const rows: { id: string; updatedAt: Date; createdAt: Date; currentOwnerId: string; quantity: number }[] = [];
  let after: string | undefined;
  for (;;) {
    const batch: (typeof rows[number] & { cardId: string; foilStatus: string })[] = await tx.inventoryItem.findMany({
      where: after ? { AND: [base, { id: { gt: after } }] } : base,
      select: { id: true, updatedAt: true, createdAt: true, currentOwnerId: true, quantity: true, cardId: true, foilStatus: true },
      take: matchingBatchSize,
      orderBy: { id: "asc" },
    });
    const candidates = external ? batch.filter(row => external.has(row.cardId)) : batch;
    const facts = needsFacts && candidates.length ? await tx.card.findMany({
      where: { id: { in: [...new Set(candidates.map(row => row.cardId))] } },
      select: { id: true, colorIdentity: true, colors: true, cardFaces: true, keywords: true, prices: true },
    }) : [];
    const byId = new Map(facts.map(row => [row.id, row]));
    for (const { cardId, foilStatus, ...row } of candidates) {
      if (!needsFacts || inventoryCardMatchesPostFilters(byId.get(cardId), filters, foilStatus)) rows.push(row);
    }
    if (batch.length < matchingBatchSize) break;
    after = batch[batch.length - 1].id;
  }
  return rows;
}
