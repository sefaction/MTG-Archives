import { readDeckProxies } from "../lib/connector-deck-settings";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient, type Prisma } from "@prisma/client";
import { buildCardHunt } from "../lib/card-hunt-service";
import { ensureDeckLocation } from "../lib/deck-commitments";
import { writeInventoryReceipt } from "../lib/inventory-receipt";
import {
  availableCardsInput, crossDeckDemandInput, findProxyReplacements, findUnusedCards, getCrossDeckDemand,
  proxyReplacementsInput, searchAvailableCards, unusedCardsInput, type ReadProxies,
} from "../lib/connector-availability";

async function verify(tx: Prisma.TransactionClient) {
  const me = randomUUID(), other = randomUUID();
  for (const id of [me, other]) {
    await tx.player.create({ data: { id, name: id, displayName: id } });
    await tx.user.create({ data: { id, username: id, displayName: id, passwordHash: randomUUID(), playerId: id } });
  }
  const user = { id: me, playerId: me };
  const box = await tx.inventoryLocation.create({ data: {
    ownerPlayerId: me, name: "Box", normalizedName: "box", type: "Box", visibility: "PRIVATE",
  } });
  const folder = await tx.deckFolder.create({ data: { ownerUserId: me, name: "Target" } });
  const oracleId = randomUUID();
  const card = { name: "Dawn // Dusk", oracleId, typeLine: "Creature", layout: "modal_dfc", rarity: "rare",
    cardFaces: [{ name: "Dusk", type_line: "Land", oracle_text: "Add one mana" }], games: ["paper"],
    colorIdentity: ["W"], manaValue: 2, setCode: "tst", collectorNumber: "1",
    legalities: { commander: "legal" }, prices: { usd: "3.10" }, priceLastFetchedAt: new Date("2026-01-01") };
  const printing = await tx.card.create({ data: card });
  const alternate = await tx.card.create({ data: { ...card, setCode: "oth" } });
  const token = await tx.card.create({ data: { ...card, layout: "token", name: "Example Token", oracleId: randomUUID() } });
  async function deck(ownerUserId: string, name: string, cardId: string, folderId?: string) {
    return tx.deck.create({
      data: { ownerUserId, name, folderId, cards: { create: { cardId, cardName: card.name, quantity: 1 } } },
      include: { ownerUser: { select: { playerId: true } }, cards: true },
    });
  }
  const a = await deck(me, "A", printing.id, folder.id);
  const b = await deck(me, "B", alternate.id);
  const donor = await deck(me, "Donor", printing.id);
  const hidden = await deck(other, "Private outsider deck", printing.id);
  const donorBox = await ensureDeckLocation(tx, donor);
  const item = { currentOwnerId: me, cardId: printing.id, condition: "NM", quantity: 1, locationId: box.id };
  const free = await tx.inventoryItem.create({ data: { ...item, quantity: 2, locationSection: "Top" } });
  await tx.inventoryItem.create({ data: { ...item, locationId: donorBox.id } });
  await tx.inventoryItem.create({ data: { ...item, cardId: token.id } });
  await tx.inventoryItem.create({ data: { ...item, currentOwnerId: other, locationId: null, quantity: 40 } });
  await tx.trade.create({ data: { proposerPlayerId: me, receiverPlayerId: other, status: "PROPOSED",
    lines: { create: { inventoryItemId: free.id, quantity: 1, side: "PROPOSER", snapshotJson: {} } } } });
  await tx.deckProxyCount.createMany({data: [a, b].map(deck => ({
    ownerUserId: me, deckCardId: deck.cards[0].id, quantity: 1,
  }))});
  const read: ReadProxies = async (_tx, owner, ids) => {
    assert.equal(owner, me);
    assert(!ids.includes(hidden.id));
    return readDeckProxies(tx, owner, ids);
  };
  const search = (input: object) => searchAvailableCards(tx, user, availableCardsInput.parse(input));
  const plan = (input: object) => findProxyReplacements(tx, user, proxyReplacementsInput.parse(input), read);
  const demand = (input: object) => getCrossDeckDemand(tx, user, crossDeckDemandInput.parse(input), read);
  const unused = (input: object) => findUnusedCards(tx, user, unusedCardsInput.parse(input), read);
  const available = await search({ rulesText: "add one", typeLine: "land", format: "commander",
    colorIdentity: ["W"], minManaValue: 2, maxPriceUsd: 4, cardId: alternate.id });
  assert.deepEqual(available.totals, { owned: 3, committed: 1, reserved: 1, reservedInDeck: 0, usable: 1, restricted: 0 });
  const hunt = await buildCardHunt(tx, user, { card: { id: alternate.id, scope: "card" } });
  assert.equal(available.totals.usable, hunt.planned);
  assert.equal((await search({ cardId: alternate.id, mode: "printing" })).total, 0);
  assert.equal((await search({ finish: "FOIL" })).total, 0);
  assert.equal((await search({})).total, 1);
  assert.equal((await plan({})).route[0].deckId, a.id);
  await tx.deckCard.update({where: {id: a.cards[0].id}, data: {requestedFinish: "FOIL"}});
  const exactFoil = await plan({deckId: a.id, exactOnly: true});
  assert.equal(exactFoil.route.length, 0);
  assert.equal(exactFoil.rows[0].blocked, "Requested finish unavailable");
  assert.equal((await plan({deckId: a.id})).route[0].match, "alternate");
  await tx.deckCard.update({where: {id: a.cards[0].id}, data: {requestedFinish: null}});
  const preferred = await plan({ priorityDeckIds: [b.id] });
  assert.equal(preferred.route.length, 1);
  assert.equal(preferred.route[0].deckId, b.id);
  assert.equal(preferred.route[0].match, "alternate");
  assert.equal(preferred.route[0].section, "Top");
  assert.equal(preferred.rows[1].blocked, "Competing proxy request");
  await assert.rejects(plan({ deckId: hidden.id }));
  await assert.rejects(plan({ priorityDeckIds: [hidden.id] }));
  await assert.rejects(demand({ releaseDeckId: hidden.id }));
  assert.equal((await unused({ folderId: folder.id })).rows[0].spare, 0);
  const before = await tx.inventoryItem.findMany({ where: { currentOwnerId: me }, orderBy: { id: "asc" } });
  const scenario = await demand({ releaseDeckId: donor.id });
  assert.equal(scenario.shortage, 1);
  assert.equal(scenario.simulation?.shortage, 0);
  assert.equal(scenario.simulation?.released, 1);
  assert.equal(scenario.rows[0].proxies, 2);
  assert(!JSON.stringify(scenario).includes(hidden.name));
  assert.deepEqual(await tx.inventoryItem.findMany({ where: { currentOwnerId: me }, orderBy: { id: "asc" } }), before);
  assert.equal((await demand({})).shortage, 1);

  const recent = { acquiredSince: "2025-01-01T00:00:00Z" };
  assert.equal((await plan(recent)).route.length, 0);
  await writeInventoryReceipt(tx, {
    merge: null, audit: { action: "acquisition_committed", actingUserId: me },
    lot: { ...item, cardId: alternate.id, originalOpenerId: null, sourceType: "ACQUISITION", foilStatus: "NONFOIL",
      language: "EN", locationSection: "New", acquiredFromPullId: null, roundId: null, notes: null },
  });
  assert.equal((await plan(recent)).route[0].deckId, b.id);
  assert.equal((await plan({})).route.length, 2);
  assert.equal((await demand({})).shortage, 0);

  const seasonType = await tx.locationType.create({ data: { name: "Season", normalizedName: randomUUID() } });
  const league = await tx.commanderLeague.create({ data: {
    createdByUserId: me, name: randomUUID(), slug: randomUUID(), year: 2026,
    seasonLocationTypeId: seasonType.id, members: { create: { userId: me } },
  } });
  const leagueBox = await tx.inventoryLocation.create({ data: {
    ownerPlayerId: me, name: "Season", normalizedName: "season", type: seasonType.name,
  } });
  await tx.inventoryItem.create({ data: { ...item, locationId: leagueBox.id } });
  assert.equal((await search({ leagueId: league.id })).totals.usable, 1);
  assert.equal((await search({})).totals.usable, 2);
  await assert.rejects(searchAvailableCards(tx, { id: other, playerId: other },
    availableCardsInput.parse({ leagueId: league.id })));

  const bulk = Array.from({ length: 1005 }, (_, i) => ({
    ...card, id: randomUUID(), name: "Bulk " + String(i).padStart(4, "0"), oracleId: randomUUID(),
  }));
  await tx.card.createMany({ data: bulk });
  await tx.inventoryItem.createMany({ data: bulk.map(card => ({ ...item, cardId: card.id })) });
  const first = await search({ name: "Bulk", limit: 100 });
  assert.equal(first.total, 1005);
  assert.equal(first.totals.usable, 1005);
  assert.equal(first.nextOffset, 100);
  assert.equal((await search({ name: "Bulk", offset: first.nextOffset })).rows[0].name, "Bulk 0100");
  assert.equal((await search({ name: "Bulk", offset: 1000 })).rows.length, 5);
  assert.equal((await unused({ spareOnly: true })).knownSpareValueUsd, 3115.5);
}

async function main() {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.pathname, "/connector_availability");
  const db = new PrismaClient();
  const rollback = new Error("Fixture complete");
  try {
    await db.$transaction(async tx => {
      await verify(tx);
      throw rollback;
    }, { isolationLevel: "RepeatableRead", timeout: 90_000 });
  } catch (error) {
    if (error !== rollback) throw error;
    console.log("Availability, proxy planning, competing demand and release checks passed. Fixtures rolled back.");
  } finally {
    await db.$disconnect();
  }
}
void main();
