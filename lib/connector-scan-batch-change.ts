import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { acquisitionDefaultsSchema, acquisitionReviewDecisionSchema, preserveAcquisitionReviewOpener } from "./acquisition-review";
import { commitAcquisitionCardsInTransaction, previewAcquisitionCommitInTransaction } from "./acquisition-commit-service";
import { acquisitionLayoutRevision, saveAcquisitionReview, saveApprovedAcquisitionCorrection } from "./acquisition-store";
import { placementSnapshot } from "./acquisition-domain";
import { readScannerCapacitySnapshot, scannerReservedSpace } from "./scanner-capacity";
import { storageSectionKey } from "./storage-layout";
import { lockInventoryDestinations } from "./inventory-capacity";
import { assertConnectorReference, assertConnectorScan } from "./scan-connector-evidence";
import { credentialDigest } from "./scan-connector-policy";
import { MemberInputError } from "./connector-input-error";
import { authorizedBatch, batchState, remainingOpenBatches, type Access, type Batch, type State } from "./connector-scan-batch-state";

type Tx = Prisma.TransactionClient;
export const id = z.string().min(1).max(200);
export const position = z.number().int().min(0).max(2147483647);
export const reason = z.string().trim().min(10).max(2000);
const ticket = z.string().min(1).max(4096);
export const batchChange = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("commit_batch"), sessionId: id }).strict(),
  z.object({
    kind: z.literal("update_batch_defaults"), sessionId: id, defaultsRevision: position,
    defaults: acquisitionDefaultsSchema.omit({ openerPlayerId: true }).partial().optional(),
    destination: z.object({ locationId: id, section: z.string().trim().max(100) }).strict().optional(),
  }).strict(),
  z.object({
    kind: z.literal("update_confirmed_card"), sessionId: id, position, revision: position,
    decision: acquisitionReviewDecisionSchema, reason,
    scanTicket: ticket.optional(), referenceTicket: ticket.optional(),
  }).strict(),
]);
type Change = z.infer<typeof batchChange>;
type Context = { tx: Tx; access: Access; batch: Batch; state: State };
const digest = (data: unknown) => credentialDigest(JSON.stringify(data));
const stale = () => new MemberInputError("The batch or destination changed. Review the current details and request a fresh preview.");

async function commitPlan({ tx, access, batch, state }: Context) {
  const { summary, cards } = state;
  if (summary.counts.pending || summary.counts.unsettled || !cards.length)
    throw new MemberInputError("Finish every retained scan and review before committing this batch.");
  if (!batch.locationId) throw new MemberInputError("Choose a destination with update_batch_defaults first.");
  const selection = { locationId: batch.locationId, section: batch.section, photoIds: cards.map(c => c.photo!.id) };
  // Use the site's full selection validator, never the subset shortcut that
  // silently omits unreviewed, provisional or unallocated cards.
  const preview = await previewAcquisitionCommitInTransaction(tx, access.actor, batch.id, selection);
  if (preview.overfill) throw new MemberInputError("The destination has insufficient space. Choose another destination.");
  const groups = new Map<string, { printing: Omit<typeof preview.cards[number], "photoId" | "position">; quantity: number }>();
  for (const { photoId: _, position: __, ...printing } of preview.cards) {
    const key = JSON.stringify(printing);
    const group = groups.get(key);
    if (group) group.quantity++;
    else groups.set(key, { printing, quantity: 1 });
  }
  return {
    summary: { ...summary, action: "commit_batch", destination: preview.destination, quantity: preview.count, groups: [...groups.values()] },
    source: preview.token,
    apply: async (nonce: string) => {
      const receipt = await commitAcquisitionCardsInTransaction(tx, access.actor, batch.id, {
        ...selection, requestKey: nonce, previewToken: preview.token, overfillReason: null,
      });
      return { action: "commit_batch", sessionId: batch.id, owner: summary.owner, receipt,
        remainingOpenBatches: await remainingOpenBatches(tx, batch.ownerPlayerId) };
    },
  };
}

async function defaultsPlan({ tx, access, batch, state }: Context, change: Extract<Change, {kind:"update_batch_defaults"}>) {
  const { summary, cards } = state;
  if (change.defaultsRevision !== batch.defaultsRevision) throw stale();
  const defaults = acquisitionDefaultsSchema.parse({ ...summary.defaults, ...change.defaults });
  const { locationId, section } = change.destination ?? summary.destination;
  if (!locationId) throw new MemberInputError("Choose an active destination belonging to the batch owner.");
  // Moving the hold releases room in the original location. Coordinate both
  // ends with stock writers in the same deterministic order.
  if (batch.locationId && batch.locationId !== locationId)
    await lockInventoryDestinations(tx, [batch.locationId, locationId]);
  const { destination, pendingSections: _, ...capacity } = await readScannerCapacitySnapshot(tx, {
    locationId, ownerPlayerId: batch.ownerPlayerId, section, excludeSessionId: batch.id,
  });
  const selected = destination.sections.find(row => storageSectionKey(row.name) === storageSectionKey(section));
  if (section && !selected) throw new MemberInputError("Choose one of the destination's available sections.");
  const reservation = scannerReservedSpace({ reserved: batch.scannerReserved, candidateCount: state.candidates,
    slotCount: state.slots, releasedSlots: batch.scannerReleasedSlots, committedCount: summary.counts.committed,
    ignoredCount: summary.counts.ignored });
  if (capacity.remaining !== null && capacity.remaining < reservation)
    throw new MemberInputError("This destination has insufficient space after pending batches.");
  const location = await tx.inventoryLocation.findUniqueOrThrow({ where: { id: locationId } });
  const placement = placementSnapshot({
    ownerPlayerId: batch.ownerPlayerId, locationId, section: selected?.name ?? "",
    layoutRevision: acquisitionLayoutRevision(location), storageLayout: location.storageLayout, type: location.type,
    rows: destination.sections.map(row => ({ locationId, section: row.name, quantity: row.quantity })),
    otherSessionPending: capacity.pendingSection,
  });
  placement.remaining = capacity.remaining;
  const moving = locationId !== batch.locationId || placement.section !== batch.section;
  const changing = digest(defaults) !== digest(summary.defaults);
  if (!moving && !changing) throw new MemberInputError("Choose a different default or destination.");
  return {
    summary: {
      ...summary, action: change.kind, after: { defaults, destination: capacity },
      affected: { unreviewedDefaults: changing ? summary.counts.unreviewed : 0, destination: moving ? cards.length : 0,
        confirmedPreserved: summary.counts.confirmed, incompleteChoicesPreserved: summary.counts.incompleteChoices },
      corrections: "Use get_batch_review and update_confirmed_card to correct individual saved decisions.",
    },
    source: digest([placement, cards]),
    apply: async () => {
      // The normal review command preserves omitted choices and records the actor.
      const result = await saveAcquisitionReview(tx, access.actor, batch.id, {
        action: "defaults", revision: change.defaultsRevision, defaults,
      });
      if (moving) {
        await tx.acquisitionSession.update({ where: { id: batch.id },
          data: { locationId, section: placement.section, placement, revision: { increment: 1 } } });
        await tx.acquisitionCommand.create({ data: { runId: batch.runId,
          requestKey: "review-destination:" + (batch.defaultsRevision + 1),
          payload: JSON.stringify({ version: 1, action: "REVIEW_DESTINATION", actorId: access.user.id,
            before: summary.destination, after: { locationId, section: placement.section } }) } });
      }
      return { action: change.kind, sessionId: batch.id, ...result, destination: { locationId, section: placement.section } };
    },
  };
}

async function correctionPlan({ tx, access, batch, state }: Context, change: Extract<Change, {kind:"update_confirmed_card"}>) {
  if (batch.scanProfile !== "STANDARD") throw new MemberInputError("Use paired review to change both sides in MTG Archives.");
  const chosen = state.cards.find(card => card.position === change.position);
  if (!chosen?.decision || !chosen.photo || chosen.revision !== change.revision) throw stale();
  const { decision: before, photo } = chosen;
  const after = preserveAcquisitionReviewOpener(change.decision, before);
  if (digest(before) === digest(after)) throw new MemberInputError("This decision is already saved.");
  const printings = await tx.card.findMany({ where: { id: { in: [before.cardId, after.cardId] } },
    select: { id: true, name: true, setCode: true, collectorNumber: true, lang: true, finishes: true, digital: true, imageUri: true } });
  const card = printings.find(row => row.id === after.cardId);
  if (!card || card.digital || (card.lang && card.lang.toLowerCase() !== after.language.toLowerCase()) ||
      (Array.isArray(card.finishes) && card.finishes.length && !card.finishes.includes(after.finish.toLowerCase())))
    throw new MemberInputError("Choose an available paper printing with its supported language and finish.");
  if (before.cardId !== after.cardId) {
    if (!change.scanTicket || !change.referenceTicket)
      throw new MemberInputError("Compare a fresh scan and exact printing reference before changing a printing.");
    assertConnectorScan(access.grant, change.scanTicket, { kind: "scan", sessionId: batch.id,
      photoId: photo.id, digest: photo.digest, generation: photo.generation, revision: chosen.revision });
    assertConnectorReference(access.grant, change.referenceTicket, card);
  }
  const openers = await tx.player.findMany({ where: { id: { in: [before.openerPlayerId, after.openerPlayerId].filter((id): id is string => !!id) } },
    select: { id: true, displayName: true } });
  if (after.openerPlayerId && !openers.some(row => row.id === after.openerPlayerId))
    throw new MemberInputError("Choose an existing original opener, or Unknown.");
  const describe = (decision: typeof before) => {
    const printing = printings.find(row => row.id === decision.cardId);
    return { ...decision, name: printing?.name, setCode: printing?.setCode, collectorNumber: printing?.collectorNumber,
      opener: openers.find(row => row.id === decision.openerPlayerId)?.displayName ?? null };
  };
  return {
    summary: { ...state.summary, action: change.kind, position: change.position, cardRevision: change.revision,
      before: describe(before), after: describe(after), reason: change.reason },
    source: digest(photo),
    apply: async () => {
      await saveApprovedAcquisitionCorrection(tx, access.actor, batch.id,
        { action: "accept", photoId: photo.id, revision: chosen.revision, decision: after },
        { grantId: access.grant.id, reason: change.reason });
      return { action: change.kind, sessionId: batch.id, position: change.position, decision: after, revision: chosen.revision + 1 };
    },
  };
}

async function plan(tx: Tx, access: Access, batch: Batch, change: Change) {
  const state = await batchState(tx, batch);
  if (state.summary.counts.committed && change.kind !== "commit_batch")
    throw new MemberInputError("This batch has committed copies. Edit them in Inventory.");
  if (!["STOPPING", "COMPLETE"].includes(batch.phase) || state.summary.transferPending)
    throw new MemberInputError("Stop capture and finish all scanner transfers first.");
  const context = { tx, access, batch, state };
  switch (change.kind) {
    case "commit_batch": return commitPlan(context);
    case "update_batch_defaults": return defaultsPlan(context, change);
    case "update_confirmed_card": return correctionPlan(context, change);
  }
}

// Separate signature domain from member changes and evidence. Only the compact
// request and a digest of the live plan travel back with the confirmation.
const confirmation = z.object({ grantId: id, nonce: z.string().uuid(), expiresAt: z.number().int(),
  change: batchChange, digest: z.string().length(64) }).strict();
function sign(access: Access, body: string) {
  return createHmac("sha256", access.grant.securityKey).update("scan-batch-change-v1.").update(body).digest();
}
export async function previewBatchChange(tx: Tx, access: Access, change: Change) {
  const batch = await authorizedBatch(tx, access, change.sessionId, true);
  const { summary, source } = await plan(tx, access, batch, change);
  const expiresAt = Date.now() + 10 * 60_000;
  const body = Buffer.from(JSON.stringify({ grantId: access.grant.id, nonce: randomUUID(), expiresAt, change,
    digest: digest([summary, source]) })).toString("base64url");
  return { summary, expiresAt: new Date(expiresAt).toISOString(),
    confirmationToken: body + "." + sign(access, body).toString("base64url") };
}
export async function confirmBatchChange(tx: Tx, access: Access, token: string) {
  const match = /^([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]{43})$/.exec(token);
  const invalid = () => new MemberInputError("Invalid or expired confirmation. Request a new preview.");
  if (!match || !timingSafeEqual(sign(access, match[1]), Buffer.from(match[2], "base64url"))) throw invalid();
  const payload = confirmation.parse(JSON.parse(Buffer.from(match[1], "base64url").toString("utf8")));
  if (payload.grantId !== access.grant.id || payload.expiresAt <= Date.now()) throw invalid();
  const batch = await authorizedBatch(tx, access, payload.change.sessionId, true);
  const auditId = "mcp-batch-" + payload.nonce;
  const receipt = await tx.inventoryAuditLog.findUnique({ where: { id: auditId }, select: { afterJson: true } });
  if (receipt) return { result: receipt.afterJson, replay: true };
  const reviewed = await plan(tx, access, batch, payload.change);
  if (digest([reviewed.summary, reviewed.source]) !== payload.digest) throw stale();
  const result = await reviewed.apply(payload.nonce);
  await tx.inventoryAuditLog.create({ data: {
    id: auditId, changedByUserId: access.user.id, changeType: "connector_confirmed_change",
    beforeJson: { confirmation: payload.digest }, afterJson: result,
  } });
  return { result, replay: false };
}
