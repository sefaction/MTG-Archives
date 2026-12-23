import { z } from "zod";
import { normalizeCardName } from "./card-face-name";
import { id, playablePaper, type Member, type Tx } from "./connector-availability-stock";
import type { planEdit } from "./connector-deck-plan-rows";
import { readDeckProxies } from "./connector-deck-settings";
import { MemberInputError } from "./connector-input-error";
import { deckRowStock } from "./deck-committed-printings";
import {
  type Card, type Row, type StrategyDeck, commander, deckFields, faces, key, mana, played, quantity, readStrategyDeck, variant,
} from "./connector-strategy-data";
import { colorCheck, commandColors, copyLimit, legality } from "./connector-strategy-format";
import { assess, bracketGuidance, gameChangerLookup, readRules, roundLots } from "./connector-strategy-legality";
import { type Role, classify, coverage, evidenceFor, role, sacrificeType, theme } from "./connector-strategy-roles";
import { type Option, choices, planBudget, supplyFields, usd } from "./connector-strategy-supply";

const pair = z.object({
  rowId: id, cardId: id, source: z.enum(["owned", "catalog", "trade"]).optional(),
}).strict();
const shared = {
  ...deckFields, ...supplyFields, theme: theme.optional(),
  essentialRoles: z.array(role).max(role.options.length).optional().describe("Every addition must have all these roles."),
  limit: z.number().int().min(1).max(20).default(5),
  selected: z.array(pair).min(1).max(8).optional().describe("Recheck a subset using the same filters. One cut and one new card name per pair."),
};
export const functionalAlternativesInput = z.object({
  ...shared, rowId: id.describe("Mainboard row to replace by one copy. Use find_proxy_replacements for the same card."),
}).strict();
export const synergyCandidatesInput = z.object({ ...shared, theme, goal: role.optional() }).strict();
export const upgradeCandidatesInput = z.object({
  ...shared, goal: role.describe("Role the player explicitly wants to improve."),
  priority: z.enum(["theme", "efficiency"]).optional(),
}).strict();
type Input = z.infer<typeof functionalAlternativesInput> | z.infer<typeof synergyCandidatesInput> | z.infer<typeof upgradeCandidatesInput>;

function conflicts(card: Card, theme?: string) {
  if (!theme) return null;
  const text = [card.oracleText, ...faces(card).map(face => face.oracleText)].join("\n");
  return text.split(/[.\n]/).find(line => line.toLowerCase().includes(theme.toLowerCase()) &&
    /\b(?:can't|cannot|lose all abilities|instead|don't)\b/i.test(line)) ?? null;
}

const exclusions: Record<string, Role[]> = {
  "extra turns": ["extraTurn"], tutors: ["tutor"], sacrifice: ["sacrificeOutlet", "deathPayoff"],
  aristocrats: ["sacrificeOutlet", "deathPayoff"], "board wipes": ["wipe"],
};
function blockedRoles(excluded: string[]) {
  const blocked = new Set<Role>();
  const unknown = [];
  for (const label of excluded) {
    const normalized = label.trim().toLowerCase();
    const match = role.options.find(r => r.toLowerCase() === normalized);
    const list = match ? [match] : Object.hasOwn(exclusions, normalized) ? exclusions[normalized] : null;
    if (list) list.forEach(r => blocked.add(r));
    else unknown.push(label);
  }
  return { blocked, unknown };
}

function editsFor(cut: Row, option: Option): z.infer<typeof planEdit>[] {
  const cardId = option.card.id;
  const requestedFinish = option.source === "catalog" ? null : option.finish as "NONFOIL" | "FOIL" | "ETCHED";
  // A singleton replacement keeps its row and notes in the actual plan preview.
  if (cut.quantity === 1) return [{ type: "set" as const, rowId: cut.id, cardId, requestedFinish }];
  return [
    { type: "set" as const, rowId: cut.id, quantity: cut.quantity - 1 },
    { type: "add" as const, section: "MAINBOARD" as const, cardId, quantity: 1, requestedFinish },
  ];
}

function effects(rows: Row[], after: Row[], term?: string) {
  const summarize = (list: Row[]) => coverage(classify(list.filter(played), term));
  const oldRoles = summarize(rows);
  const newRoles = summarize(after);
  const beforeMana = mana(rows);
  const afterMana = mana(after);
  return {
    deckSizeDelta: quantity(after.filter(played)) - quantity(rows.filter(played)),
    manaValueDelta: beforeMana.curve.unresolvedQuantity || afterMana.curve.unresolvedQuantity ? null :
      afterMana.curve.totalManaValue - beforeMana.curve.totalManaValue,
    mana: { before: beforeMana, after: afterMana },
    roles: oldRoles.map((group, i) => ({
      role: group.role, before: group.copies, after: newRoles[i].copies, delta: newRoles[i].copies - group.copies,
      distinctBefore: group.distinctNames, distinctAfter: newRoles[i].distinctNames,
    })),
  };
}

function copiesByName(deck: StrategyDeck) {
  const counts = new Map<string, number>();
  const limits = new Map<string, number>();
  for (const row of deck.rows) {
    if (!played(row) && (row.section !== "SIDEBOARD" || deck.format === "COMMANDER")) continue;
    const keys = [key(row)];
    const oracle = row.card?.oracleId ?? row.oracleId;
    if (oracle) keys.push("oracle:" + oracle);
    for (const name of keys) {
      counts.set(name, (counts.get(name) ?? 0) + row.quantity);
      if (row.card) limits.set(name, Math.min(limits.get(name) ?? Infinity, copyLimit(row.card, deck.format)));
    }
  }
  return (card: Card) => {
    const keys = [normalizeCardName(card.name)];
    if (card.oracleId) keys.push("oracle:" + card.oracleId);
    return keys.some(name => (counts.get(name) ?? 0) >= Math.min(copyLimit(card, deck.format), limits.get(name) ?? Infinity));
  };
}

async function recommend(tx: Tx, user: Member, input: Input) {
  const deck = await readStrategyDeck(tx, user, input, true);
  const { deckId, strategyRevision, settings, rows, format } = deck;
  const functional = "rowId" in input;
  const focus = functional ? null : input.goal ?? "synergy";
  const themeFirst = !functional && (!("priority" in input) || input.priority !== "efficiency") && !!input.theme;
  const ownedOnly = !!(deck.league || settings?.ownedOnly || input.mode === "owned");
  const budget = Math.min(input.budgetUsd ?? Infinity, settings?.budgetUsd ?? Infinity);
  const { blocked, unknown } = blockedRoles(settings?.excludedStrategies ?? []);
  const required = input.essentialRoles ?? [];
  const needsFreeMana = required.includes("freeSacrificeOutlet") && required.includes("manaOutlet");
  const filters = {
    mode: input.mode, ownedOnly, budgetUsd: input.budgetUsd ?? null, deckBudgetUsd: settings?.budgetUsd, focus, theme: input.theme,
    themeFirst, includeUnowned: input.includeUnowned, essentialRoles: required, goals: settings?.goals, targetBracket: settings?.targetBracket,
    excludedStrategies: settings?.excludedStrategies,
  };
  const excluded: Record<string, number> = {};
  const skip = (message: string) => { excluded[message] = (excluded[message] ?? 0) + 1; };
  const header = { deckId, strategyRevision, filters, excluded,
    policy: "Suggestions are independent. Preview covers only the selected pairs or the top pair. Rerun with selected and the same filters for a fresh review. The request budget covers additions, including owned copies. The saved deck budget also covers remaining rows. No decks, inventory, purchases or trades changed.",
    scope: input.mode === "trade" ? "Current public wishlist matches only" : ownedOnly || !input.includeUnowned ?
      "Usable owned stock only" : "Supplied catalog printing IDs and matching stock",
  };
  const none = (reason: string) => ({ ...header, noChange: reason, suggestions: [], preview: null });
  if (deck.reserved) return none("Deck is reserved for trade.");
  if (unknown.length) return none("Cannot verify these excluded strategies from card text: " + unknown.join(", "));
  if (ownedOnly && input.mode === "trade") return none("Trade mode conflicts with owned-only or league rules.");
  if (input.includeUnowned && (ownedOnly || input.mode === "trade" || !input.candidateCardIds))
    return none("Unowned catalog comparisons require candidateCardIds and conflict with trade, owned-only or league restrictions.");
  if (input.mode === "budget" && !Number.isFinite(budget)) return none("Supply a USD budget.");
  if ("priority" in input && input.priority === "theme" && !input.theme) return none("Provide the theme to protect.");
  if (format === "CASUAL" || format === "OTHER") return none("No format rules available. Candidate legality cannot be established.");
  if (!user.playerId) return none("Link an inventory owner before checking stock.");
  if (input.selected) {
    if (new Set(input.selected.map(p => p.rowId)).size !== input.selected.length ||
      new Set(input.selected.map(p => p.cardId)).size !== input.selected.length ||
      (functional && input.selected.some(p => p.rowId !== input.rowId)))
      throw new MemberInputError("Select each cut and addition once, using the requested row.");
  }
  const playedRows = rows.filter(played);
  const colors = commandColors(playedRows);
  if (format === "COMMANDER" && !colors) return none("Commander identity is missing.");
  const lots = await roundLots(tx, user, deck);
  const remainingStock = new Map<string, number>();
  for (const lot of lots) {
    const quantity = lot.usable + (lot.deckId === deckId ? lot.committed : 0);
    remainingStock.set(lot.cardId, (remainingStock.get(lot.cardId) ?? 0) + quantity);
  }
  for (const row of rows) if (row.cardId)
    remainingStock.set(row.cardId, (remainingStock.get(row.cardId) ?? 0) - row.quantity);
  const proxies = deck.league ? new Map<string, number>() : await readDeckProxies(tx, user.id, [deckId]);
  const committed = new Map(deckRowStock(rows, lots.filter(lot => lot.deckId === deckId)).plans.map(row => [row.rowId, row.committed]));
  const classified = classify(playedRows, input.theme);
  const counts = coverage(classified);
  const scarce = new Set(counts.filter(group => group.distinctNames === 1).map(group => group.role));
  const selected = new Map(input.selected?.map(p => [p.cardId, p]));
  const cuts = playedRows.flatMap((row, i) => {
    if (functional && row.id !== input.rowId || input.selected && !input.selected.some(p => p.rowId === row.id)) return [];
    if (commander(row) || settings?.lockedRowIds.includes(row.id)) { skip("Commander or locked row"); return []; }
    if (!row.card || row.card.manaValue === null || !row.card.typeLine || /\bland\b/i.test(row.card.typeLine)) {
      skip("Land or insufficient cut evidence"); return [];
    }
    if ((committed.get(row.id) ?? 0) >= row.quantity) { skip("Fully committed row"); return []; }
    const card = classified[i];
    const roles = card.roles.map(hit => hit.role);
    const conflict = conflicts(row.card, input.theme);
    if (!roles.length && !conflict) { skip("No evidence for a cut"); return []; }
    const cost = sacrificeType(card.roles.find(hit => hit.role === "sacrificeOutlet")?.evidence);
    return [{ row, card, roles, conflict, cost, mv: row.card.manaValue }];
  });
  if (!cuts.length) return none("No supported, unlocked mainboard cut. Check row, evidence, commitments and preferences.");
  const options = await choices(tx, user, lots, input, ownedOnly);
  const deckBudget = await planBudget(tx, rows, settings?.budgetUsd ?? null);
  const rules = await readRules(tx);
  const atLimit = copiesByName(deck);
  const gameChanger = gameChangerLookup(rules);
  const guidance = bracketGuidance(rules, settings?.targetBracket);
  const pairs = [];
  type Ranked = { score: number; cardId: string; rowId: string; supply: Pick<Option, "quote"> };
  const price = (pair: Ranked) => pair.supply.quote?.currency === "USD" ? pair.supply.quote.amount : Infinity;
  const compare = (a: Ranked, b: Ranked) => (input.mode === "budget" ? price(a) - price(b) : 0) || b.score - a.score ||
    price(a) - price(b) || a.cardId.localeCompare(b.cardId) || a.rowId.localeCompare(b.rowId);
  const keep = input.selected?.length ?? input.limit;
  const efficiency = input.mode === "upgrade" || ("priority" in input && input.priority === "efficiency");
  for (const option of options) {
    const { card, ...supply } = option;
    if (input.selected) {
      const requested = selected.get(card.id);
      if (!requested) continue;
      if (supply.source !== (requested.source ?? (input.mode === "trade" ? "trade" : "owned"))) {
        skip("Selected supply changed"); continue;
      }
    }
    const status = legality(card, format);
    if (!Array.isArray(card.games) || !playablePaper(card) || status !== "legal" && status !== "restricted" ||
        format === "COMMANDER" && !colorCheck(card, colors)) { skip("Illegal or unverified printing, format or color identity"); continue; }
    if (supply.source === "owned" && (remainingStock.get(card.id) ?? 0) <= 0) {
      skip("Copies already needed by this list"); continue;
    }
    if (atLimit(card)) { skip("Copy limit reached"); continue; }
    if (settings?.excludedCardIds.includes(card.id)) { skip("Excluded printing"); continue; }
    if (card.manaValue === null || !card.typeLine || /\bland\b/i.test(card.typeLine)) { skip("Missing mana or land"); continue; }
    if (usd(option) > budget) { skip("Over budget or missing USD quote"); continue; }
    const hits = evidenceFor(card, input.theme);
    const roles = [...hits.keys()];
    if (blocked.size && !card.oracleText && !faces(card).some(side => side.oracleText)) {
      skip("Missing text for exclusion check"); continue;
    }
    if (roles.some(r => blocked.has(r)) || conflicts(card, input.theme)) { skip("Excluded strategy or theme conflict"); continue; }
    if (required.some(r => !hits.has(r)) || needsFreeMana && !hits.has("freeManaOutlet") ||
        focus && !hits.has(focus) || themeFirst && !hits.has("synergy")) {
      skip("Required role or theme missing"); continue;
    }
    const name = normalizeCardName(card.name);
    const changer = gameChanger(card.name, card.oracleId);
    if (changer && /^no game changers\b/i.test(guidance ?? "")) {
      skip("Game Changer conflicts with installed target guidance"); continue;
    }
    let matched = false;
    for (const cut of cuts) {
      if (input.selected && selected.get(card.id)?.rowId !== cut.row.id) continue;
      if (!input.selected && deckBudget && !deckBudget.permits(cut.row, usd(option))) {
        skip("Resulting deck exceeds saved budget or lacks quotes"); continue;
      }
      if (key(cut.row) === name || card.oracleId && card.oracleId === cut.row.card?.oracleId) continue;
      const preserved = cut.roles.filter(r => hits.has(r));
      const lost = cut.roles.filter(r => !hits.has(r));
      const gained = roles.filter(r => !cut.roles.includes(r));
      const delta = card.manaValue - cut.mv;
      if (functional && !preserved.some(r => r !== "synergy")) continue;
      if (functional && cut.roles.includes("sacrificeOutlet")) {
        const replacement = sacrificeType(hits.get("sacrificeOutlet")?.evidence);
        if (!replacement || replacement !== cut.cost && replacement !== "permanent") continue;
      }
      if (!functional && lost.some(r => scarce.has(r) && !(cut.conflict && r === "synergy"))) continue;
      if (focus && !cut.conflict && !gained.includes(focus) && delta >= 0) continue;
      if (input.mode === "upgrade" && delta >= 0 && !gained.length) continue;
      const score = 5 * preserved.length - 3 * lost.length + 3 * gained.length +
        (hits.has("synergy") ? (themeFirst ? 8 : 2) : 0) + (cut.conflict ? 6 : 0) +
        (supply.source === "owned" ? 2 : 0) - delta * (efficiency ? 3 : 1);
      const selection = { rowId: cut.row.id, cardId: card.id, source: supply.source };
      matched = true;
      // Retain at most one result page, even for large collections.
      if (pairs.length === keep && compare({ ...selection, score, supply }, pairs[keep - 1]) >= 0) continue;
      const reason = cut.conflict ? "Possible conflict with the theme: " + cut.conflict :
        functional ? "Shared effects: " + preserved.join(", ") :
        focus && gained.includes(focus) ? "Adds " + focus + " while retaining other single-source roles." :
        "Lower mana value while retaining other single-source roles.";
      pairs.push({
        selection, score, rowId: cut.row.id, cardId: card.id, cut: cut.card.name, add: card.name, amount: 1,
        reason, preserved, lost, gained, manaValueDelta: delta, legality: status,
        printing: { setCode: card.setCode, collectorNumber: card.collectorNumber },
        quoteNote: supply.quote ? null : "No usable quote for this printing and finish.",
        gameChanger: rules?.gameChangers.length ? changer : null, supply,
        cutEvidence: cut.card.roles, addEvidence: [...hits.values()],
        review: proxies.get(cut.row.id) ? "Review and clear the proxy mark separately before an edit." : null,
        edits: editsFor(cut.row, option),
      });
      pairs.sort(compare);
      if (pairs.length > keep) pairs.pop();
    }
    if (!matched) skip("No compatible cut or measurable improvement");
  }
  if (input.selected && pairs.length !== input.selected.length)
    return none("A selected pair is no longer eligible. Recheck stock, deck and constraints. No partial package was substituted.");
  if (!pairs.length) return none("No supported swap in this search. Check constraints, quotes and supply.");
  const packagePairs = input.selected ? pairs : pairs.slice(0, 1);
  const total = packagePairs.reduce((sum, pair) => sum + Math.round(price(pair) * 1_000_000), 0) / 1_000_000;
  if (total > budget) return none("The selected additions exceed the total budget or lack a USD quote.");
  const additions = packagePairs.map(pair => options.find(option => option.card.id === pair.cardId)!.card);
  if (new Set(additions.map(card => normalizeCardName(card.name))).size !== additions.length ||
    new Set(additions.map(card => card.oracleId || card.id)).size !== additions.length)
    return none("Select only one printing of each new card in a package.");
  const edits = packagePairs.flatMap(pair => pair.edits);
  const after = variant(rows, edits, additions);
  const resultingBudget = await planBudget(tx, after, settings?.budgetUsd ?? null);
  if (resultingBudget && (resultingBudget.unknownCopies || resultingBudget.knownUsd > resultingBudget.cap))
    return none("The resulting deck exceeds its saved budget or has incomplete USD pricing.");
  const beforeReview = assess(deck, rows, rules, lots);
  const afterReview = assess(deck, after, rules, lots);
  if (afterReview.league && afterReview.league.status !== "covered")
    return none("The package lacks enough verified league stock for this round.");
  const changes = effects(rows, after, input.theme);
  if (!functional && changes.roles.some(group => group.before && !group.after))
    return none("The full package would eliminate a detected role. Select fewer changes.");
  return {
    ...header, noChange: null, suggestions: pairs,
    preview: {
      edits, ...changes, resultingDeckUsd: resultingBudget?.knownUsd ?? null, totalAddedUsd: Number.isFinite(total) ? total : null,
      stock: packagePairs.map(({ cardId, supply }) => ({ cardId, source: supply.source, usableBefore: supply.usable,
        usableAfterPull: supply.source === "catalog" ? null : supply.usable - 1 })),
      before: beforeReview, after: afterReview,
      next: deck.league ? "Review league changes on the league page." :
        "Inspect the current deck plan for its sourceRevision, then request a separate edit preview. Resolve proxy marks and commitments first.",
    },
  };
}

export function findFunctionalAlternatives(tx: Tx, user: Member, input: z.infer<typeof functionalAlternativesInput>) {
  return recommend(tx, user, input);
}
export function findSynergyCandidates(tx: Tx, user: Member, input: z.infer<typeof synergyCandidatesInput>) {
  return recommend(tx, user, input);
}
export function findUpgradeCandidates(tx: Tx, user: Member, input: z.infer<typeof upgradeCandidatesInput>) {
  return recommend(tx, user, input);
}
