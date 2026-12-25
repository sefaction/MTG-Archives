import type { Prisma } from "@prisma/client";
import { acquisitionDefaultsSchema, acquisitionReviewDecisionSchema, emptyAcquisitionDefaults } from "./acquisition-review";
import { MemberInputError } from "./connector-input-error";
import { ConnectorAuthorizationError, type connectorAccess } from "./scan-connector-auth";
import { connectorScopes } from "./scan-connector-policy";
import { SCANNER_CAPTURE_PROVIDER } from "./scanner-run-protocol";
import { settledScannerTransfer } from "./scanner-drain-policy";

export const manageScopes = ["scans:read", "archive:read", "archive:write", "scans:manage"];
const providers = ["phone-photo-v1", SCANNER_CAPTURE_PROVIDER];
export type Access = Awaited<ReturnType<typeof connectorAccess>>;
type Tx = Prisma.TransactionClient;

// Check ownership even on receipt replay. An all-user listing/recognition grant
// never confers authority to change another member's defaults, reviews or stock.
export async function authorizedBatch(tx: Tx, access: Access, sessionId: string, manage = false) {
  const row = await tx.acquisitionSession.findUnique({
    where: { id: sessionId },
    include: {
      run: { select: { id: true, providerId: true } },
      ownerPlayer: { select: { id: true, displayName: true, active: true } },
      location: { select: { name: true, ownerPlayerId: true } },
      leagueOpening: { select: { id: true } },
    },
  });
  if (!row?.run || !providers.includes(row.run.providerId) || row.intent !== "ADD_NEW" ||
      row.cancelledAt || row.deletedAt || row.trashedAt || row.phase === "CANCELLED" ||
      !row.ownerPlayer.active || (!access.actor.adminMode && row.ownerPlayerId !== access.user.playerId))
    throw new MemberInputError("Capture batch unavailable.");
  if (manage && row.ownerPlayerId !== access.user.playerId && !access.grant.scopes.includes("admin:scans:manage"))
    throw new ConnectorAuthorizationError(connectorScopes.filter(scope =>
      scope === "admin:scans:manage" || access.grant.scopes.includes(scope)).join(" "));
  if (manage) {
    if (row.leagueOpening) throw new MemberInputError("Cards from this League batch were already added. Finish it on the Scan page.");
    await tx.$queryRaw`SELECT id FROM "AcquisitionSession" WHERE id=${sessionId} FOR UPDATE`;
  }
  return { ...row, runId: row.run.id };
}

export async function remainingOpenBatches(tx: Tx, ownerPlayerId: string) {
  // Same definition of "open" as list_open_batches, including unsettled captures.
  return tx.acquisitionSession.count({ where: {
    ownerPlayerId, cancelledAt: null, deletedAt: null, trashedAt: null, phase: { not: "CANCELLED" },
    run: { providerId: { in: providers } },
    OR: [
      { phase: { in: ["DRAFT", "CAPTURING", "PAUSED", "STOPPING"] } },
      { run: { candidates: { some: { excluded: false, ignored: false, receipt: null } } } },
    ],
  } });
}

export type Batch = Awaited<ReturnType<typeof authorizedBatch>>;
export async function batchState(tx: Tx, batch: Batch) {
  const runId = batch.runId;
  const candidates = await tx.acquisitionCandidate.findMany({
    where: { runId },
    select: { physicalId: true, revision: true, excluded: true, ignored: true, review: true,
      receipt: { select: { candidateId: true } } },
    orderBy: { id: "asc" },
  });
  const slots = await tx.acquisitionCaptureSlot.findMany({
    where: { runId }, select: { id: true, position: true, generation: true,
      photos: { where: { ready: true, purgedAt: null, side: "FRONT" },
        select: { id: true, generation: true, digest: true } } },
  });
  const bySlot = new Map(slots.map(slot => [slot.id, slot]));
  const exclusions = { committed: 0, ignored: 0, excluded: 0 };
  const cards = candidates.flatMap(candidate => {
    const slot = bySlot.get(candidate.physicalId);
    bySlot.delete(candidate.physicalId);
    if (candidate.receipt) { exclusions.committed++; return []; }
    if (candidate.excluded) { exclusions.excluded++; return []; }
    if (candidate.ignored) { exclusions.ignored++; return []; }
    const photo = slot?.photos.find(p => p.generation === slot.generation);
    const review = acquisitionReviewDecisionSchema.strip().safeParse(candidate.review);
    return [{ position: slot?.position, photo, revision: candidate.revision,
      saved: candidate.review !== null, decision: review.success ? review.data : null }];
  }).sort((a, b) => (a.position ?? -1) - (b.position ?? -1));
  const unassigned = Math.max(0, bySlot.size - batch.scannerReleasedSlots);
  const transfer = await tx.scannerRun.findFirst({ where: { acquisitionRunId: runId, NOT: settledScannerTransfer }, select: { id: true } });
  const defaults = acquisitionDefaultsSchema.parse(batch.reviewDefaults ?? emptyAcquisitionDefaults);
  const confirmed = cards.filter(c => c.decision).length;
  const summary = {
    sessionId: batch.id, batchNumber: batch.batchNumber, owner: batch.ownerPlayer, phase: batch.phase,
    revision: batch.revision, defaultsRevision: batch.defaultsRevision, defaults,
    destination: { locationId: batch.locationId, section: batch.section,
      name: batch.location?.ownerPlayerId === batch.ownerPlayerId ? batch.location.name : null },
    counts: {
      confirmed, pending: cards.length - confirmed, unreviewed: cards.filter(c => !c.saved).length,
      incompleteChoices: cards.filter(c => c.saved && !c.decision).length,
      unsettled: unassigned + cards.filter(c => !c.photo).length,
      ...exclusions,
    },
    transferPending: Boolean(transfer),
  };
  return { summary, cards, slots: slots.length, candidates: candidates.length };
}
export type State = Awaited<ReturnType<typeof batchState>>;
