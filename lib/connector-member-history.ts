import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { MemberInputError } from "./connector-input-error";
import { tradeHistoryWhere, tradeVisibilityWhere } from "./trade-browse";

type Db = Prisma.TransactionClient;
const id = z.string().min(1).max(200);
const limit = z.number().int().min(1).max(100).default(30);
const cursor = z.object({ at: z.string().datetime(), id }).strict();
export const historyInput = {
  query: z.string().trim().max(200).optional(),
  status: z.enum(["COMPLETED", "DECLINED", "CANCELLED", "CANCELED"]).optional(),
  before: cursor.optional(), limit,
};
export const eventsInput = { tradeId: id, after: cursor.optional(), limit };

export async function memberTradeHistory(
  tx: Db, playerId: string, input: z.infer<z.ZodObject<typeof historyInput>>,
) {
  const { before, limit } = input;
  const where = tradeHistoryWhere(tradeVisibilityWhere(false, playerId), {
    historyQ: input.query, historyStatus: input.status,
  });
  const at = before && new Date(before.at);
  const total = await tx.trade.count({ where });
  const matches = await tx.trade.findMany({
    where: { ...where, ...(before && { OR: [
      { proposedAt: { lt: at } }, { proposedAt: at, id: { lt: before.id } },
    ] }) },
    orderBy: [{ proposedAt: "desc" }, { id: "desc" }], take: limit + 1,
    select: {
      id: true, status: true, message: true, proposedAt: true, acceptedAt: true,
      declinedAt: true, cancelledAt: true, completedAt: true,
      proposerPlayer: { select: { displayName: true } },
      receiverPlayer: { select: { displayName: true } },
    },
  });
  const last = matches[limit - 1];
  return { total, rows: matches.slice(0, limit),
    nextBefore: matches.length > limit ? { at: last.proposedAt, id: last.id } : null };
}

export async function memberTradeEvents(
  tx: Db, playerId: string, input: z.infer<z.ZodObject<typeof eventsInput>>,
) {
  const { tradeId, after, limit } = input;
  const trade = await tx.trade.findFirst({
    where: { id: tradeId, ...tradeVisibilityWhere(false, playerId) },
    select: { status: true, _count: { select: { events: true } } },
  });
  if (!trade) throw new MemberInputError("Trade unavailable.");
  const at = after && new Date(after.at);
  const matches = await tx.tradeEvent.findMany({
    where: { tradeId, ...(after && { OR: [
      { createdAt: { gt: at } }, { createdAt: at, id: { gt: after.id } },
    ] }) },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: limit + 1,
    select: {
      id: true, createdAt: true, eventType: true, message: true,
      actorPlayer: { select: { displayName: true } },
    },
  });
  const last = matches[limit - 1];
  return { tradeId, status: trade.status, total: trade._count.events, rows: matches.slice(0, limit),
    nextAfter: matches.length > limit ? { at: last.createdAt, id: last.id } : null };
}

export async function memberImportProgress(tx: Db, playerId: string, batchId: string) {
  const batch = await tx.importBatch.findFirst({
    where: { id: batchId, selectedPlayerId: playerId },
    select: {
      status: true, totalRows: true,
      resolutionJobs: {
        orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 1,
        select: {
          status: true, createdAt: true, startedAt: true, completedAt: true, lastHeartbeatAt: true,
          eligibleRowsAtStart: true, processedRows: true, resolvedRows: true, manualReviewRows: true,
          notFoundRows: true, transientErrorRows: true, failedRows: true,
        },
      },
    },
  });
  if (!batch) throw new MemberInputError("Import unavailable.");
  const counts = await tx.importBatchItem.groupBy({
    by: ["status"], where: { importBatchId: batchId }, orderBy: { status: "asc" }, _count: { _all: true },
  });
  return {
    batchId, status: batch.status, reportedRows: batch.totalRows,
    storedRows: counts.reduce((sum, row) => sum + row._count._all, 0),
    byStatus: counts.map(row => ({ status: row.status, count: row._count._all })),
    latestResolution: batch.resolutionJobs[0] ?? null,
  };
}
