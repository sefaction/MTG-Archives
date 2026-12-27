import type { Prisma } from "@prisma/client";
import { MemberInputError } from "./connector-input-error";
import { checkPersonalMove, latestStorageMove } from "./storage-move-undo";

type Tx = Prisma.TransactionClient;
type ReturnLine = {
  lotId: string;
  restoreLotId: string;
  cardId: string;
  name: string;
  setCode: string;
  collectorNumber: string;
  finish: string;
  language: string;
  condition: string;
  copies: number;
  fromLocationId: string;
  fromLocation: string;
  fromSection: string | null;
  toLocationId: string | null;
  toLocation: string | null;
  toSection: string | null;
};

export async function describeMoveUndo(tx: Tx, actorId: string, playerId: string, receiptId: string) {
  const notice = await latestStorageMove(tx, actorId, playerId);
  if (!notice || notice.id !== receiptId)
    throw new MemberInputError("This move is no longer available to undo.");
  // A partial preview would hide physical work. Larger moves stay on the site.
  const count = await tx.storageMoveUndoLine.count({ where: { receiptId } });
  if (count > 50)
    throw new MemberInputError("Review and undo this large move on Inventory or Locations.");
  await checkPersonalMove(tx, actorId, playerId, receiptId);
  const returns = await tx.$queryRaw<ReturnLine[]>`
    SELECT i.id AS "lotId", l."sourceId" AS "restoreLotId", i."cardId",
      c.name, c."setCode", c."collectorNumber", i."foilStatus" AS finish,
      i.language, i.condition, i.quantity AS copies, d.id AS "fromLocationId",
      d.name AS "fromLocation", i."locationSection" AS "fromSection",
      l."originalLocation" AS "toLocationId", o.name AS "toLocation",
      l."originalSection" AS "toSection"
    FROM "StorageMoveUndoLine" l
    JOIN "InventoryItem" i ON i.id=COALESCE(l."splitId",l."sourceId")
    JOIN "Card" c ON c.id=i."cardId"
    JOIN "InventoryLocation" d ON d.id=i."locationId"
    LEFT JOIN "InventoryLocation" o ON o.id=l."originalLocation"
    WHERE l."receiptId"=${receiptId} AND i."currentOwnerId"=${playerId}
      AND d."ownerPlayerId"=${playerId}
    ORDER BY l."sourceId"`;
  if (!returns.length || returns.length !== count ||
      returns.reduce((total, line) => total + line.copies, 0) !== notice.movedCards)
    throw new MemberInputError("The complete move could not be verified. Refresh Inventory.");
  return {
    action: "undo_storage_move" as const,
    receiptId, copies: notice.movedCards, undoUntil: notice.expiresAt.toISOString(),
    returns,
    instruction: "Put these copies back before confirming. A null destination means unassigned storage.",
  };
}
