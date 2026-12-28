import assert from "node:assert/strict";
import { verifyScanToDeck } from "./verify-scan-to-deck";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import sharp from "sharp";
import { seedBatchStateFixture, cleanBatchStateFixture } from "./verify-acquisition-batch-state";
import { connectorAccess, createConnectorAuthorization, exchangeConnectorToken, revokeConnectorToken } from "../lib/scan-connector-auth";
import { CONNECTOR_CLIENT_ID, connectorResource, credentialDigest, pkceChallenge } from "../lib/scan-connector-policy";
import { connectorEvidenceTicket } from "../lib/scan-connector-evidence";
import { createScanConnectorServer } from "../lib/scan-connector-tools";
import { beginAcquisitionPhoto, createAcquisitionSession, executeAcquisitionCommand, finalizeAcquisitionPhoto,
  getAcquisitionProgress, reserveAcquisitionCaptureSlot, saveAcquisitionReview } from "../lib/acquisition-store";
import { commitAcquisitionCards, previewAcquisitionCommit } from "../lib/acquisition-commit-service";
import { photoDigest, writeAcquisitionPhotoBytes } from "../lib/acquisition-files";

async function connect(db: PrismaClient, userId: string, allUsers = false, manageAllBatches = false) {
  const verifier = randomUUID() + randomUUID(), redirect = "https://chatgpt.com/connector_platform_oauth_redirect";
  const params = new URLSearchParams({ response_type: "code", client_id: CONNECTOR_CLIENT_ID, redirect_uri: redirect,
    code_challenge: pkceChallenge(verifier), code_challenge_method: "S256", resource: connectorResource(), state: randomUUID(),
    scope: "scans:read scans:confirm archive:read archive:write scans:manage" +
      (allUsers ? " scans:all-users" : "") + (manageAllBatches ? " admin:scans:manage" : "") });
  const callback = await createConnectorAuthorization(db, userId, params, {
    confirm: true, archiveWrite: true, manageBatches: true, adminMode: allUsers, allUsers, manageAllBatches,
  });
  const issued = await exchangeConnectorToken(db, new URLSearchParams({ grant_type: "authorization_code",
    client_id: CONNECTOR_CLIENT_ID, resource: connectorResource(), redirect_uri: redirect,
    code: new URL(callback).searchParams.get("code")!, code_verifier: verifier }));
  assert(issued);
  const token = issued.access_token;
  const server = createScanConnectorServer(db, token);
  const client = new Client({ name: "batch-control", version: "1" });
  const [front, back] = InMemoryTransport.createLinkedPair();
  await server.connect(back);
  await client.connect(front);
  async function call(name: string, args: Record<string, unknown>) {
    const reply = await client.callTool({ name, arguments: args });
    const [content] = reply.content as Array<{ text: string }>;
    if (reply.isError) throw new Error(content.text);
    return JSON.parse(content.text);
  }
  return {
    token, call, client,
    preview: (change: Record<string, unknown>) => call("preview_batch_change", { change }),
    confirm: (confirmationToken: string) => call("confirm_batch_change", { confirmationToken, confirmed: true }),
    close: async () => { await client.close(); await server.close(); },
  };
}

export async function verifyConnectorScanBatch(db: PrismaClient) {
  assert.equal(await db.acquisitionSession.count(), 0, "Fresh disposable acquisition database required");
  const fixture = await seedBatchStateFixture(db, "scan-batch-" + randomUUID());
  const [owner, other, admin] = fixture.ids;
  const connections: Awaited<ReturnType<typeof connect>>[] = [];
  const oldRoot = process.env.UPLOADS_DATA_PATH;
  const root = await mkdtemp(join(tmpdir(), "connector-scans-"));
  process.env.UPLOADS_DATA_PATH = root;
  const correctedId = randomUUID(), boxId = randomUUID();
  const imageUri = "https://cards.scryfall.io/normal/front/a/b/batch-control.jpg";
  try {
    const bytes = await sharp({ create: { width: 300, height: 420, channels: 3, background: "#779966" } }).png().toBuffer();
    const metadata = { bytes: bytes.length, digest: photoDigest(bytes), width: 300, height: 420, mediaType: "image/png" as const };
    await db.card.update({ where: { id: fixture.cardId }, data: { imageUri, finishes: ["foil", "nonfoil"] } });
    await db.card.create({ data: { id: correctedId, scryfallId: randomUUID(), name: "Corrected printing", setCode: "tst",
      typeLine: "Creature", collectorNumber: "2", rarity: "common", lang: "fr", finishes: ["foil"], imageUri } });
    await db.inventoryLocation.create({ data: { id: boxId, ownerPlayerId: owner, name: "New box", normalizedName: boxId, type: "Box",
      storageLayout: { capacity: 12, sections: [{ name: "B", capacity: 8 }, { name: "Full", capacity: 1 }] } } });
    const decision = { cardId: fixture.cardId, finish: "NONFOIL", condition: "NM", language: "en" };
    const actor = (userId: string) => ({ userId, adminMode: false });
    async function capture(userId: string, count: number) {
      const user = actor(userId);
      const created = await createAcquisitionSession(db, user, { ownerPlayerId: userId, requestKey: randomUUID(),
        locationId: userId, section: "A", policy: { kind: "MANUAL", quantity: count },
        run: { providerId: "phone-photo-v1", runId: randomUUID(), enforcement: "NONE", controls: ["STOP"] } });
      const sessionId = created.session.id;
      const runId = (await db.acquisitionRun.findUniqueOrThrow({ where: { sessionId } })).id;
      fixture.captures.push({ sessionId, runId, batchNumber: created.batchNumber });
      await executeAcquisitionCommand(db, user, sessionId, { command: "START", requestKey: randomUUID(), revision: 0 });
      for (let n = 0; n < count; n++) {
        const { slot } = await reserveAcquisitionCaptureSlot(db, user, sessionId, randomUUID());
        const photo = await beginAcquisitionPhoto(db, user, sessionId, { slotId: slot.id, uploadKey: randomUUID(), generation: 0, metadata });
        await writeAcquisitionPhotoBytes(photo.id, bytes, "raw", photo.digest);
        await finalizeAcquisitionPhoto(db, user, sessionId, photo.id);
      }
      const progress = await getAcquisitionProgress(db, user, sessionId);
      await executeAcquisitionCommand(db, user, sessionId, { command: "COMPLETE", requestKey: randomUUID(), revision: progress.revision });
      const slots = progress.slots.map(row => ({ position: row.position, photoId: row.photos[0].id, revision: row.reviewRevision }));
      const accept = (n: number, value: typeof decision = decision) => saveAcquisitionReview(db, user, sessionId,
        { action: "accept", photoId: slots[n].photoId, revision: slots[n].revision, decision: value });
      return { user, sessionId, runId, slots, accept };
    }
    const member = await connect(db, owner); connections.push(member);
    const stranger = await connect(db, other); connections.push(stranger);
    const listing = await connect(db, admin, true); connections.push(listing);
    const operator = await connect(db, admin, true, true); connections.push(operator);
    const { grant } = await connectorAccess(db, member.token);
    const { sessionId, slots, runId, accept } = await capture(owner, 5);
    const commit = { kind: "commit_batch", sessionId };
    await accept(3);
    await saveAcquisitionReview(db, actor(owner), sessionId, { action: "ignore", photoId: slots[4].photoId,
      revision: slots[4].revision, requestKey: randomUUID() });
    await assert.rejects(member.preview(commit), /Finish every retained scan/);
    await assert.rejects(stranger.call("get_batch_review", { sessionId }));
    await assert.rejects(listing.preview(commit), /Link an authorized/);
    const stockBefore = await db.inventoryItem.count();
    const reference = (cardId: string) => connectorEvidenceTicket(grant, { kind: "reference", cardId,
      imageUriHash: credentialDigest(imageUri), imageDigest: credentialDigest(bytes) });
    const reason = "Controlled comparison of the scan and exact printing.";
    const item = (n: number) => {
      const { position, photoId, revision } = slots[n];
      return { action: "confirm", position, photoId, reason, decision,
        scanTicket: connectorEvidenceTicket(grant, { kind: "scan", sessionId, photoId, revision, generation: 1, digest: metadata.digest }),
        referenceTicket: reference(fixture.cardId) };
    };
    const bulk = { sessionId, items: [item(0), { ...item(1), scanTicket: item(0).scanTicket },
      { action: "skip", position: slots[2].position, reason: "Ambiguous scan" }, item(3)] };
    await assert.rejects(stranger.call("confirm_cards_bulk", bulk));
    await assert.rejects(member.call("confirm_cards_bulk", { sessionId, items: Array(11).fill(item(0)) }));
    const mixed = await member.call("confirm_cards_bulk", bulk);
    assert.deepEqual(mixed.counts, { saved: 1, skipped: 2, rejected: 1 });
    assert.deepEqual(mixed.outcomes.map((row: { position: number }) => row.position), slots.slice(0, 4).map(row => row.position));
    assert.equal((await member.call("confirm_cards_bulk", bulk)).counts.saved, 0);
    const defaults = { kind: "update_batch_defaults", sessionId, defaultsRevision: 0,
      defaults: { finish: "FOIL", condition: "LP", language: "en" }, destination: { locationId: boxId, section: "B" } };
    await assert.rejects(stranger.preview(defaults));
    await assert.rejects(member.preview({ ...defaults, defaults: { language: "invalid" } }));
    for (const destination of [{ locationId: other, section: "A" }, { locationId: boxId, section: "Full" }, { locationId: boxId, section: "X" }])
      await assert.rejects(member.preview({ ...defaults, destination }));
    const preview = await member.preview(defaults);
    assert.equal(preview.summary.affected.confirmedPreserved, 2);
    assert.equal(preview.summary.affected.unreviewedDefaults, 2);
    await assert.rejects(member.call("confirm_batch_change", { confirmationToken: preview.confirmationToken }));
    await assert.rejects(operator.confirm(preview.confirmationToken));
    await member.confirm(preview.confirmationToken);
    assert.equal((await member.confirm(preview.confirmationToken)).replay, true);
    await assert.rejects(member.preview(defaults));
    const review = await member.call("get_batch_review", { sessionId, position: slots[3].position, includeImage: true });
    assert.deepEqual(review.defaults, defaults.defaults);
    assert.deepEqual(review.confirmed[0].decision, decision);
    assert.equal(review.destination.locationId, boxId);
    assert.equal((await member.call("confirm_cards_bulk", { sessionId, items: [item(1)] })).counts.rejected, 1);
    const next = { ...decision, ...defaults.defaults };
    assert.equal((await member.call("confirm_cards_bulk", { sessionId, items: [{ ...item(1), decision: next }] })).counts.saved, 1);
    await accept(2, next);
    const correction = { kind: "update_confirmed_card", sessionId, position: slots[3].position, revision: review.confirmed[0].revision,
      decision: { ...next, cardId: correctedId, language: "fr", openerPlayerId: other }, reason };
    await assert.rejects(member.preview(correction), /fresh scan/);
    const proven = { ...correction, scanTicket: review.scan.scanTicket, referenceTicket: reference(correctedId) };
    await assert.rejects(member.preview({ ...proven, referenceTicket: reference(fixture.cardId) }));
    await assert.rejects(member.preview({ ...proven, decision: { ...correction.decision, finish: "NONFOIL" } }));
    await assert.rejects(stranger.preview(proven));
    const old = await member.preview(commit);
    const change = await member.preview(proven);
    assert.equal(change.summary.before.cardId, fixture.cardId);
    assert.equal(change.summary.after.cardId, correctedId);
    await member.confirm(change.confirmationToken);
    await assert.rejects(member.preview(proven));
    await assert.rejects(member.confirm(old.confirmationToken));
    const history = await db.acquisitionCommand.findMany({ where: { runId } });
    assert(history.map(row => JSON.parse(row.payload)).some(row => row.before?.cardId === fixture.cardId &&
      row.after?.cardId === correctedId && row.actorId === owner && row.source === "CHATGPT_CONNECTOR"));
    assert.equal((await member.call("confirm_cards_bulk", bulk)).counts.saved, 0);
    assert.equal(await db.inventoryItem.count(), stockBefore);
    console.log("Connector batches PASS: mixed bulk evidence and retries, reviewed defaults, owned destination capacity and deliberate corrections");

    const revoked = await connect(db, owner); connections.push(revoked);
    const refused = await revoked.preview(commit);
    await revokeConnectorToken(db, revoked.token);
    await assert.rejects(revoked.confirm(refused.confirmationToken));
    const stale = await member.preview(commit);
    await db.inventoryLocation.update({ where: { id: boxId }, data: { capacityRevision: { increment: 1 } } });
    await assert.rejects(member.confirm(stale.confirmationToken));
    assert.equal(await db.inventoryItem.count(), stockBefore);
    assert.equal(await db.acquisitionCommit.count({ where: { runId } }), 0);
    const live = await member.preview(commit);
    assert.equal(live.summary.quantity, 4);
    assert.equal(live.summary.counts.ignored, 1);
    await assert.rejects(member.call("confirm_member_change", { confirmationToken: live.confirmationToken }));
    assert.equal(live.summary.groups.length, 3);
    assert.equal(live.summary.owner.id, owner);
    assert.equal(live.summary.destination.section, "B");
    await assert.rejects(member.confirm("X" + live.confirmationToken.slice(1)));
    const result = await member.confirm(live.confirmationToken);
    const again = await member.confirm(live.confirmationToken);
    assert.equal(again.replay, true);
    assert.deepEqual(again.result, result.result);
    assert.equal(result.result.remainingOpenBatches, 1);
    const receipt = result.result.receipt;
    assert.equal(await db.acquisitionCommitMember.count({ where: { commitId: receipt.id } }), 4);
    const lots = await db.inventoryItem.findMany({ where: { id: { in: receipt.inventoryItemIds } } });
    assert.equal(lots.length, 3);
    assert(lots.every(lot => lot.currentOwnerId === owner && lot.locationId === boxId && lot.locationSection === "B" && lot.sourceType === "ACQUISITION"));
    const corrected = lots.find(lot => lot.cardId === correctedId);
    assert(corrected && corrected.quantity === 1 && corrected.foilStatus === "FOIL" && corrected.language === "fr" &&
      corrected.condition === "LP" && corrected.originalOpenerId === other);
    await assert.rejects(member.preview(proven), /Inventory/);
    const foreign = await capture(other, 1);
    const site = await capture(other, 1);
    await foreign.accept(0); await site.accept(0);
    const foreignCommit = { ...commit, sessionId: foreign.sessionId };
    await assert.rejects(member.preview(foreignCommit));
    await assert.rejects(listing.preview(foreignCommit));
    const adminPreview = await operator.preview(foreignCommit);
    await db.user.update({ where: { id: admin }, data: { role: "PLAYER" } });
    await assert.rejects(operator.confirm(adminPreview.confirmationToken));
    await db.user.update({ where: { id: admin }, data: { role: "ADMIN" } });
    const foreignResult = await operator.confirm(adminPreview.confirmationToken);
    const approved = foreignResult.result.receipt;
    assert.equal((await db.acquisitionCommit.findUniqueOrThrow({ where: { id: approved.id } })).actorUserId, admin);
    const selection = { locationId: other, section: "A", photoIds: [site.slots[0].photoId] };
    const sitePreview = await previewAcquisitionCommit(db, site.user, site.sessionId, selection);
    const siteReceipt = await commitAcquisitionCards(db, site.user, site.sessionId,
      { ...selection, previewToken: sitePreview.token, requestKey: randomUUID(), overfillReason: null });
    const stock = (ids: string[]) => db.inventoryItem.findMany({ where: { id: { in: ids } }, select: {
      currentOwnerId: true, originalOpenerId: true, cardId: true, quantity: true, condition: true, foilStatus: true,
      sourceType: true, locationId: true, locationSection: true, language: true,
    } });
    assert.deepEqual(await stock(approved.inventoryItemIds), await stock(siteReceipt.inventoryItemIds));
    const progress = await getAcquisitionProgress(db, foreign.user, foreign.sessionId);
    assert(progress.slots[0].committed);
    assert.equal(progress.session.phase, (await getAcquisitionProgress(db, site.user, site.sessionId)).session.phase);
    const batch = fixture.captures.find(row => row.sessionId === sessionId);
    assert(batch);
    await verifyScanToDeck(db, member.call, stranger.call, {
      owner, other, themeId: fixture.cardId, printingId: correctedId, lotId: corrected.id,
      boxId, scanBatchNumber: batch.batchNumber,
    });
    console.log("Connector batches PASS: scoped admin and member commitments match site stock, receipts and state. Stale, replay and revocation controls pass.");
  } finally {
    for (const connection of connections) await connection.close();
    if (oldRoot === undefined) delete process.env.UPLOADS_DATA_PATH;
    else process.env.UPLOADS_DATA_PATH = oldRoot;
    await rm(root, { recursive: true, force: true });
    const owners = { ownerPlayerId: { in: fixture.ids } };
    await db.correctionRetentionPin.deleteMany({ where: owners });
    await db.correctionReviewEvent.deleteMany({ where: owners });
    await db.correctionExample.deleteMany({ where: owners });
    await db.correctionEvidence.deleteMany({ where: owners });
    await db.correctionCaptureOutbox.deleteMany({ where: { blob: owners } });
    await db.correctionBlob.deleteMany({ where: owners });
    await db.correctionDeletionTombstone.deleteMany({ where: owners });
    await db.correctionLibraryAccess.deleteMany({ where: owners });
    await db.correctionLibraryAccount.deleteMany({ where: owners });
    await db.inventoryAuditLog.deleteMany({ where: { changedByUserId: { in: fixture.ids } } });
    await db.acquisitionCommitMember.deleteMany({ where: { runId: { in: fixture.captures.map(row => row.runId) } } });
    await db.inventoryItem.deleteMany({ where: { currentOwnerId: { in: fixture.ids }, id: { not: fixture.inventoryId } } });
    await cleanBatchStateFixture(db, fixture);
    await db.card.deleteMany({ where: { id: correctedId } });
  }
}
