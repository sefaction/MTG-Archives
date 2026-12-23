import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import { confirmChange, memberChange, previewChange } from "../lib/archive-connector-confirmation";
import { planRow } from "../lib/connector-deck-plan-rows";
import {
  compareSimulations, compareSimulationsInput, getPlaytestHistory, playtestHistoryInput, simulateDeck, simulateDeckInput,
} from "../lib/connector-simulations";

async function verify(tx: Prisma.TransactionClient) {
  const owner = randomUUID(), other = randomUUID();
  for (const id of [owner, other]) {
    await tx.player.create({ data: { id, name: id, displayName: id } });
    await tx.user.create({ data: { id, playerId: id, username: id, displayName: id, passwordHash: randomUUID() } });
  }
  const [land, spell] = await Promise.all(["Basic Land — Island", "Creature"].map((typeLine, i) =>
    tx.card.create({ data: { name: owner + i, typeLine, manaCost: i ? "{U}" : null, rarity: "common",
      setCode: "tst", collectorNumber: String(i), scryfallId: randomUUID() } })));
  const deck = await tx.deck.create({
    data: { name: "Public deck", ownerUserId: owner, visibility: "PUBLIC",
      cards: { create: [land, spell].map((card, i) => ({
        cardId: card.id, cardName: card.name, quantity: i ? 36 : 24, notes: "private plan notes",
      })) } }, include: { cards: { orderBy: { id: "asc" } } },
  });
  const deckId = deck.id;
  const saved = await tx.deckPlanVersion.create({ data: {
    ownerUserId: owner, name: "Version A", deckName: deck.name, format: deck.format, sourceDeckId: deckId,
    rows: deck.cards.map(row => planRow.parse({ ...row, setCode: "tst", collectorNumber: null })),
  } });
  const box = await tx.inventoryLocation.create({ data: { ownerPlayerId: owner, name: "Box", normalizedName: owner } });
  const stock = await tx.inventoryItem.create({ data: {
    locationId: box.id, currentOwnerId: owner, cardId: land.id, quantity: 10, condition: "NM",
  } });
  const list = () => tx.deckCard.findMany({ where: { deckId }, orderBy: { id: "asc" } });
  const history = (input: unknown, actor: string = owner) =>
    getPlaytestHistory(tx, actor, playtestHistoryInput.parse(input));
  const scenario = { seed: "paired", turns: 4, trials: 1000, milestone: { kind: "mana", cost: "{1}{U}" } };
  const baseline = { deckId }, version = { deckId, versionId: saved.id };
  const input = simulateDeckInput.parse({ baseline, scenario });
  const pair = compareSimulationsInput.parse({ baseline, variant: version, scenario });
  const same = await compareSimulations(tx, owner, pair);
  assert.equal(same.baseline.revision, same.variant?.revision);
  assert.deepEqual(same.baseline.byTurn, same.variant?.byTurn);
  assert.deepEqual(same.comparison?.listChanges, []);
  assert.equal(same.comparison?.deltas?.opening?.minimum, 0);
  assert(!JSON.stringify(same).includes("private plan notes"));
  await assert.rejects(simulateDeck(tx, other, input), /ordinary decks/);
  await assert.rejects(simulateDeck(tx, other, { ...input, baseline: version }), /private versions/);
  await assert.rejects(simulateDeck(tx, owner, { ...input, baseline: { ...version, deckId: other } }), /private versions/);
  const landRow = deck.cards.find(row => row.cardId === land.id)!;
  const variant = { edits: deck.cards.map(row => ({
    type: "set", rowId: row.id, quantity: 30,
  })) };
  const proposal = compareSimulationsInput.parse({ baseline, variant, scenario });
  const change = await compareSimulations(tx, owner, proposal);
  assert.equal(change.comparison?.landDelta, 6);
  assert.equal(change.comparison?.listChanges.length, 2);
  assert.equal(change.comparison?.deltas?.trialsPerList, scenario.trials);
  assert(change.comparison!.deltas!.opening!.minimum > 0);
  const controller = new AbortController();
  controller.abort();
  const cancelled = await compareSimulations(tx, owner, proposal, controller.signal);
  assert.deepEqual(cancelled.comparison?.flags, ["incomplete_trials"]);
  assert.equal(cancelled.comparison?.deltas, null);
  const actor = { id: owner, displayName: owner, playerId: owner };
  const grant = { id: randomUUID(), securityKey: randomUUID(), scopes: ["archive:read", "archive:write"], leagueScoring: false };
  const save = (params: unknown) => previewChange(tx, actor, grant, memberChange.parse(params));
  const confirm = (token: string) => confirmChange(tx, actor, grant, token);
  async function record(token: string) {
    const receipt = await confirm(token);
    assert(!receipt.replay);
    const replay = await confirm(token);
    assert(replay.replay);
    assert.deepEqual(replay.result, receipt.result);
    return z.object({ runId: z.string().uuid() }).strict().parse(receipt.result);
  }
  const request = { ...proposal, kind: "save_simulation" };
  const preview = await save(request);
  assert.equal(preview.summary.action, "save_simulation");
  assert.deepEqual(preview.summary.run, change);
  await assert.rejects(confirmChange(tx, actor, { ...grant, id: randomUUID() }, preview.confirmationToken), /invalid/);
  await assert.rejects(previewChange(tx, { ...actor, id: other }, grant, memberChange.parse(request)), /ordinary decks/);
  await assert.rejects(save({ ...request, scenario: { ...scenario, trials: 10_000, timeLimitMs: 1 } }), /complete runs/);
  assert.deepEqual(await history({ deckId }), { rows: [], nextBefore: null });
  const { runId } = await record(preview.confirmationToken);
  const second = await record((await save({ ...request, scenario: { ...scenario, seed: "changed" } })).confirmationToken);
  assert.deepEqual(await list(), deck.cards);
  assert.deepEqual(await tx.inventoryItem.findUniqueOrThrow({ where: { id: stock.id } }), stock);
  assert.deepEqual(await history({ deckId }, other), { rows: [], nextBefore: null });
  await assert.rejects(history({ runId }, other), /your own playtest history/);
  await assert.rejects(history({ runId: "' OR TRUE --" }), /your own playtest history/);
  const page = await history({ deckId, limit: 1 });
  assert("rows" in page && page.rows && page.nextBefore);
  const next = await history({ deckId, limit: 1, before: page.nextBefore });
  assert("rows" in next && next.rows && !next.nextBefore);
  assert.notEqual(next.rows[0].id, page.rows[0].id);
  const single = await record((await save({ kind: "save_simulation", baseline: version, scenario })).confirmationToken);
  const matched = await history({ runId, compareToRunId: single.runId });
  assert("comparison" in matched && matched.comparison?.deltas);
  assert.deepEqual(matched.comparison.flags, []);
  assert.equal(matched.comparison.deltas.opening?.maximum, 0);
  assert.equal(matched.comparison.deltas.byTurn[3].canPay?.minimum, 0);
  const mismatch = await history({ runId, compareToRunId: second.runId });
  assert("comparison" in mismatch && mismatch.comparison);
  assert.deepEqual(mismatch.comparison.flags, ["different_assumptions"]);
  assert.equal(mismatch.comparison.deltas, null);
  await tx.$executeRaw`UPDATE "ConnectorSimulation" SET "summary" = jsonb_set("summary", '{modelVersion}', '"older"')
    WHERE "id" = ${second.runId} AND "ownerUserId" = ${owner}`;
  const old = await history({ runId, compareToRunId: second.runId });
  assert("comparison" in old && old.comparison);
  assert.deepEqual(old.comparison.flags, ["model_revision"]);
  const staleCatalog = await save(request);
  await tx.card.update({ where: { id: spell.id }, data: { manaCost: "{2}{U}" } });
  await assert.rejects(confirm(staleCatalog.confirmationToken), /changed/);
  await tx.card.update({ where: { id: spell.id }, data: { manaCost: "{U}" } });
  const staleList = await save({ ...input, kind: "save_simulation" });
  await tx.deckCard.update({ where: { id: landRow.id }, data: { quantity: 28 } });
  await assert.rejects(confirm(staleList.confirmationToken), /changed/);
  await assert.rejects(simulateDeck(tx, owner, { ...input, baseline: { deckId, revision: same.baseline.revision } }), /changed/);
  assert.notEqual((await simulateDeck(tx, owner, input)).baseline.revision, preview.summary.run.baseline.revision);
  const reopened = await history({ runId });
  assert("summary" in reopened);
  assert.deepEqual(reopened.summary, change);
  assert.deepEqual((await simulateDeck(tx, owner, { ...input, baseline: version })).baseline.byTurn, same.baseline.byTurn);
  await tx.deck.update({ where: { id: deckId }, data: { ownerUserId: other } });
  await assert.rejects(history({ runId }, other), /your own playtest history/);
  assert.deepEqual(await history({ runId }), reopened);
}

async function main() {
  const url = new URL(process.env.DATABASE_URL!);
  assert(["127.0.0.1", "localhost"].includes(url.hostname) && url.pathname === "/acquisition_simulation" && !url.search,
    "Use a migrated disposable local acquisition_simulation database.");
  const db = new PrismaClient();
  const rollback = new Error("Roll back fixtures");
  try {
    await db.$transaction(async tx => {
      const [name] = await tx.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
      assert.equal(name.name, "acquisition_simulation");
      await verify(tx);
      throw rollback;
    }, { timeout: 45_000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error !== rollback) throw error;
    console.log("PASS signed saves, stale and replayed confirmations, paired trials, versions, private history and model drift. Rolled back.");
  } finally { await db.$disconnect(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
