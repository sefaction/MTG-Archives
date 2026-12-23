import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { type Prisma, PrismaClient } from "@prisma/client";
import { deckPlanChange, describeDeckPlan, readDeckPlan } from "../lib/connector-deck-plan";
import {
  deckAnalysisContextInput, deckLegalityInput, deckRolesInput, findFunctionalAlternatives, findSynergyCandidates,
  findUpgradeCandidates, functionalAlternativesInput, getDeckAnalysisContext, getDeckLegality, getDeckRoles,
  synergyCandidatesInput, upgradeCandidatesInput,
} from "../lib/connector-strategy";

async function verify(tx: Prisma.TransactionClient) {
  const me = randomUUID(), peer = randomUUID();
  for (const id of [me, peer]) {
    await tx.player.create({ data: { id, name: id, displayName: id } });
    await tx.user.create({ data: { id, username: id, playerId: id, passwordHash: randomUUID(), displayName: id } });
  }
  const user = { id: me, playerId: me }, other = { id: peer, playerId: peer };
  const card = (name: string, oracleText: string, properties: Partial<Prisma.CardCreateInput> = {}) =>
    tx.card.create({ data: {
      name, oracleText, oracleId: randomUUID(), legalities: { commander: "legal" }, games: ["paper"],
      manaValue: 2, manaCost: "{1}{B}", typeLine: "Creature", colorIdentity: ["B"], colors: ["B"],
      prices: { usd: "2.10" }, setCode: "tst", collectorNumber: name, rarity: "common", ...properties,
    } });
  const leader = await card("Leader", "Hexproof", { typeLine: "Legendary Creature — Wizard" });
  const land = await card("Swamp", "", { typeLine: "Basic Land — Swamp", manaCost: null, manaValue: 0, producedMana: ["B"] });
  const altar = await card("Altar", "Sacrifice a creature: Add {C}{C}.");
  const slowA = await card("Slow A", "Draw a card.", { manaValue: 5 });
  const slowB = await card("Slow B", "Draw two cards.", { manaValue: 6 });
  const seer = await card("Seer", "Sacrifice a creature: Scry 1.");
  const engine = await card("Engine", "Sacrifice a creature: Add {B}.", { prices: {} });
  const wizard = await card("Scholar", "Draw a card.", { typeLine: "Creature — Wizard" });
  const fast = await card("Insight", "Draw two cards.", { manaValue: 1, typeLine: "Instant" });
  const otherPrint = await card(leader.name, "Hexproof", { oracleId: leader.oracleId, collectorNumber: "alt" });
  const banned = await card("Ban", "Sacrifice a creature: Add {B}.", { legalities: { commander: "banned" } });
  const unknown = await card("Unknown", "Sacrifice a creature: Add {G}.", { legalities: {} });
  const offColor = await card("Red", "Sacrifice a creature: Add {R}.", { colorIdentity: ["R"] });
  const side = await card("Unused", "You win the game.");
  type Printing = typeof leader;
  const row = (c: Printing, quantity = 1) => ({ cardId: c.id, cardName: c.name, oracleId: c.oracleId, quantity });
  const deck = await tx.deck.create({ data: {
    name: "Review", ownerUserId: me, format: "COMMANDER", visibility: "PUBLIC", bracket: 3,
    cards: { create: [
      { ...row(leader), section: "COMMANDER", isCommander: true }, row(land, 96),
      { ...row(altar), notes: "Private note" }, row(slowA), row(slowB), { ...row(side), section: "MAYBEBOARD" },
    ] },
  }, include: { cards: true } });
  const deckId = deck.id;
  const rowId = (c: Printing) => deck.cards.find(r => r.cardId === c.id)!.id;
  const settings = { ownerUserId: me, deckId };
  const preferences = { goals: ["draw", "Private intention"], targetBracket: 3 };
  await tx.deckOwnerSettings.create({ data: { ...settings, preferences } });
  const set = (patch: Prisma.InputJsonObject) => tx.deckOwnerSettings.update({
    where: { ownerUserId_deckId: settings }, data: { preferences: { ...preferences, ...patch } },
  });
  const box = await tx.inventoryLocation.create({ data: {
    ownerPlayerId: me, name: "Private box", normalizedName: "private box", type: "Box", visibility: "PRIVATE",
  } });
  const stock = (c: Printing, locationId = box.id, currentOwnerId: string = me) => tx.inventoryItem.create({ data: {
    cardId: c.id, currentOwnerId, quantity: 1, condition: "NM", locationId,
  } });
  const seerStock = await stock(seer);
  for (const c of [engine, wizard, fast, otherPrint, banned, unknown, offColor]) await stock(c);
  await tx.commanderBracketRuleSet.create({ data: { name: "Test", version: "v1", isActive: true, rulesJson: {},
    gameChangers: { create: { cardName: wizard.name, oracleId: wizard.oracleId } } } });

  const context = deckAnalysisContextInput.parse({ deckId });
  const before = await getDeckAnalysisContext(tx, user, context);
  assert.equal(before.includedQuantity, 100);
  assert.equal(before.mana.curve.includedQuantity, 100);
  assert.equal(before.judgment.strength?.role, "draw");
  assert(before.judgment.bottleneck?.example);
  assert.equal((await getDeckAnalysisContext(tx, user, { ...context, includeCommanders: false })).includedQuantity, 99);
  const publicView = await getDeckAnalysisContext(tx, other, context);
  assert(!JSON.stringify(publicView).includes("Private"));
  assert(!("goals" in publicView));
  const cards = await getDeckRoles(tx, other, deckRolesInput.parse({ deckId, limit: 2 }));
  assert.equal(cards.total, 5);
  assert.equal(cards.nextOffset, 2);
  assert(!JSON.stringify(cards).includes("Private"));
  assert.equal((await getDeckRoles(tx, user, deckRolesInput.parse({ deckId, includeMaybeboard: true, role: "winCondition" }))).total, 1);
  const review = (input: object = {}) => getDeckLegality(tx, user, deckLegalityInput.parse({ deckId, ...input }));
  const edits = [{ type: "set", rowId: rowId(slowA), cardId: wizard.id }];
  const checks = await review({ edits });
  assert.equal(checks.before.format.status, "noViolationsFound");
  assert.equal(checks.before.advisory.gameChangers?.length, 0);
  assert.equal(checks.after?.advisory.gameChangers?.length, 1);
  assert.equal(checks.after?.advisory.assignedBracket, 3);
  await assert.rejects(getDeckLegality(tx, other, { deckId }), /unavailable/);
  await assert.rejects(review({ edits: [{ type: "remove", rowId: "foreign" }] }), /current deck row/);
  const alternatives = (input: object = {}) => findFunctionalAlternatives(tx, user,
    functionalAlternativesInput.parse({ deckId, rowId: rowId(altar), ...input }));
  const improve = (input: object = {}) => findUpgradeCandidates(tx, user,
    upgradeCandidatesInput.parse({ deckId, goal: "draw", ...input }));
  await assert.rejects(findFunctionalAlternatives(tx, other,
    functionalAlternativesInput.parse({ deckId, rowId: rowId(altar) })), /unavailable/);
  const initial = await alternatives();
  assert.deepEqual(initial.suggestions.map(pair => pair.add).sort(), ["Engine", "Seer"]);
  const scry = initial.suggestions.find(pair => pair.add === "Seer")!;
  assert(scry.lost.includes("manaOutlet"));
  assert(scry.preserved.includes("freeSacrificeOutlet"));
  assert.equal(scry.supply.location, "Private box");
  assert.equal(scry.supply.quote?.provider, "scryfall");
  const state = await readDeckPlan(tx, me, { operation: { type: "inspect", deckId } });
  assert(state.type === "inspect");
  const preview = await describeDeckPlan(tx, me, deckPlanChange.parse({
    kind: "edit_deck_plan", operation: { type: "edit", deckId, sourceRevision: state.sourceRevision, edits: scry.edits },
  }));
  assert.equal(preview.diff.changed[0].after.cardId, seer.id);
  assert.equal(preview.diff.changed[0].after.notes, "Private note");
  assert.equal(preview.physicalCopiesMoved, 0);
  assert.equal(initial.suggestions.find(pair => pair.add === "Engine")?.supply.quote, null);
  assert.deepEqual((await alternatives({ essentialRoles: ["manaOutlet"] })).suggestions.map(pair => pair.add), ["Engine"]);
  assert((await alternatives({ essentialRoles: ["manaOutlet"], budgetUsd: 3 })).noChange);
  assert((await alternatives({ mode: "budget" })).noChange);
  const theme = await findSynergyCandidates(tx, user, synergyCandidatesInput.parse({ deckId, theme: "Wizard", goal: "draw" }));
  assert.equal(theme.suggestions[0].add, "Scholar");
  assert.equal((await improve({ priority: "efficiency" })).suggestions[0].add, "Insight");
  const selected = [{ rowId: rowId(slowA), cardId: fast.id }, { rowId: rowId(slowB), cardId: wizard.id }];
  const packageReview = await improve({ selected });
  assert.equal(packageReview.preview?.edits.length, 2);
  assert.equal(packageReview.preview?.totalAddedUsd, 4.2);
  assert.equal(packageReview.preview?.deckSizeDelta, 0);
  assert.equal(packageReview.preview?.manaValueDelta, -8);
  assert.equal(packageReview.preview?.after.advisory.gameChangers?.length, 1);
  assert.equal(packageReview.preview?.stock.length, 2);
  assert.equal(packageReview.preview?.roles.find(group => group.role === "draw")?.delta, 0);
  assert((await improve({ selected, budgetUsd: 4 })).noChange);
  assert.equal((await improve({ selected: selected.slice(0, 1), budgetUsd: 4 })).preview?.totalAddedUsd, 2.1);
  await set({ budgetUsd: 200 });
  assert((await improve({ selected, budgetUsd: 250 })).noChange);
  await set({ budgetUsd: 220 });
  assert.equal((await improve({ selected })).preview?.resultingDeckUsd, 212.1);
  await set({ lockedRowIds: [rowId(slowA)], budgetUsd: 220, ownedOnly: true });
  assert((await improve({ selected: selected.slice(0, 1) })).noChange);
  assert((await alternatives({ mode: "trade" })).noChange);
  await assert.rejects(improve({ strategyRevision: before.strategyRevision }), /changed/);
  await set({ excludedStrategies: ["sacrifice"] });
  assert((await alternatives()).noChange);
  await set({ excludedStrategies: ["intent too unclear to classify"] });
  assert.match((await improve()).noChange!, /Cannot verify/);
  await set({ excludedCardIds: [seer.id], budgetUsd: 1 });
  assert((await alternatives({ budgetUsd: 100 })).noChange);
  await set({});
  const offer = await tx.trade.create({ data: {
    proposerPlayerId: me, receiverPlayerId: peer, status: "PROPOSED",
    lines: { create: { inventoryItemId: seerStock.id, quantity: 1, side: "PROPOSER", snapshotJson: {} } },
  } });
  const stale = await alternatives({ selected: [{ rowId: rowId(altar), cardId: seer.id }] });
  assert.equal(stale.preview, null);
  assert(stale.noChange);
  const catalog = { candidateCardIds: [seer.id], includeUnowned: true };
  assert((await alternatives({ candidateCardIds: [seer.id] })).noChange);
  assert((await alternatives({ ...catalog, selected: [scry.selection] })).noChange);
  const unowned = (await alternatives(catalog)).suggestions[0];
  assert.equal(unowned.supply.source, "catalog");
  assert.equal(unowned.supply.usable, 0);
  assert((await alternatives({ ...catalog, selected: [unowned.selection] })).preview);
  assert.equal(await tx.trade.count({ where: { proposerPlayerId: me } }), 1);
  assert.equal(await tx.tradeLine.count({ where: { tradeId: offer.id } }), 1);
  const publicBox = await tx.inventoryLocation.create({ data: {
    ownerPlayerId: peer, name: "Hidden supplier location", normalizedName: "supplier", type: "Box", visibility: "PUBLIC",
  } });
  await stock(seer, publicBox.id, peer);
  await tx.wishlistItem.create({ data: { ownerUserId: me, cardId: seer.id, quantity: 1 } });
  const trade = await alternatives({ mode: "trade" });
  assert.equal(trade.suggestions[0].supply.source, "trade");
  assert.equal(trade.suggestions[0].supply.member, peer);
  assert(!JSON.stringify(trade).includes(publicBox.name));
  await tx.inventoryLocation.update({ where: { id: publicBox.id }, data: { visibility: "PRIVATE" } });
  assert((await alternatives({ mode: "trade" })).noChange);
  assert.equal((await tx.deck.findUniqueOrThrow({ where: { id: deckId } })).bracket, 3);
  assert.deepEqual(await tx.deckCard.findMany({ where: { deckId }, orderBy: { id: "asc" } }),
    deck.cards.sort((a, b) => a.id.localeCompare(b.id)));
  assert.equal((await tx.inventoryItem.findUniqueOrThrow({ where: { id: seerStock.id } })).quantity, 1);
  await tx.deck.update({ where: { id: deckId }, data: { visibility: "PRIVATE" } });
  await assert.rejects(getDeckAnalysisContext(tx, other, context), /unavailable/);

  const type = await tx.locationType.create({ data: { name: "Season", normalizedName: "season" } });
  const league = await tx.commanderLeague.create({ data: {
    createdByUserId: me, name: "Sealed", slug: randomUUID(), year: 2026, seasonLocationTypeId: type.id,
    members: { create: { userId: me } }, rounds: { create: {
      monthNumber: 2, name: "February", startDate: new Date("2026-02-01"), endDate: new Date("2026-02-28"),
    } },
  }, include: { members: true, rounds: true } });
  const leagueId = league.id, memberId = league.members[0].id;
  const leagueBox = await tx.inventoryLocation.create({ data: {
    ownerPlayerId: me, name: "Season", normalizedName: "season", type: type.name,
  } });
  const leagueDeck = await tx.deck.create({ data: {
    ownerUserId: me, name: "February", visibility: "PUBLIC", format: "COMMANDER",
    cards: { create: [{ ...row(leader), section: "COMMANDER" }, row(land, 98), row(altar)] },
  }, include: { cards: true } });
  await tx.commanderLeagueDeck.create({ data: { leagueId, memberId, archiveDeckId: leagueDeck.id,
    name: "Round", roundId: league.rounds[0].id } });
  for (const [gameMonth, cards] of [[2, [leader, altar]], [3, [seer]]] as const) {
    const opening = await tx.leagueOpening.create({ data: {
      leagueId, memberId, gameMonth, openingMonth: gameMonth - 1, createdByUserId: me, submittedAt: new Date(),
      draft: { secret: "Unopened fixture contents" },
    } });
    for (const c of cards) {
      const item = await stock(c, leagueBox.id);
      await tx.leagueOpeningCopy.create({ data: { leagueId, inventoryItemId: item.id, openingId: opening.id, originalCardId: c.id } });
    }
  }
  const season = await review({ deckId: leagueDeck.id, edits: [{
    type: "set", rowId: leagueDeck.cards.find(r => r.cardId === altar.id)!.id, cardId: seer.id,
  }] });
  assert.equal(season.before.league?.status, "covered");
  assert.equal(season.after?.league?.status, "unverifiedPool");
  assert.equal(season.after?.league?.findings[0].card, seer.name);
  assert(!JSON.stringify(season).includes("Unopened"));
  await assert.rejects(getDeckLegality(tx, other, { deckId: leagueDeck.id }), /unavailable/);
  await tx.commanderLeagueMember.update({ where: { id: memberId }, data: { active: false } });
  await assert.rejects(review({ deckId: leagueDeck.id }), /unavailable/);
}

async function main() {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.pathname, "/acquisition_strategy");
  const db = new PrismaClient();
  const rollback = new Error("Fixtures complete.");
  try {
    await db.$transaction(async tx => {
      await verify(tx);
      throw rollback;
    }, { isolationLevel: "RepeatableRead", timeout: 60_000 });
  } catch (error) {
    if (error !== rollback) throw error;
    console.log("Strategy handlers, supply, privacy, package and league checks passed. Fixtures rolled back.");
  } finally {
    await db.$disconnect();
  }
}
void main();
