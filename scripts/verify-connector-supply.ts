import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { basename } from "node:path";
import { PrismaClient, type Prisma } from "@prisma/client";
import { acquisitionCostInput, findPurchasePriorities, findTradeOpportunities, getDeckAcquisitionCost,
  purchasePrioritiesInput, tradeOpportunitiesInput } from "../lib/connector-supply";
import { validateProposedTrade } from "../lib/trade-create";

async function verify(tx: Prisma.TransactionClient) {
  const me = randomUUID(), partner = randomUUID(), hidden = randomUUID();
  for (const id of [me, partner, hidden]) {
    await tx.player.create({ data: { id, displayName: id, name: id } });
    await tx.user.create({ data: { id, username: id, displayName: id, passwordHash: randomUUID(), playerId: id,
      publicWishlistCategories: id === partner ? ["manual"] : [], inventoryDefaultVisibility: "PUBLIC" } });
  }
  const user = { id: me, playerId: me };
  const card = { name: "Shared", oracleId: randomUUID(), typeLine: "Creature", games: ["paper"], rarity: "common",
    finishes: ["nonfoil", "foil"], setCode: "one", collectorNumber: "1", prices: { usd: "1.50", usd_foil: "4.00" },
    priceLastFetchedAt: new Date(Date.now() - 1000) };
  const requested = await tx.card.create({ data: card });
  const cheap = await tx.card.create({ data: { ...card, setCode: "two", prices: { usd: "0.50", usd_foil: "2.00" } } });
  const stale = await tx.card.create({ data: { ...card, oracleId: randomUUID(), name: "Old quote", priceLastFetchedAt: new Date(1000) } });
  const missing = await tx.card.create({ data: { ...card, oracleId: randomUUID(), name: "Unavailable", prices: {} } });
  const give = await tx.card.create({ data: { ...card, oracleId: randomUUID(), name: "Trade spare", prices: {} } });
  const a = await tx.deck.create({ data: { ownerUserId: me, name: "A", cards: { create: [
    { cardId: requested.id, cardName: card.name, quantity: 5 }, { cardId: stale.id, cardName: stale.name, quantity: 1 },
    { cardId: missing.id, cardName: missing.name, quantity: 2 },
  ] } } });
  const b = await tx.deck.create({ data: { ownerUserId: me, name: "B", cards: { create: {
    cardId: requested.id, cardName: card.name, quantity: 2, requestedFinish: "FOIL",
  } } }, include: { cards: true } });
  await tx.deckProxyCount.create({ data: { ownerUserId: me, deckCardId: b.cards[0].id, quantity: 1 } });
  const privateDeck = await tx.deck.create({ data: { ownerUserId: hidden, name: "Private deck marker", visibility: "PRIVATE",
    cards: { create: { cardId: give.id, cardName: give.name, quantity: 2 } } } });
  const lot = { currentOwnerId: me, cardId: requested.id, quantity: 1, condition: "NM" };
  await tx.inventoryItem.create({ data: lot });
  const scope = { deckIds: [a.id, b.id] };
  const estimate = (opts = {}) => getDeckAcquisitionCost(tx, user, acquisitionCostInput.parse({ ...scope, ...opts }));
  const buys = (opts = {}) => findPurchasePriorities(tx, user, purchasePrioritiesInput.parse({ ...scope, ...opts }));
  const trades = (opts = {}) => findTradeOpportunities(tx, user, tradeOpportunitiesInput.parse({ ...scope, ...opts }));
  const costs = await estimate();
  assert.equal(costs.combined.quantity, 9);
  assert.equal(costs.combined.unknown, 3);
  assert.equal(costs.combined.completeCostUsd, null);
  assert.equal(costs.combined.knownCostUsd, 6);
  assert.deepEqual(costs.decks.map(d => d.knownCostUsd), [2, 4]);
  assert.equal(costs.rows.find(r => r.name === "Old quote")?.choice?.status, "stale");
  assert.equal(costs.rows.find(r => r.name === "Unavailable")?.choice?.status, "missing");
  assert.equal(costs.rows.find(r => r.deckId === b.id)?.choice?.finish, "FOIL");
  assert.equal(costs.rows.find(r => r.deckId === b.id)?.choice?.cardId, cheap.id);
  assert.equal((await estimate({ exactOnly: true })).combined.knownCostUsd, 14);
  assert.equal((await buys()).cheapest.proposals.length, 5);
  assert.equal((await buys({ budgetUsd: 0 })).cheapest.proposals.length, 0);
  const limited = await buys({ budgetUsd: 2.50 });
  assert.equal(limited.cheapest.decksHelped, 1);
  assert.equal(limited.maximumCoverage.decksHelped, 2);
  assert.equal(limited.maximumCoverage.remaining, 7);
  await assert.rejects(estimate({ deckIds: [privateDeck.id] }));
  await tx.deckOwnerSettings.create({ data: { ownerUserId: me, deckId: b.id, preferences: { excludedCardIds: [cheap.id] } } });
  assert.equal((await estimate()).combined.knownCostUsd, 10);
  await tx.deckOwnerSettings.deleteMany({ where: { ownerUserId: me } });

  const mySpare = await tx.inventoryItem.create({ data: { ...lot, cardId: give.id, quantity: 3 } });
  const theirStock = await tx.inventoryItem.create({ data: { ...lot, currentOwnerId: partner, cardId: cheap.id,
    foilStatus: "FOIL", quantity: 2 } });
  await tx.inventoryItem.create({ data: { ...lot, currentOwnerId: hidden } });
  for (const ownerUserId of [partner, hidden]) await tx.wishlistItem.create({ data: { ownerUserId, cardId: give.id,
    quantity: 2, desiredFinish: "NONFOIL", notes: "Private wish marker" } });
  const snapshot = async () => ({ stock: await tx.inventoryItem.findMany({ orderBy: { id: "asc" } }),
    trades: await tx.trade.count(), wishes: await tx.wishlistItem.findMany({ orderBy: { id: "asc" } }) });
  const before = await snapshot();
  const opportunities = await trades();
  assert.equal(opportunities.rows.length, 2);
  const [both, one] = opportunities.rows;
  assert.equal(both.partnerPlayerId, partner);
  assert.equal(both.mutual, true);
  assert.equal(both.receive?.replacesProxies, 1);
  assert.equal(both.receive?.estimatedUsd, 4);
  assert.equal(both.give?.estimatedUsd, null);
  assert.equal(both.give?.quantity, 2);
  assert.equal(one.partnerPlayerId, hidden);
  assert(!one.mutual && !one.preview && !one.give);
  assert(!JSON.stringify(opportunities).includes("Private"));
  assert((await trades({ partnerPlayerId: partner, includeValues: false })).rows[0].receive?.price === null);
  assert(both.preview);
  const proposal = { ...both.preview, proposerPlayerId: me };
  await validateProposedTrade(proposal, undefined, tx);
  assert.deepEqual(await snapshot(), before);
  await tx.trade.create({ data: { proposerPlayerId: me, receiverPlayerId: partner, status: "PROPOSED",
    lines: { create: [
      { quantity: 3, inventoryItemId: mySpare.id, side: "PROPOSER", snapshotJson: { cardId: give.id } },
      { quantity: 1, inventoryItemId: theirStock.id, side: "RECEIVER", snapshotJson: { cardId: cheap.id } },
    ] } } });
  const active = await trades({ partnerPlayerId: partner });
  assert.equal(active.currentTransfers.length, 2);
  assert(!active.rows[0].mutual);
  assert.equal(active.rows[0].receive?.quantity, 1);
  await assert.rejects(validateProposedTrade(proposal, undefined, tx));
  await tx.user.update({ where: { id: partner }, data: { inventoryDefaultVisibility: "PRIVATE" } });
  assert.equal((await trades({ partnerPlayerId: partner })).total, 0);
}

export async function verifyConnectorSupply(db: PrismaClient) {
  const rollback = new Error("Completed supply fixture.");
  try {
    await db.$transaction(async tx => {
      await verify(tx);
      throw rollback;
    }, { isolationLevel: "RepeatableRead", timeout: 60_000 });
  } catch (error) {
    if (error !== rollback) throw error;
    console.log("Supply PASS: shared shortages, finish-aware quotes, budgets, proxy exchanges, hidden wishes, stale proposal and reservation checks. Rolled back.");
  }
}

if (basename(process.argv[1] ?? "") === "verify-connector-supply.ts" && process.argv.includes("--run")) {
  const url = new URL(process.env.DATABASE_URL ?? "http://invalid");
  if (process.env.MTG_LOCAL_PILOT_TEST !== "1" || !["localhost", "127.0.0.1", "mtg-connector-db"].includes(url.hostname) ||
      !url.pathname.startsWith("/acquisition_")) throw new Error("Explicit disposable local acquisition database required");
  const db = new PrismaClient();
  verifyConnectorSupply(db).catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
}
