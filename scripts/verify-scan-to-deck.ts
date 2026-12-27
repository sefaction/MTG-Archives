import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

type Call = (tool: string, args: Record<string, unknown>) => Promise<any>;

// Continue the real connector batch fixture. In particular, do not seed a
// synthetic receipt or replace the corrected foil with a fresh manual lot.
export async function verifyScanToDeck(db: PrismaClient, call: Call, stranger: Call, input: {
  owner: string; other: string; themeId: string; printingId: string; lotId: string;
  boxId: string; scanBatchNumber: number;
}) {
  const { owner, other, themeId, printingId, lotId, boxId, scanBatchNumber } = input;
  const preview = (change: Record<string, unknown>) => call("preview_member_change", { change });
  const confirm = (confirmationToken: string) => call("confirm_member_change", { confirmationToken });
  const apply = async (change: Record<string, unknown>) => {
    const request = await preview(change);
    assert.ok(request.summary);
    const first = await confirm(request.confirmationToken);
    assert.equal(first.replay, false);
    const retry = await confirm(request.confirmationToken);
    assert.equal(retry.replay, true);
    assert.deepEqual(retry.result, first.result);
    return first.result;
  };
  const alternateId = randomUUID(), basicId = randomUUID();
  const original = await db.card.findUniqueOrThrow({ where: { id: printingId } });
  const card = { typeLine: "Creature", setCode: "alt", collectorNumber: "1", rarity: "common" };
  await db.card.createMany({ data: [
    { ...card, id: alternateId, name: original.name, scryfallId: randomUUID(), oracleId: original.oracleId },
    { ...card, id: basicId, name: "Fixture Island", scryfallId: randomUUID(), collectorNumber: "2",
      typeLine: "Basic Land — Island", producedMana: ["U"] },
  ] });
  try {
    const reserve = await db.inventoryItem.create({ data: {
      currentOwnerId: owner, cardId: alternateId, condition: "NM", locationId: owner, locationSection: "A", quantity: 1,
    } });
    const trade = await db.trade.create({ data: {
      proposerPlayerId: owner, receiverPlayerId: other, status: "ACCEPTED_PENDING_EXCHANGE", acceptedAt: new Date(),
      lines: { create: [{ side: "PROPOSER", inventoryItemId: reserve.id, quantity: 1, snapshotJson: {} }] },
    } });
    const add = (deckId: string, cardId: string, quantity = 1) =>
      call("add_deck_printing", { deckId, cardId, quantity, expectedQuantity: 0 });
    async function competingDeck(name: string) {
      const { id: deckId } = await call("create_deck", { name });
      const { id: deckCardId } = await add(deckId, printingId);
      await apply({ kind: "set_deck_proxy", deckId, deckCardId, quantity: 1 });
      return { deckId, deckCardId };
    }
    const first = await competingDeck("First choice"), second = await competingDeck("Second choice");
    const { deckId } = first;
    const theme = await add(deckId, themeId);
    const lands = await add(deckId, basicId, 8);
    await apply({ kind: "set_deck_preferences", deckId, patch: { lockedRowIds: [theme.id] } });

    const plan = "find_proxy_replacements";
    const priorityDeckIds = [deckId, second.deckId];
    const fromScan = await call(plan, { priorityDeckIds, scanBatchNumber, limit: 1 });
    assert.equal(fromScan.route.length, 1);
    const pick = fromScan.route[0];
    assert.equal(pick.deckId, deckId);
    assert.equal(pick.inventoryItemId, lotId);
    assert.equal(pick.match, "exact");
    assert.deepEqual([pick.locationId, pick.section, pick.finish, pick.quantity], [boxId, "B", "FOIL", 1]);
    const next = await call(plan, { priorityDeckIds, scanBatchNumber, limit: 1, offset: 1 });
    assert.deepEqual(next.route, []);
    assert.equal(next.rows[0].blocked, "Competing proxy request");
    assert.deepEqual(next.decks, fromScan.decks);
    assert.equal((await call(plan, { priorityDeckIds })).route.length, 1, "the alternate is reserved");
    await assert.rejects(stranger(plan, { deckId }));

    const inspect = () => call("read_deck_plan", { operation: { type: "inspect", deckId } });
    const change = async (operation: Record<string, unknown>) => ({
      kind: "edit_deck_plan", operation: { ...operation, deckId, sourceRevision: (await inspect()).sourceRevision },
    });
    const remove = { type: "edit", edits: [{ type: "remove", rowId: theme.id }] };
    await assert.rejects(preview(await change(remove)), /locked/);
    const { savedVersionId: versionId } = await apply(await change({ type: "save", name: "Before land change" }));
    assert.ok(versionId);
    await apply(await change({ type: "edit", edits: [{ type: "set", rowId: lands.id, quantity: 9 }] }));
    const { savedVersionId: compareVersionId } = await apply(await change({ type: "save", name: "With extra land" }));
    assert.ok(compareVersionId && compareVersionId !== versionId);
    const modeled = await call("compare_simulations", {
      baseline: { deckId, versionId }, variant: { deckId, versionId: compareVersionId },
      scenario: { seed: "scan-to-deck", trials: 32, turns: 2, milestone: { kind: "mana", cost: "{U}" } },
    });
    assert.equal(modeled.comparison.landDelta, 1);
    assert.equal(modeled.baseline.completed, 32);
    assert.equal(modeled.variant.completed, 32);
    await apply(await change({ type: "restore", versionId }));
    assert.equal((await db.deckCard.findUniqueOrThrow({ where: { id: lands.id } })).quantity, 8);
    const performance = () => call("get_deck_performance", { deckId, versionId });
    assert.equal((await performance()).overall.games, 0);
    const opponents = [{ commander: "Fixture commander" }];
    await apply({ kind: "record_game_result", deckId, versionId, opponents,
      game: { type: "CASUAL", playedOn: "2026-12-01", playerCount: 4, outcome: "WIN" }, turns: 9 });
    const recorded = await performance();
    assert.equal(recorded.overall.games, 1);
    assert.equal(recorded.overall.wins, 1);
    assert.equal(recorded.coverage.simulatedGamesIncluded, 0);
    await assert.rejects(stranger("get_deck_performance", { deckId, versionId }));

    // Compare the same saved lists and opponent label as separate observed
    // groups. The seeded trials must never fill a gap in recorded results.
    const matchup = { deckId, versionId, compareVersionId, commander: "Fixture commander" };
    const compare = () => call("get_matchup_statistics", matchup);
    const missing = await compare();
    assert.equal(missing.comparison.after.games, 0);
    assert.equal(missing.comparison.winRateDifference, null);
    await apply({ kind: "record_game_result", deckId, versionId: compareVersionId, opponents,
      game: { type: "CASUAL", playedOn: "2026-12-02", playerCount: 4, outcome: "LOSS" }, turns: 10 });
    const compared = await compare();
    assert.equal(compared.overall.games, 2);
    assert.equal(compared.comparison.before.wins, 1);
    assert.equal(compared.comparison.after.losses, 1);
    assert.equal(compared.coverage.simulatedGamesIncluded, 0);
    const group = compared.groups.rows.find((row: { key: string | null }) => row.key === "fixture commander");
    assert.equal(group.comparison.before.games, 1);
    assert.equal(group.comparison.after.games, 1);
    assert.equal((await performance()).overall.games, 1);
    await assert.rejects(stranger("get_matchup_statistics", matchup));

    // Both previews can see the same free copy. Only one can be fulfilled.
    const commit = (deckCardId: string) => ({
      kind: "commit_to_deck", inventoryItemId: lotId, deckCardId, quantity: 1,
    });
    const losing = await preview(commit(second.deckCardId));
    await apply(commit(first.deckCardId));
    await assert.rejects(confirm(losing.confirmationToken));
    const balance = await call("list_deck_proxies", { deckId });
    const row = balance.rows.find((r: { deckCardId: string }) => r.deckCardId === first.deckCardId);
    assert.deepEqual([row.committed, row.proxies, row.realNeeded], [1, 0, 0]);
    assert.deepEqual((await call(plan, { priorityDeckIds })).route, []);
    await db.trade.update({ where: { id: trade.id }, data: { status: "CANCELLED" } });
    const alternate = await call(plan, { priorityDeckIds });
    assert.equal(alternate.route.length, 1);
    assert.equal(alternate.route[0].inventoryItemId, reserve.id);
    assert.equal(alternate.route[0].match, "alternate");
    assert.equal(alternate.route[0].deckId, second.deckId);
    assert.deepEqual((await call(plan, { exactOnly: true })).route, []);
    assert.deepEqual((await call(plan, { scanBatchNumber })).route, []);
    const stock = await db.inventoryItem.aggregate({ where: {
      currentOwnerId: owner, cardId: { in: [printingId, alternateId] },
    }, _sum: { quantity: true } });
    assert.equal(stock._sum.quantity, 2);
    console.log("PASS: reviewed scan to competing proxies, protected edit, restore, simulation, private matchup comparison and physical pick");
  } finally {
    // Only the fresh scan fixture owns these two players and their decks.
    await db.trade.deleteMany({ where: { proposerPlayerId: owner, receiverPlayerId: other } });
    await db.deck.deleteMany({ where: { ownerUserId: owner } });
    await db.inventoryItem.deleteMany({ where: { currentOwnerId: owner, cardId: alternateId } });
    await db.card.deleteMany({ where: { id: { in: [alternateId, basicId] } } });
  }
}
