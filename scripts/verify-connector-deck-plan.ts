import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import { confirmChange, memberChange, previewChange } from "../lib/archive-connector-confirmation";
import { deckPlanRead, readDeckPlan } from "../lib/connector-deck-plan";
import { deckExportCardSelect, formatDecklistText } from "../lib/deck-export";

const db = new PrismaClient();
const rollback = new Error("Roll back the fixture");
const result = z.object({ deckId: z.string(), savedVersionId: z.string().nullable() });

async function verify(tx: Prisma.TransactionClient) {
  const uid = randomUUID();
  const actor = { id: uid, playerId: uid, displayName: "Owner" };
  const grant = { id: randomUUID(), securityKey: randomUUID(), scopes: ["archive:read", "archive:write"], leagueScoring: false };
  const other = randomUUID();
  for (const id of [uid, other]) {
    await tx.player.create({ data: { id, name: id, displayName: id } });
    await tx.user.create({ data: { id, playerId: id, username: id, passwordHash: randomUUID(), displayName: id } });
  }
  const [a, b, c, d] = await Promise.all(["A", "B", "C", "D"].map((letter, index) => tx.card.create({ data: {
    name: uid + letter, typeLine: "Creature", setCode: "tst", collectorNumber: String(index),
    oracleId: randomUUID(), scryfallId: randomUUID(), rarity: "rare",
  } })));
  const read = (operation: unknown, owner = uid) => readDeckPlan(tx, owner, deckPlanRead.parse({ operation }));
  async function inspect(deckId: string) {
    const state = await read({ type: "inspect", deckId });
    assert.equal(state.type, "inspect");
    return state;
  }
  const preview = (operation: unknown) => previewChange(tx, actor, grant,
    memberChange.parse({ kind: "edit_deck_plan", operation }));
  const confirm = (token: string) => confirmChange(tx, actor, grant, token);
  const save = async (operation: unknown) => {
    const proposal = await preview(operation);
    const first = await confirm(proposal.confirmationToken);
    assert(!first.replay);
    const second = await confirm(proposal.confirmationToken);
    assert(second.replay);
    assert.deepEqual(second.result, first.result);
    return result.parse(first.result);
  };
  const stock = () => tx.inventoryItem.findMany({ where: { currentOwnerId: uid }, orderBy: { id: "asc" } });
  const text = `Commander\n1 ${a.name} (TST) 0 *E*\nDeck\n1 ${b.name}\n2 ${b.name}\nSideboard\n1 ${c.name} *F*`;
  const start = { type: "import", text, target: { type: "new", name: "Original", format: "COMMANDER" } };
  const dry = await read({ type: "import", text: text + "\n1 Unknown " + uid });
  assert("rejected" in dry);
  assert.deepEqual(dry.rejected.map(line => line.lineNumber), [8]);
  await assert.rejects(preview({ ...start, text: text + "\n1 Unknown " + uid }), /Resolve lines 8/);
  await preview(start); // discarded
  assert.equal(await tx.deck.count({ where: { ownerUserId: uid } }), 0);
  const { deckId } = await save(start);
  const original = await inspect(deckId);
  assert.equal(original.visibility, "PRIVATE");
  assert.equal(original.rows.length, 3);
  assert.equal(original.rows.find(row => row.cardId === b.id)?.quantity, 3);
  assert.deepEqual(await stock(), []);
  const exported = formatDecklistText(await tx.deckCard.findMany({ where: { deckId }, select: deckExportCardSelect }));
  assert(exported.includes(`1 ${a.name} (TST) 0 *E*`));
  assert(exported.includes(`1 ${c.name} (TST) 2 *F*`));

  const row = original.rows.find(entry => entry.cardId === b.id)!;
  await tx.deckCard.update({ where: { id: row.id }, data: { notes: "Preserve this" } });
  await tx.deck.update({ where: { id: deckId }, data: { visibility: "PUBLIC" } });
  const location = await tx.inventoryLocation.create({ data: {
    ownerPlayerId: uid, kind: "DECK", deckId, name: "Original", normalizedName: "original",
  } });
  await tx.inventoryItem.create({ data: { currentOwnerId: uid, cardId: b.id, condition: "NM", quantity: 2, locationId: location.id } });
  const physical = await stock();
  const source = await inspect(deckId);
  const originalRef = { deckId, sourceRevision: source.sourceRevision };
  const versionId = (await save({ type: "save", ...originalRef, name: "A" })).savedVersionId!;
  await assert.rejects(read({ type: "inspect", deckId }, other), /ordinary deck you own/);
  await assert.rejects(read({ type: "compare", before: { deckId, versionId }, after: { deckId } }, other), /private history/);
  await assert.rejects(preview({ type: "edit", ...originalRef,
    edits: [{ type: "set", rowId: row.id, quantity: 1 }] }), /uncommit_deck_card/);
  await assert.rejects(preview({ type: "import", target: { type: "replace", ...originalRef },
    text: `1 ${a.name}` }), /committed copies/);
  const replacement = await preview({ type: "import", target: { type: "replace", ...originalRef }, text: text + `\n1 ${d.name}` });
  assert.equal((await inspect(deckId)).rows.length, 3); // cancellation never applies a diff
  await confirm(replacement.confirmationToken);
  assert.equal((await inspect(deckId)).rows.find(entry => entry.id === row.id)?.notes, "Preserve this");

  const clone = await save({ type: "clone", deckId, sourceRevision: (await inspect(deckId)).sourceRevision, versionId, name: "B" });
  const copy = await inspect(clone.deckId);
  assert.equal(copy.visibility, "PRIVATE");
  assert(copy.rows.every(entry => !entry.committed && !entry.locked && !entry.proxies));
  const cloneDeck = await tx.deck.findUniqueOrThrow({ where: { id: clone.deckId },
    select: { deckLocation: true, commanderLeagueDeck: true, tradeBundles: true } });
  assert.deepEqual(cloneDeck, { deckLocation: null, commanderLeagueDeck: null, tradeBundles: [] });
  const cloneB = copy.rows.find(entry => entry.cardId === b.id)!;
  const cloneC = copy.rows.find(entry => entry.cardId === c.id)!;
  const edit = { type: "edit", deckId: clone.deckId, sourceRevision: copy.sourceRevision, edits: [
    { type: "remove", rowId: cloneC.id }, { type: "set", rowId: cloneB.id, quantity: 1, section: "SIDEBOARD" },
    { type: "add", cardId: d.id, section: "MAINBOARD", quantity: 2 },
  ] };
  const stale = await preview(edit);
  await save(edit);
  await assert.rejects(confirm(stale.confirmationToken), /changed/);
  const comparison = await read({ type: "compare", before: { deckId, versionId }, after: { deckId: clone.deckId } });
  assert("diff" in comparison);
  assert.deepEqual(comparison.diff.added.map(entry => entry.cardId), [d.id]);
  assert.deepEqual(comparison.diff.removed.map(entry => entry.cardId), [c.id]);
  assert.equal(comparison.diff.moved[0].after.quantity, 1);
  const restore = async () => ({ type: "restore", deckId: clone.deckId,
    sourceRevision: (await inspect(clone.deckId)).sourceRevision, versionId });
  const staleRestore = await preview(await restore());
  await tx.deckProxyCount.create({ data: { ownerUserId: uid, deckCardId: cloneB.id, quantity: 1 } });
  await assert.rejects(confirm(staleRestore.confirmationToken), /changed/);
  await assert.rejects(preview(await restore()), /proxy/);
  await tx.deckProxyCount.deleteMany({ where: { ownerUserId: uid } });
  await tx.deckOwnerSettings.create({ data: { ownerUserId: uid, deckId: clone.deckId, preferences: { lockedRowIds: [cloneB.id] } } });
  await assert.rejects(preview(await restore()), /locked/);
  await tx.deckOwnerSettings.updateMany({ where: { ownerUserId: uid }, data: { preferences: { ownedOnly: true } } });
  await assert.rejects(preview(await restore()), /owned-only/);
  await tx.deckOwnerSettings.updateMany({ where: { ownerUserId: uid }, data: { preferences: { excludedCardIds: [c.id] } } });
  await assert.rejects(preview(await restore()), /excluded/);
  await tx.deckOwnerSettings.updateMany({ where: { ownerUserId: uid }, data: { preferences: { budgetUsd: 4 } } });
  const limited = await preview(await restore());
  assert.equal(limited.summary.action, "edit_deck_plan");
  assert(limited.summary.warnings.some(warning => warning.includes("USD")));
  await tx.deckOwnerSettings.deleteMany({ where: { ownerUserId: uid } });
  const backup = await save(await restore());
  assert(backup.savedVersionId && backup.savedVersionId !== versionId);
  const restored = await inspect(clone.deckId);
  assert(restored.versions.some(v => v.id === backup.savedVersionId));
  assert.deepEqual(restored.rows.find(entry => entry.id === cloneB.id), cloneB);
  assert(restored.rows.some(entry => entry.cardId === a.id && entry.isCommander && entry.requestedFinish === "ETCHED"));
  assert(restored.rows.some(entry => entry.cardId === c.id && entry.section === "SIDEBOARD" && entry.requestedFinish === "FOIL"));
  const undo = await read({ type: "compare", before: { deckId: clone.deckId, versionId: backup.savedVersionId }, after: { deckId: clone.deckId } });
  assert("diff" in undo);
  assert.equal(undo.diff.removed[0].cardId, d.id);
  const reservation = await tx.trade.create({ data: { proposerPlayerId: uid, receiverPlayerId: other,
    deckBundles: { create: { deckId, side: "PROPOSER", snapshotJson: {}, snapshotDigest: "a".repeat(64) } } } });
  await assert.rejects(preview({ type: "restore", deckId, sourceRevision: (await inspect(deckId)).sourceRevision, versionId }), /reserved/);
  assert.equal(await tx.tradeDeckBundle.count({ where: { tradeId: reservation.id } }), 1);
  assert.deepEqual(await stock(), physical);
  assert.equal(await tx.deck.count({ where: { ownerUserId: uid } }), 2);
  assert.equal(await tx.deckPlanVersion.count({ where: { ownerUserId: uid } }), 2);
}

async function main() {
  const url = new URL(process.env.DATABASE_URL!);
  assert(["127.0.0.1", "localhost"].includes(url.hostname) && /^\/connector_deck_plan_[a-z0-9_]+$/.test(url.pathname),
    "Use a migrated, disposable local connector_deck_plan_* database.");
  await db.$transaction(async tx => { await verify(tx); throw rollback; }, {
    timeout: 45_000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
  }).catch(error => { if (error !== rollback) throw error; });
  console.log("PASS: reviewed deck import, edit, clone, version privacy, stale/replayed tokens, commitments and restore. Rolled back all fixtures.");
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
