import { z } from "zod";
import { normalizeCardName } from "./card-face-name";
import { isBasicLandCard } from "./card-types";
import { type AvailableLot, type Member, type Tx, readAvailability } from "./connector-availability-stock";
import { planEdit } from "./connector-deck-plan-rows";
import { type Row, type StrategyDeck, cardSelect, commander, deckFields, digest, key, played, readStrategyDeck, record, variant } from "./connector-strategy-data";
import { formatCheck } from "./connector-strategy-format";
import { classify, type Role } from "./connector-strategy-roles";

export const deckLegalityInput = z.object({
  ...deckFields, edits: z.array(planEdit).min(1).max(250).optional().describe("Hypothetical deck plan edits. Never applied."),
}).strict();

export async function readRules(tx: Tx) {
  return tx.commanderBracketRuleSet.findFirst({
    where: { isActive: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, version: true, sourceUrl: true, rulesJson: true,
      gameChangers: { select: { cardName: true, oracleId: true } } },
  });
}
export type Rules = Awaited<ReturnType<typeof readRules>>;
export function gameChangerLookup(rules: Rules) {
  const names = new Set(rules?.gameChangers.map(item => normalizeCardName(item.cardName)));
  const ids = new Set(rules?.gameChangers.flatMap(item => item.oracleId ? [item.oracleId] : []));
  return (name: string, oracleId: string | null) =>
    !!oracleId && ids.has(oracleId) || names.has(normalizeCardName(name));
}

export function bracketGuidance(rules: Rules, target?: number | null) {
  const policy = record(record(rules?.rulesJson).gameChangerPolicy);
  const guidance = target && policy["bracket" + target];
  return typeof guidance === "string" && guidance.trim() ? guidance : null;
}

// Season stock is only evidence for a particular game month when a submitted
// opening and any subsequent trade support it. Never read draft contents.
export async function roundLots(tx: Tx, user: Member, deck: StrategyDeck) {
  const league = deck.league;
  const lots = await readAvailability(tx, user, { leagueId: league?.leagueId });
  if (!league || !user.playerId) return lots;
  const month = league.round.monthNumber;
  const later = { acceptedAt: { not: null }, cancelledAt: null, month: { gt: month } };
  const copies = await tx.leagueOpeningCopy.findMany({
    where: {
      leagueId: league.leagueId, inventoryItem: { currentOwnerId: user.playerId, quantity: { gt: 0 } },
      opening: { leagueId: league.leagueId, submittedAt: { not: null }, gameMonth: { lte: month } },
      offers: { none: later }, requests: { none: later },
    },
    select: { inventoryItemId: true },
  });
  const eligible = new Set(copies.map(copy => copy.inventoryItemId));
  return lots.filter(lot => eligible.has(lot.id));
}

export function leagueCheck(deck: StrategyDeck, rows: Row[], eligible: AvailableLot[] | null) {
  if (!deck.league) return null;
  const { id: roundId, monthNumber } = deck.league.round;
  const stock = new Map<string, number>();
  for (const lot of eligible ?? []) {
    const name = normalizeCardName(lot.card.name);
    stock.set(name, (stock.get(name) ?? 0) + lot.usable);
  }
  const findings = [];
  for (const row of rows.filter(played)) {
    if (isBasicLandCard(row.card)) continue;
    const remaining = stock.get(key(row)) ?? 0;
    if (remaining < row.quantity || !row.card)
      findings.push({ rowId: row.id, card: row.cardName, shortfall: eligible && row.card ? row.quantity - remaining : null,
        reason: !eligible || !row.card ? "Missing owner or printing evidence." :
          "Insufficient usable copies verified for this round. Outside pool, held, later or undated stock cannot be used in this preview." });
    stock.set(key(row), Math.max(0, remaining - row.quantity));
  }
  return {
    roundId, monthNumber, findings, status: !eligible ? "unknown" : findings.length ? "unverifiedPool" : "covered",
    basis: "Active member's linked season stock by card name. Basic lands exempt. Only submitted openings through this game month, excluding later trades. Current availability cannot prove historical ownership or eligibility of undated stock.",
  };
}

export function advisory(deck: StrategyDeck, rows: Row[], rules: Rules) {
  const cards = classify(rows.filter(played));
  const target = deck.settings?.targetBracket ?? null;
  const byRole = (role: Role) => cards.filter(row => row.roles.some(hit => hit.role === role));
  const outlet = byRole("freeSacrificeOutlet")[0];
  const payoff = byRole("deathPayoff").find(row => row.identity !== outlet?.identity);
  const fuel = [...byRole("tokens"), ...byRole("recursion")].find(row =>
    row.identity !== outlet?.identity && row.identity !== payoff?.identity);
  const excluded = deck.settings?.excludedStrategies ?? [];
  const lines = outlet && payoff ? [{
    interaction: "Sacrifice and death payoff",
    pieces: [outlet, payoff, ...(fuel ? [fuel] : [])].map(row => ({ rowId: row.rowId, name: row.name, evidence: row.roles })),
    setup: "Control the outlet and payoff. Supply a permanent the outlet can sacrifice, check the trigger and replenish the cost.",
    assumptions: "Check types, timing, replacement effects and repeatability. Neither a loop nor a win is established.",
    fuelCandidate: fuel?.name ?? null,
    possibleConflicts: excluded.filter(s => /sacrif|death|combo|aristocrat|infinite/i.test(s)),
  }] : [];
  const gain = byRole("lifeLossToGain")[0];
  const drain = byRole("lifeGainToLoss").find(row => row.identity !== gain?.identity);
  if (gain && drain) lines.push({
    interaction: "Life gain and opponent life loss",
    pieces: [gain, drain].map(row => ({ rowId: row.rowId, name: row.name, evidence: row.roles })),
    setup: "Have both triggered abilities active. Start with life gain or an opponent losing life. Each effect may trigger the other.",
    assumptions: "Check targets, prevention, replacement effects, intervening responses and when triggers resolve. A win is not guaranteed.",
    fuelCandidate: null, possibleConflicts: excluded.filter(s => /life|drain|combo|loop|infinite/i.test(s)),
  });
  const gameChanger = gameChangerLookup(rules);
  const gameChangers = rows.filter(row => played(row) && gameChanger(row.card?.name ?? row.cardName,
    row.card?.oracleId ?? row.oracleId)).map(row => ({
      rowId: row.id, name: row.cardName, quantity: row.quantity, commander: commander(row),
    }));
  const drivers = cards.flatMap(card => card.roles.filter(hit => ["extraTurn", "tutor"].includes(hit.role))
    .map(hit => ({ rowId: card.rowId, name: card.name, ...hit })));
  return {
    assignedBracket: deck.bracket, targetBracket: target, goals: deck.settings?.goals,
    intentReview: excluded.length ? { excluded, advice: "Check other interactions against these exclusions separately." } : null,
    guidance: bracketGuidance(rules, target),
    rules: rules && { id: rules.id, version: rules.version, sourceUrl: rules.sourceUrl },
    gameChangers: rules?.gameChangers.length ? gameChangers : null, drivers, potentialCombos: lines,
    limits: "Advisory only. Null Game Changers means no installed list. Only text-based tutor, extra-turn, sacrifice and reciprocal life triggers are screened. Other combos, speed, intent and bracket fit require review.",
  };
}

export function assess(deck: StrategyDeck, rows: Row[], rules: Rules, lots: AvailableLot[] | null) {
  return {
    catalogRevision: digest(rows.map(row => [row.id, row.card])),
    format: formatCheck(rows, deck.format), league: leagueCheck(deck, rows, lots),
    advisory: advisory(deck, rows, rules),
  };
}

export async function getDeckLegality(tx: Tx, user: Member, input: z.infer<typeof deckLegalityInput>) {
  const deck = await readStrategyDeck(tx, user, input, true);
  const rules = await readRules(tx);
  const lots = deck.league && user.playerId ? await roundLots(tx, user, deck) : null;
  const edits = input.edits ?? [];
  const ids = edits.flatMap(edit => edit.type !== "remove" && edit.cardId ? [edit.cardId] : []);
  const cards = ids.length ? await tx.card.findMany({ where: { id: { in: ids } }, select: cardSelect }) : [];
  const after = edits.length ? variant(deck.rows, edits, cards) : null;
  return {
    deckId: deck.deckId, strategyRevision: deck.strategyRevision,
    before: assess(deck, deck.rows, rules, lots), after: after && assess(deck, after, rules, lots),
    scope: "Hypothetical list only. Deck permissions, commitments, locks and editing requirements are separate.",
  };
}
