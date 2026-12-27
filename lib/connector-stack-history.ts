import type { Prisma } from "@prisma/client";
import { MemberInputError } from "./connector-input-error";

type HistoryInput = { inventoryItemId: string; afterId?: string; limit: number };

// An item can have changed hands. Never forward an audit snapshot, the other
// side of a transfer, free-form reasons, location names or actor identities.
function personalFacts(value: Prisma.JsonValue, playerId: string) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      value.currentOwnerId !== playerId) return null;
  const quantity = value.quantity;
  const finish = value.foilStatus;
  return {
    quantity: typeof quantity === "number" && Number.isSafeInteger(quantity) && quantity >= 0 ? quantity : null,
    finish: finish === "FOIL" || finish === "ETCHED" || finish === "NONFOIL" ? finish : null,
  };
}

export async function stackHistory(tx: Prisma.TransactionClient, playerId: string, input: HistoryInput) {
  const { inventoryItemId, afterId, limit } = input;
  const item = await tx.inventoryItem.findFirst({
    where: { id: inventoryItemId, currentOwnerId: playerId, quantity: { gt: 0 } },
    select: { id: true, cardId: true, quantity: true, foilStatus: true },
  });
  if (!item) throw new MemberInputError("Choose a current stack from your own Inventory.");
  // Unlike the website's broader printing trail this follows just one lot.
  const scope: Prisma.InventoryAuditLogWhereInput = {
    inventoryItemId,
    OR: [
      { beforeJson: { path: ["currentOwnerId"], equals: playerId } },
      { afterJson: { path: ["currentOwnerId"], equals: playerId } },
    ],
  };
  const cursor = afterId ? await tx.inventoryAuditLog.findFirst({
    where: { ...scope, id: afterId }, select: { createdAt: true, id: true },
  }) : null;
  if (afterId && !cursor) throw new MemberInputError("Refresh this stack's history and start at the first page.");
  const events = await tx.inventoryAuditLog.findMany({
    where: cursor ? { AND: [scope, { OR: [
      { createdAt: { lt: cursor.createdAt } },
      { createdAt: cursor.createdAt, id: { lt: cursor.id } },
    ] }] } : scope,
    select: { id: true, createdAt: true, changeType: true, beforeJson: true, afterJson: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: limit + 1,
  });
  return {
    item,
    coverage: "Only events linked to this stack with your ownership recorded. A missing side or field is unknown, not zero.",
    rows: events.slice(0, limit).map(event => ({
      createdAt: event.createdAt.toISOString(),
      changeType: event.changeType,
      before: personalFacts(event.beforeJson, playerId),
      after: personalFacts(event.afterJson, playerId),
    })),
    nextAfterId: events.length > limit ? events[limit - 1].id : null,
  };
}
