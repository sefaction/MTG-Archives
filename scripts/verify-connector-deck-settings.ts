import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {Prisma, PrismaClient} from "@prisma/client";
import {confirmChange, memberChange, previewChange} from "../lib/archive-connector-confirmation";
import {listDeckProxies, readDeckProxies, readDeckSettings} from "../lib/connector-deck-settings";
import {ensureDeckLocation} from "../lib/deck-commitments";

async function verify(tx: Prisma.TransactionClient) {
  const [id, other] = [randomUUID(), randomUUID()];
  for (const uid of [id, other]) {
    await tx.player.create({data: {id: uid, name: uid, displayName: uid}});
    await tx.user.create({data: {id: uid, username: uid, displayName: uid, playerId: uid, passwordHash: "fixture"}});
  }
  const actor = {id, displayName: id, playerId: id};
  const grant = {id: randomUUID(), securityKey: randomUUID(), scopes: ["archive:read", "archive:write"], leagueScoring: false};
  const card = await tx.card.create({data: {name: id, setCode: "tst", collectorNumber: "4", typeLine: "Land", rarity: "common"}});
  const create = (name: string) => tx.deck.create({data: {ownerUserId: id, name, bracket: 3, visibility: "PUBLIC",
    cards: {create: {cardId: card.id, cardName: card.name, quantity: 4}}}, include: {ownerUser: {select: {playerId: true}}, cards: true}});
  const first = await create("Theme"), second = await create("Competitive");
  const deckId = first.id, deckCardId = first.cards[0].id;
  const location = await ensureDeckLocation(tx, first);
  const box = await tx.inventoryLocation.create({data: {name: id, normalizedName: id, ownerPlayerId: id}});
  const stock = {cardId: card.id, condition: "NM", currentOwnerId: id, quantity: 1};
  await tx.inventoryItem.create({data: {...stock, locationId: location.id}});
  const loose = await tx.inventoryItem.create({data: {...stock, locationId: box.id}});
  const preview = (request: unknown) => previewChange(tx, actor, grant, memberChange.parse(request));
  async function apply(request: unknown) {
    const {confirmationToken} = await preview(request);
    const receipt = await confirmChange(tx, actor, grant, confirmationToken);
    assert.equal(receipt.replay, false);
    const again = await confirmChange(tx, actor, grant, confirmationToken);
    assert.equal(again.replay, true);
    assert.deepEqual(again.result, receipt.result);
    return receipt.result;
  }
  const preferences = {kind: "set_deck_preferences", deckId, patch: {goals: ["private theme"], targetBracket: 2, lockedRowIds: [deckCardId]}};
  const saved = await apply(preferences);
  assert(!JSON.stringify(saved).includes("private theme"));
  await apply({...preferences, deckId: second.id, patch: {goals: ["different"], targetBracket: 5, allowProxies: false}});
  assert.deepEqual((await readDeckSettings(tx, id, deckId)).goals, ["private theme"]);
  assert.equal((await readDeckSettings(tx, id, second.id)).targetBracket, 5);
  await assert.rejects(readDeckSettings(tx, other, deckId));
  await assert.rejects(preview({...preferences, patch: {lockedRowIds: [second.cards[0].id]}}));
  await assert.rejects(preview({...preferences, patch: {excludedCardIds: [card.id]}}));
  assert.equal((await tx.deck.findUniqueOrThrow({where: {id: deckId}})).bracket, 3);
  const proxy = {kind: "set_deck_proxy", deckId, deckCardId, quantity: 2};
  const row = async () => (await listDeckProxies(tx, id, {deckId, limit: 1})).rows[0];
  assert.equal((await row()).proxies, 0);
  await assert.rejects(preview({...proxy, quantity: 4}));
  await assert.rejects(preview({...proxy, deckId: second.id, deckCardId: second.cards[0].id}));
  const stale = await preview({...proxy, quantity: 1});
  await apply(proxy);
  await assert.rejects(confirmChange(tx, actor, grant, stale.confirmationToken), /changed/);
  assert.equal((await row()).unfilled, 1);
  assert.equal((await row()).realNeeded, 3);
  assert.equal((await readDeckProxies(tx, other, [deckId])).size, 0);
  assert.equal(await tx.inventoryItem.count({where: {currentOwnerId: id}}), 2);
  await apply({kind: "commit_to_deck", inventoryItemId: loose.id, deckCardId, quantity: 1});
  assert.equal((await row()).proxies, 1);
  assert.equal((await row()).committed, 2);
  assert.equal((await row()).unfilled, 1);
  await tx.deckCard.delete({where: {id: deckCardId}});
  assert.equal(await tx.deckProxyCount.count({where: {ownerUserId: id}}), 0);
  assert.deepEqual((await readDeckSettings(tx, id, deckId)).lockedRowIds, []);
}

async function main() {
  const url = new URL(process.env.DATABASE_URL!);
  assert(process.env.MTG_LOCAL_PILOT_TEST === "1" && ["localhost","127.0.0.1"].includes(url.hostname) &&
    /^\/(acquisition_|connector_deck_plan_)/.test(url.pathname), "Use an explicitly disposable local database.");
  const db = new PrismaClient();
  const rollback = new Error("rollback");
  try {
    await db.$transaction(async tx => {await verify(tx); throw rollback;}, {isolationLevel: "Serializable", timeout: 30000});
  } catch (error) {
    if (error !== rollback) throw error;
    console.log("PASS private preferences, proxy balance, physical replacement and stale or replayed confirmation");
  } finally {
    await db.$disconnect();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
