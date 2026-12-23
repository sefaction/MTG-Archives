import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { acquisitionReviewDecisionSchema } from "./acquisition-review";
import { acquisitionTransaction, saveAcquisitionReview } from "./acquisition-store";
import { MemberInputError } from "./connector-input-error";
import { connectorAccess, ConnectorAuthorizationError } from "./scan-connector-auth";
import { connectorChallenge } from "./scan-connector-http";
import { readConnectorEvidence } from "./scan-connector-evidence";
import { authorizedBatch, batchState, manageScopes } from "./connector-scan-batch-state";
import { batchChange, confirmBatchChange, id, position, previewBatchChange, reason } from "./connector-scan-batch-change";

const readScopes = ["scans:read"];
const confirmScopes = [...readScopes, "scans:confirm"];
const bulkItem = z.discriminatedUnion("action", [
  z.object({ action: z.literal("skip"), position, reason: z.string().trim().min(1).max(500) }).strict(),
  z.object({ action: z.literal("confirm"), position, photoId: z.string().uuid(),
    scanTicket: z.string().max(4096), referenceTicket: z.string().max(4096),
    decision: acquisitionReviewDecisionSchema, reason }).strict(),
]);

async function confirmBulk(db: PrismaClient, token: string, sessionId: string, items: z.infer<typeof bulkItem>[]) {
  const { access, state } = await acquisitionTransaction(db, async tx => {
    const access = await connectorAccess(tx, token, confirmScopes);
    return { access, state: await batchState(tx, await authorizedBatch(tx, access, sessionId)) };
  });
  const outcomes: { position: number; status: "saved" | "skipped" | "rejected"; reason?: string }[] = [];
  for (const item of items) {
    const position = item.position;
    const card = state.cards.find(c => c.position === position);
    if (!card || !card.photo || items.filter(row => row.position === position).length > 1 ||
        (item.action === "confirm" && item.photoId !== card.photo.id)) {
      outcomes.push({ position, status: "rejected", reason: "Duplicate, unavailable or mismatched scan position." });
    } else if (item.action === "skip" || card.saved) {
      outcomes.push({ position, status: "skipped", reason: card.saved ? "Existing decision preserved." : item.reason });
    } else {
      try {
        // Each independent site write rechecks current authority under lock,
        // exact evidence, generation, defaults and revision. Failures stay local.
        const scan = readConnectorEvidence(access.grant, item.scanTicket);
        if (scan.kind !== "scan") throw new MemberInputError("Reopen this scan.");
        const saved = await saveAcquisitionReview(db, access.actor, sessionId, {
          action: "accept", photoId: item.photoId, revision: scan.revision, decision: item.decision,
        }, { connector: { accessToken: token, scanTicket: item.scanTicket,
          referenceTicket: item.referenceTicket, reason: item.reason } });
        outcomes.push({ position, status: "replay" in saved && saved.replay ? "skipped" : "saved" });
      } catch {
        outcomes.push({ position, status: "rejected", reason: "Check access, current images, printing, defaults and revision." });
      }
    }
  }
  const count = (status: string) => outcomes.filter(row => row.status === status).length;
  return { sessionId, counts: { saved: count("saved"), skipped: count("skipped"), rejected: count("rejected") }, outcomes };
}

type ReviewImage = (db: PrismaClient, token: string, sessionId: string, photoId: string,
  confirmedRevision: number) => Promise<{ data: unknown; image: Buffer }>;
const result = (data: unknown): CallToolResult => ({ content: [{ type: "text", text: JSON.stringify(data) }] });
async function guard(work: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ConnectorAuthorizationError)
      return { ...result({ error: error.message }), isError: true, _meta: { "mcp/www_authenticate": [connectorChallenge(error.scopes)] } };
    return { ...result({ error: error instanceof MemberInputError ? error.message :
      "Batch operation unavailable. Check the batch, permissions, evidence, destination and current reviews." }), isError: true };
  }
}
function tool(description: string, scopes: string[], write = false, destructive = false) {
  return { description, annotations: { readOnlyHint: !write, destructiveHint: destructive,
    idempotentHint: true, openWorldHint: false }, _meta: { securitySchemes: [{ type: "oauth2", scopes }] } };
}

export function registerScanBatchTools(server: McpServer, db: PrismaClient, token: string, reviewImage: ReviewImage) {
  server.registerTool("get_batch_review", {
    ...tool("Read effective defaults, destination and counts. Page confirmed scans by afterPosition, or choose one exact position. Set includeImage for a fresh scan ticket before changing a printing.", readScopes),
    inputSchema: { sessionId: id, position: position.optional(), afterPosition: position.optional(), includeImage: z.boolean().default(false) },
  }, input => guard(async () => {
    const { summary, cards } = await acquisitionTransaction(db, async tx =>
      batchState(tx, await authorizedBatch(tx, await connectorAccess(tx, token), input.sessionId)));
    const chosen = cards.filter(c => c.position !== undefined && c.decision &&
      (input.position === undefined ? c.position > (input.afterPosition ?? -1) : c.position === input.position));
    if (input.position !== undefined && !chosen.length)
      throw new MemberInputError("No editable confirmed scan at this position. Edit committed copies in Inventory.");
    const data = { ...summary, confirmed: chosen.slice(0, 25).map(c => ({ position: c.position, revision: c.revision,
      photoId: c.photo?.id, decision: c.decision })), nextAfterPosition: chosen.length > 25 ? chosen[24].position : null };
    if (!input.includeImage) return result(data);
    const card = chosen[0];
    if (input.position === undefined || !card?.photo)
      throw new MemberInputError("Choose a single confirmed position with a retained image.");
    const scan = await reviewImage(db, token, input.sessionId, card.photo.id, card.revision);
    return { content: [...result({ ...data, scan: scan.data }).content,
      { type: "image", data: scan.image.toString("base64"), mimeType: "image/jpeg" }] };
  }));
  server.registerTool("confirm_cards_bulk", {
    ...tool("Save up to ten individually verified scan decisions with both image tickets and the current batch defaults. Explicitly skip ambiguity. Never replaces saved choices or adds inventory.", confirmScopes, true),
    inputSchema: { sessionId: id, items: z.array(bulkItem).min(1).max(10) },
  }, input => guard(async () => result(await confirmBulk(db, token, input.sessionId, input.items))));
  server.registerTool("preview_batch_change", {
    ...tool("Preview commit_batch, update_batch_defaults or update_confirmed_card for a stopped batch. For a printing change compare a fresh scan and get_printing_reference. Show the exact change and wait for explicit confirmation in a subsequent chat message.", manageScopes),
    inputSchema: { change: batchChange },
  }, input => guard(async () => result(await acquisitionTransaction(db, async tx =>
    previewBatchChange(tx, await connectorAccess(tx, token, manageScopes, true), input.change)))));
  server.registerTool("confirm_batch_change", {
    ...tool("Apply only the exact preview after explicit confirmation in a subsequent chat message. Retry the same confirmationToken for its original receipt.", manageScopes, true, true),
    inputSchema: { confirmationToken: z.string().min(1).max(65536), confirmed: z.literal(true) },
  }, input => guard(async () => result(await acquisitionTransaction(db, async tx =>
    confirmBatchChange(tx, await connectorAccess(tx, token, manageScopes, true), input.confirmationToken)))));
}
