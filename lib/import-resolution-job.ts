import { importRowParseError } from "./import-review";
import { ImportResolutionJob, PrismaClient } from "@prisma/client";

import { findOrImportCard } from "./card-import";

export const ACTIVE_IMPORT_RESOLUTION_STATUSES = ["QUEUED", "RUNNING"];
const RETRYABLE_LOOKUP_LIMIT = 3;
export const TERMINAL_IMPORT_RESOLUTION_STATUSES = [
  "COMPLETED",
  "COMPLETED_WITH_REVIEW",
  "FAILED",
  "CANCELLED",
  "STALE",
];

export type ImportResolutionJobStatus =
  | "QUEUED"
  | "RUNNING"
  | "COMPLETED"
  | "COMPLETED_WITH_REVIEW"
  | "FAILED"
  | "CANCELLED"
  | "STALE";

export type ImportResolutionJobConfig = {
  batchSize: number;
  maxBatchesPerRun: number;
  pollIntervalMs: number;
  staleJobTimeoutMinutes: number;
};

export type ParsedImportRowForResolution = {
  name?: string;
  setCode?: string;
  collectorNumber?: string;
  scryfallId?: string;
};

export type ResolutionRow = {
  id: string;
  status: string;
  message: string | null;
  cardPrintingId: string | null;
  parsedRowJson: unknown;
};

export type ResolutionAttemptRecorder = (
  item: {
    id: string;
    status: string;
    message: string | null;
    parsedRowJson: unknown;
  },
  mode: string,
  nextStatus: string,
  method: string,
  confidence: string,
  queryUsed: string | null,
  message: string,
  cardId?: string | null,
  scryfallId?: string | null,
  candidates?: unknown,
  error?: unknown,
) => Promise<void>;

export type ResolutionJobProcessorOptions = {
  prisma: PrismaClient;
  jobId: string;
  config?: Partial<ImportResolutionJobConfig>;
  findCard?: typeof findOrImportCard;
  recordAttempt?: ResolutionAttemptRecorder;
  buildQuery?: (row: ParsedImportRowForResolution) => string;
  recalculateBatchCounts?: (batchId: string) => Promise<void>;
  logger?: Pick<typeof console, "error" | "warn" | "log">;
};

export function getImportResolutionJobConfig(): ImportResolutionJobConfig {
  return {
    batchSize: positiveInt(process.env.IMPORT_RESOLVE_BATCH_SIZE, 50),
    maxBatchesPerRun: nonNegativeInt(
      process.env.IMPORT_RESOLVE_MAX_BATCHES_PER_RUN,
      0,
    ),
    pollIntervalMs: positiveInt(
      process.env.IMPORT_RESOLVE_POLL_INTERVAL_MS,
      1500,
    ),
    staleJobTimeoutMinutes: positiveInt(
      process.env.IMPORT_RESOLVE_STALE_JOB_TIMEOUT_MINUTES,
      15,
    ),
  };
}

export function isActiveImportResolutionStatus(status: string) {
  return ACTIVE_IMPORT_RESOLUTION_STATUSES.includes(status);
}

export function isTerminalImportResolutionStatus(status: string) {
  return TERMINAL_IMPORT_RESOLUTION_STATUSES.includes(status);
}

function positiveInt(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function nonNegativeInt(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

export function isRetryableResolutionStatus(status: string) {
  return ["unmatched", "error", "suggested_match"].includes(status);
}

export function hasDeterministicResolutionInput(
  row: ParsedImportRowForResolution,
) {
  return Boolean(
    row.scryfallId?.trim() ||
    (row.setCode?.trim() && row.collectorNumber?.trim()) ||
    (row.setCode?.trim() && row.name?.trim()),
  );
}

export function isEligibleForAutomaticResolution(item: ResolutionRow) {
  if (item.cardPrintingId || importRowParseError(item.parsedRowJson)) return false;
  if (!isRetryableResolutionStatus(item.status)) return false;
  const parsed = (item.parsedRowJson || {}) as ParsedImportRowForResolution;
  if (!parsed.name?.trim() && !parsed.scryfallId?.trim()) return false;
  return hasDeterministicResolutionInput(parsed);
}

export function resolutionMethodFromMatch(
  match: Awaited<ReturnType<typeof findOrImportCard>>,
) {
  return match.method?.toLowerCase() ?? "unresolved";
}

export function confidenceFromMatch(
  match: Awaited<ReturnType<typeof findOrImportCard>>,
) {
  if (match.confidence !== undefined) return String(match.confidence);
  if (match.status === "matched" || match.status === "new") return "high";
  if (match.status === "ambiguous") return "low";
  return "low";
}

function rowIdentityKey(item: ResolutionRow) {
  const parsed = (item.parsedRowJson || {}) as ParsedImportRowForResolution;
  return JSON.stringify({
    scryfallId: parsed.scryfallId?.trim() || null,
    name: parsed.name?.trim().toLowerCase() || null,
    setCode: parsed.setCode?.trim().toLowerCase() || null,
    collectorNumber: parsed.collectorNumber?.trim() || null,
  });
}

function toNextStatus(match: Awaited<ReturnType<typeof findOrImportCard>>) {
  if (match.status === "matched" || match.status === "new") return "resolved";
  if (match.status === "unmatched" && !match.retryable) return "not_found";
  return match.status;
}

function terminalStatusForCounts(counts: {
  manualReviewRows: number;
  failedRows: number;
  transientErrorRows: number;
}) {
  if (counts.transientErrorRows > 0 || counts.failedRows > 0) return "FAILED";
  if (counts.manualReviewRows > 0) return "COMPLETED_WITH_REVIEW";
  return "COMPLETED";
}

export async function getLatestImportResolutionJob(
  prisma: PrismaClient,
  importBatchId: string,
) {
  return prisma.importResolutionJob.findFirst({
    where: { importBatchId },
    orderBy: { createdAt: "desc" },
  });
}

export async function markStaleImportResolutionJobs(
  prisma: PrismaClient,
  importBatchId: string,
  config = getImportResolutionJobConfig(),
) {
  const cutoff = new Date(
    Date.now() - config.staleJobTimeoutMinutes * 60 * 1000,
  );
  await prisma.importResolutionJob.updateMany({
    where: {
      importBatchId,
      status: "RUNNING",
      OR: [{ lastHeartbeatAt: null }, { lastHeartbeatAt: { lt: cutoff } }],
    },
    data: {
      status: "STALE",
      completedAt: new Date(),
      currentMessage:
        "Resolution job became stale before completion. Resume to continue remaining rows.",
      errorSummary: "Last heartbeat exceeded stale-job timeout.",
    },
  });
}

export async function createOrReuseImportResolutionJob({
  prisma,
  importBatchId,
  createdByUserId,
  config = getImportResolutionJobConfig(),
}: {
  prisma: PrismaClient;
  importBatchId: string;
  createdByUserId?: string | null;
  config?: ImportResolutionJobConfig;
}) {
  await markStaleImportResolutionJobs(prisma, importBatchId, config);
  const active = await prisma.importResolutionJob.findFirst({
    where: {
      importBatchId,
      status: { in: ACTIVE_IMPORT_RESOLUTION_STATUSES },
    },
    orderBy: { createdAt: "desc" },
  });
  if (active) return { job: active, created: false };

  const resumable = await prisma.importResolutionJob.findFirst({
    where: { importBatchId, status: { in: ["STALE"] } },
    orderBy: { createdAt: "desc" },
  });
  if (resumable) {
    const job = await prisma.importResolutionJob.update({
      where: { id: resumable.id },
      data: {
        status: "QUEUED",
        completedAt: null,
        errorSummary: null,
        currentMessage:
          "Resolution job resumed. Already resolved rows will be skipped.",
      },
    });
    return { job, created: false };
  }

  // Keep the starting counts in one snapshot. Eligibility requires a valid
  // quantity and either a Scryfall ID or a name with a set code. The worker
  // still checks each candidate on its cursor page before making a lookup.
  const [batch] = await prisma.$queryRaw<{ total: number; unresolved: number; eligible: number }[]>`
    SELECT coalesce(nullif(b."totalRows", 0), counts.total) AS total, counts.unresolved, counts.eligible
    FROM "ImportBatch" b CROSS JOIN LATERAL (
      SELECT count(*)::int AS total, count(*) FILTER (WHERE pending)::int AS unresolved,
        count(*) FILTER (WHERE pending AND coalesce(data->>'error','') = ''
          AND q BETWEEN 1 AND 2147483647 AND trunc(q) = q
          AND (data->>'scryfallId' ~ '[^[:space:]]' OR
            (data->>'setCode' ~ '[^[:space:]]' AND data->>'name' ~ '[^[:space:]]')))::int AS eligible
      FROM (
        SELECT "cardPrintingId" IS NULL AND status IN ('unmatched','error','suggested_match') AS pending,
          "parsedRowJson" AS data,
          CASE WHEN pg_input_is_valid("parsedRowJson"->>'quantity', 'double precision')
            THEN ("parsedRowJson"->>'quantity')::float8 END AS q
        FROM "ImportBatchItem" WHERE "importBatchId" = b.id
      ) rows
    ) counts WHERE b.id = ${importBatchId}`;
  if (!batch) throw new Error("Import batch not found.");

  try {
    const job = await prisma.importResolutionJob.create({
      data: {
        importBatchId,
        totalRows: batch.total,
        unresolvedRowsAtStart: batch.unresolved,
        eligibleRowsAtStart: batch.eligible,
        createdByUserId: createdByUserId ?? null,
        status: "QUEUED",
        currentMessage: batch.eligible
          ? `Queued ${batch.eligible} rows for automatic resolution.`
          : "No automatically resolvable rows are currently available.",
      },
    });
    return { job, created: true };
  } catch (error: any) {
    if (error?.code === "P2002") {
      const existing = await prisma.importResolutionJob.findFirst({
        where: {
          importBatchId,
          status: { in: ACTIVE_IMPORT_RESOLUTION_STATUSES },
        },
        orderBy: { createdAt: "desc" },
      });
      if (existing) return { job: existing, created: false };
    }
    throw error;
  }
}

export async function cancelImportResolutionJob(
  prisma: PrismaClient,
  jobId: string,
) {
  return prisma.importResolutionJob.update({
    where: { id: jobId },
    data: {
      status: "CANCELLED",
      completedAt: new Date(),
      currentMessage: "Resolution was cancelled.",
    },
  });
}

export function serializeImportResolutionJob(job: ImportResolutionJob | null) {
  if (!job) return null;
  const terminal = isTerminalImportResolutionStatus(job.status);
  const total = job.eligibleRowsAtStart || job.unresolvedRowsAtStart || 0;
  const processed = job.processedRows;
  const percent = total ? Math.round((processed / total) * 100) : 100;
  return {
    id: job.id,
    importBatchId: job.importBatchId,
    status: job.status,
    totalRows: job.totalRows,
    unresolvedRowsAtStart: job.unresolvedRowsAtStart,
    eligibleRowsAtStart: job.eligibleRowsAtStart,
    processedRows: job.processedRows,
    resolvedRows: job.resolvedRows,
    cacheHitRows: job.cacheHitRows,
    scryfallMatchRows: job.scryfallMatchRows,
    manualReviewRows: job.manualReviewRows,
    notFoundRows: job.notFoundRows,
    transientErrorRows: job.transientErrorRows,
    failedRows: job.failedRows,
    scryfallRequestsMade: job.scryfallRequestsMade,
    scryfallRateLimitWaits: job.scryfallRateLimitWaits,
    currentChunk: job.currentChunk,
    currentMessage: job.currentMessage,
    startedAt: job.startedAt?.toISOString() ?? null,
    lastHeartbeatAt: job.lastHeartbeatAt?.toISOString() ?? null,
    completedAt: job.completedAt?.toISOString() ?? null,
    errorSummary: job.errorSummary,
    terminal,
    percent,
  };
}

export async function processImportResolutionJob({
  prisma,
  jobId,
  config: configInput,
  findCard = findOrImportCard,
  recordAttempt,
  buildQuery = () => "",
  recalculateBatchCounts,
  logger = console,
}: ResolutionJobProcessorOptions) {
  const config = { ...getImportResolutionJobConfig(), ...configInput };
  const startedAt = new Date();
  const job = await prisma.importResolutionJob.findUnique({
    where: { id: jobId },
  });
  if (!job) throw new Error("Import resolution job not found.");
  if (
    isTerminalImportResolutionStatus(job.status)
  ) {
    return job;
  }

  // A reused queued job can be returned to more than one web request.
  const claimed = await prisma.importResolutionJob.updateMany({
    where: { id: jobId, status: "QUEUED" },
    data: {
      status: "RUNNING",
      startedAt: job.startedAt ?? startedAt,
      lastHeartbeatAt: startedAt,
      completedAt: null,
      errorSummary: null,
      currentMessage: "Resolution started.",
    },
  });
  if (!claimed.count) return (await prisma.importResolutionJob.findUnique({
    where: { id: jobId },
  })) ?? job;

  const counters = {
    processedRows: job.processedRows,
    resolvedRows: job.resolvedRows,
    cacheHitRows: job.cacheHitRows,
    scryfallMatchRows: job.scryfallMatchRows,
    manualReviewRows: job.manualReviewRows,
    notFoundRows: job.notFoundRows,
    transientErrorRows: job.transientErrorRows,
    failedRows: job.failedRows,
    scryfallRequestsMade: job.scryfallRequestsMade,
    scryfallRateLimitWaits: job.scryfallRateLimitWaits,
    currentChunk: job.currentChunk,
  };

  try {
    let chunksThisRun = 0;
    let consecutiveFailures = 0;
    let lastRowNumber = job.lastRowNumber;
    let lastRowId = job.lastRowId;
    for (;;) {
      const current = await prisma.importResolutionJob.findUnique({
        where: { id: jobId },
      });
      if (!current || current.status === "CANCELLED") {
        return current ?? job;
      }
      if (
        config.maxBatchesPerRun > 0 &&
        chunksThisRun >= config.maxBatchesPerRun
      ) {
        return prisma.importResolutionJob.update({
          where: { id: jobId },
          data: {
            status: "STALE",
            completedAt: new Date(),
            lastHeartbeatAt: new Date(),
            currentMessage: `Stopped after ${chunksThisRun} chunks because IMPORT_RESOLVE_MAX_BATCHES_PER_RUN is set. Resume to continue.`,
          },
        });
      }

      const nextRows = await prisma.importBatchItem.findMany({
        where: {
          importBatchId: current.importBatchId,
          cardPrintingId: null,
          status: { in: ["unmatched", "error", "suggested_match"] },
          ...(lastRowNumber != null && lastRowId ? {
            OR: [
              { rowNumber: { gt: lastRowNumber } },
              { rowNumber: lastRowNumber, id: { gt: lastRowId } },
            ],
          } : {}),
        },
        orderBy: [{ rowNumber: "asc" }, { id: "asc" }],
        take: config.batchSize,
      });
      const eligibleRows = nextRows.filter(isEligibleForAutomaticResolution);

      if (!nextRows.length) {
        const manualReviewRows = await prisma.importBatchItem.count({
          where: {
            importBatchId: current.importBatchId,
            cardPrintingId: null,
            status: {
              in: ["ambiguous", "unmatched", "error", "suggested_match"],
            },
          },
        });
        const status = terminalStatusForCounts({
          manualReviewRows,
          failedRows: counters.failedRows,
          transientErrorRows: counters.transientErrorRows,
        });
        const completed = await prisma.importResolutionJob.update({
          where: { id: jobId },
          data: {
            status,
            manualReviewRows,
            completedAt: new Date(),
            lastHeartbeatAt: new Date(),
            currentMessage:
              status === "COMPLETED"
                ? "Resolution completed. No automatically resolvable rows remain."
                : `Automatic resolution finished. ${manualReviewRows} rows need manual review.`,
          },
        });
        if (recalculateBatchCounts)
          await recalculateBatchCounts(completed.importBatchId);
        return completed;
      }

      counters.currentChunk += 1;
      chunksThisRun += 1;
      const lastRow = nextRows[nextRows.length - 1];
      const matchCache = new Map<
        string,
        Awaited<ReturnType<typeof findCard>>
      >();
      for (const item of eligibleRows) {
        const parsed = (item.parsedRowJson ||
          {}) as ParsedImportRowForResolution;
        const queryUsed = buildQuery(parsed);
        try {
          const cacheKey = rowIdentityKey(item);
          let match = matchCache.get(cacheKey);
          if (!match) {
            match = await findCard(parsed as any);
            matchCache.set(cacheKey, match);
            // Duplicated rows and local catalog hits say nothing about
            // Scryfall's recovery. Count only independent remote outcomes.
            if (match.retryable) consecutiveFailures += 1;
            else if ((match.requestsMade ?? 0) > 0) consecutiveFailures = 0;
            counters.scryfallRequestsMade += match.requestsMade ?? 0;
          }
          const nextStatus = toNextStatus(match);
          if (recordAttempt) {
            await recordAttempt(
              item,
              "job_resolve",
              nextStatus,
              resolutionMethodFromMatch(match),
              confidenceFromMatch(match),
              queryUsed,
              match.message,
              match.card?.id,
              match.card?.scryfallId ?? null,
            );
          }
          await prisma.importBatchItem.update({
            where: { id: item.id },
            data: {
              status: nextStatus,
              message: match.message,
              cardPrintingId: match.card?.id ?? item.cardPrintingId,
            },
          });
          counters.processedRows += 1;
          if (match.cacheHit) counters.cacheHitRows += 1;
          if ((match.requestsMade ?? 0) > 0 && match.card)
            counters.scryfallMatchRows += 1;
          if (nextStatus === "resolved") counters.resolvedRows += 1;
          if (nextStatus === "ambiguous") counters.manualReviewRows += 1;
          if (nextStatus === "not_found") counters.notFoundRows += 1;
          if (nextStatus === "unmatched" && match.retryable)
            counters.transientErrorRows += 1;
        } catch (error) {
          counters.processedRows += 1;
          counters.failedRows += 1;
          const message =
            "Resolution failed while saving matched card data. No inventory was committed.";
          logger.error("[import-resolution-job] row failed", {
            jobId,
            importBatchId: job.importBatchId,
            rowId: item.id,
            chunk: counters.currentChunk,
            error,
          });
          if (recordAttempt) {
            await recordAttempt(
              item,
              "job_resolve",
              "error",
              "unresolved",
              "low",
              queryUsed,
              message,
              null,
              null,
              null,
              error,
            );
          }
          await prisma.importBatchItem.update({
            where: { id: item.id },
            data: { status: "error", message },
          });
        }
        if (consecutiveFailures >= RETRYABLE_LOOKUP_LIMIT) {
          const message = `Stopped after ${consecutiveFailures} consecutive temporary Scryfall failures. Retry when the service recovers. A new pass checks unresolved rows from the beginning and keeps completed matches.`;
          await prisma.importResolutionJob.updateMany({
            where: { id: jobId, status: "RUNNING" },
            data: {
              ...counters, status: "FAILED", errorSummary: message, currentMessage: message,
              lastRowNumber: item.rowNumber, lastRowId: item.id,
              completedAt: new Date(), lastHeartbeatAt: new Date(),
            },
          });
          if (recalculateBatchCounts) await recalculateBatchCounts(job.importBatchId);
          return (await prisma.importResolutionJob.findUnique({ where: { id: jobId } })) ?? job;
        }
      }

      await prisma.importResolutionJob.update({
        where: { id: jobId },
        data: {
          ...counters,
          lastRowNumber: lastRow.rowNumber,
          lastRowId: lastRow.id,
          lastHeartbeatAt: new Date(),
          currentMessage: `${counters.resolvedRows} resolved · ${counters.cacheHitRows} cache hits · ${counters.scryfallMatchRows} Scryfall matches · ${counters.manualReviewRows} need review.`,
        },
      });
      lastRowNumber = lastRow.rowNumber;
      lastRowId = lastRow.id;
      if (eligibleRows.length && recalculateBatchCounts)
        await recalculateBatchCounts(job.importBatchId);
    }
  } catch (error) {
    logger.error("[import-resolution-job] job failed", {
      jobId,
      importBatchId: job.importBatchId,
      chunk: counters.currentChunk,
      error,
    });
    return prisma.importResolutionJob.update({
      where: { id: jobId },
      data: {
        status: "FAILED",
        completedAt: new Date(),
        lastHeartbeatAt: new Date(),
        errorSummary: error instanceof Error ? error.message : String(error),
        currentMessage:
          "Resolution failed unexpectedly. Retry to check unresolved rows from the beginning. Completed matches are preserved.",
      },
    });
  }
}
