import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient, type Prisma } from "@prisma/client";
import { buildFromPoolInput, findRecentUpgrades, planDeckFromPool, recentUpgradesInput } from "../lib/connector-build";
import { readDeckProxies, readDeckSettings } from "../lib/connector-deck-settings";
import { applyDeckPlan, deckPlanChange, describeDeckPlan } from "../lib/connector-deck-plan";
import { writeInventoryReceipt } from "../lib/inventory-receipt";

async function verify(tx: Prisma.TransactionClient) {
  const me = randomUUID();
  const user = { id: me, playerId: me };
  await tx.player.create({ data: { id: me, name: me, displayName: me } });
  await tx.user.create({ data: { id: me, username: me, displayName: me, passwordHash: randomUUID(), playerId: me } });
  const box = await tx.inventoryLocation.create({ data: {
    ownerPlayerId: me, name: "Test bulk", normalizedName: "test bulk", isBulk: true, visibility: "PRIVATE",
  } });
  const cards = Array.from({ length: 64 }, (_, i) => ({
    id: randomUUID(), oracleId: randomUUID(), name: "Fixture " + i,
    setCode: "tst", collectorNumber: String(i + 1), games: ["paper"], layout: "normal",
    typeLine: i === 63 ? "Basic Land — Island" : i < 2 ? "Legendary Creature — Wizard" : i === 2 ? "Creature — Beast" : "Creature — Wizard",
    oracleText: i < 2 ? "Partner" : i === 63 ? "{T}: Add {U}." : i === 62 ? "Draw a card." : "",
    rarity: "common", manaCost: i === 63 ? "" : "{1}{U}", manaValue: i === 63 ? 0 : 2,
    producedMana: i === 63 ? ["U"] : [], colorIdentity: ["U"], legalities: { commander: "legal" },
  }));
  await tx.card.createMany({ data: cards });
  const base = { currentOwnerId: me, locationId: box.id, condition: "NM", quantity: 1 };
  // A moved stack has no acquisition receipt. It cannot appear in a recent search.
  await tx.inventoryItem.createMany({ data: cards.filter((_, i) => i !== 62).map(card => ({
    ...base, cardId: card.id, quantity: card === cards[63] ? 37 : 1,
  })) });
  async function target(name: string, i: number) {
    return tx.deck.create({ data: { name, ownerUserId: me,
      cards: { create: { cardId: cards[i].id, cardName: cards[i].name, quantity: 1 } },
    }, include: { cards: true } });
  }
  const proxy = await target("Proxy", 62);
  const theme = await target("Theme", 2);
  await tx.deckProxyCount.create({ data: { ownerUserId: me, deckCardId: proxy.cards[0].id, quantity: 1 } });
  await tx.deckOwnerSettings.create({ data: { ownerUserId: me, deckId: theme.id, preferences: { goals: ["Wizard"] } } });
  const upgrades = () => findRecentUpgrades(tx, user, recentUpgradesInput.parse({
    acquiredSince: "2025-01-01T00:00:00Z",
  }), readDeckProxies, readDeckSettings);
  const draft = () => planDeckFromPool(tx, user, buildFromPoolInput.parse({
    commanderCardIds: [cards[0].id, cards[1].id], theme: "Wizard", bracket: 2, bulkOnly: true,
  }));
  const initial = await upgrades();
  assert.equal(initial.total, 0);
  assert.equal(initial.recentStacksWithoutReceipt, 63);
  const partial = await draft();
  assert.equal(partial.shortage, 1);
  assert.equal(partial.previewChange, null);
  const receipt = await writeInventoryReceipt(tx, {
    merge: null, audit: { action: "acquisition_committed", actingUserId: me },
    lot: { ...base, cardId: cards[62].id, originalOpenerId: null, sourceType: "ACQUISITION", foilStatus: "NONFOIL",
      language: "EN", locationSection: "New", acquiredFromPullId: null, roundId: null, notes: null },
  });
  const before = await tx.inventoryItem.findMany({ where: { currentOwnerId: me }, orderBy: { id: "asc" } });
  const result = await upgrades();
  assert.equal(result.total, 1);
  assert.equal(result.rows[0].inventoryItemId, receipt.inventory.id);
  assert.equal(result.rows[0].proxyReplacements[0].deckId, proxy.id);
  assert.equal(result.rows[0].unallocatedAfterProxies, 0);
  assert.equal(result.rows[0].upgrades[0].deckId, theme.id);
  assert.equal(result.rows[0].upgrades[0].proposedCut.deckCardId, theme.cards[0].id);
  const plan = await draft();
  assert(plan.complete && plan.checks && plan.route && plan.roles && plan.mana);
  assert.equal(plan.checks.status, "noViolationsFound");
  assert.equal(plan.mana.production.landQuantity, 37);
  assert.equal(plan.route.reduce((sum, pick) => sum + pick.quantity, 0), 100);
  assert(plan.roles.some(role => role.role === "draw" && role.copies === 1));
  assert.equal(await tx.deck.count({ where: { ownerUserId: me } }), 2);
  const change = deckPlanChange.parse(plan.previewChange);
  const preview = await describeDeckPlan(tx, me, change);
  assert.equal(preview.visibility, "PRIVATE");
  assert.equal(preview.physicalCopiesMoved, 0);
  const confirmed = await describeDeckPlan(tx, me, change, true);
  assert.deepEqual(confirmed, preview);
  const saved = await applyDeckPlan(tx, me, change, confirmed);
  assert.equal(await tx.deckCard.count({ where: { deckId: saved.deckId, isCommander: true } }), 2);
  assert.equal((await tx.deckCard.aggregate({ where: { deckId: saved.deckId }, _sum: { quantity: true } }))._sum.quantity, 100);
  assert.deepEqual(await tx.inventoryItem.findMany({ where: { currentOwnerId: me }, orderBy: { id: "asc" } }), before);
  const lockedRowIds = [theme.cards[0].id];
  await tx.deckOwnerSettings.update({ where: { ownerUserId_deckId: { ownerUserId: me, deckId: theme.id } },
    data: { preferences: { lockedRowIds } } });
  assert.equal((await draft()).shortage, 1);
  assert.equal((await upgrades()).rows[0].upgrades.length, 0);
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
    }, { isolationLevel: "Serializable", timeout: 90_000 });
  } catch (error) {
    if (error !== rollback) throw error;
    console.log("Recent acquisition, legal Partner draft, private import and protected-card checks passed. Fixtures rolled back.");
  } finally {
    await db.$disconnect();
  }
}
void main();
