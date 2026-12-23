import { setImmediate } from "node:timers/promises";
import type { PlanRow } from "./connector-deck-plan-rows";
import {
  lineRequirements, matchedSymbols, modelCard, validateList,
  type Cost, type ModelCard, type Printing, type Scenario, type Source,
} from "./connector-simulation-cards";
import { openingHandOdds } from "./connector-sample-hands";
import {
  createSampleHandState, keepSampleHand, mulliganSampleHand, type SimulatedDeckCard,
} from "./sample-hands";

export const simulationModel = "land-drops-v1";
export const assumptions = {
  schedule: "Sample Hands shuffle with seed:zeroBasedTrial. Mainboard sorted by printing, commanders in command zone.",
  opening: "London redraw to the land range or limit. Protect pieces where possible. Bottom excess lands above the keep range, then spare nonlands.",
  mana: "One land per turn, one mana per supported source. Prefer payment now, then needed colors and early tapped lands. No ramp or floating mana.",
  spells: "Hold required printings. Test their combined front-face printed costs on one turn. No earlier casts, commander tax, discounts, extra costs, targeting or timing checks.",
  effects: "Only simple land mana and optional unconditional direct damage are modeled. Other spell and permanent effects are ignored.",
  interaction: "One unopposed opponent. No responses, prevention, life changes or combat. Modeled lethal is a scenario result, never an observed game win.",
  uncertainty: "All completed trials count. Bounds allow unknowns to fail or succeed. Wilson 95% intervals cover sampling error only, conditional on this model.",
};

type Tally = { successes: number; unknown: number };
const tally = (): Tally => ({ successes: 0, unknown: 0 });
function count(t: Tally, result: boolean | null) {
  if (result === null) t.unknown++;
  else if (result) t.successes++;
}

export function interval(hits: number, n: number, z = 1.96) {
  const p = hits / n;
  const center = p + z * z / (2 * n);
  const radius = z * Math.sqrt((p * (1 - p) + z * z / (4 * n)) / n);
  const scale = 1 + z * z / n;
  return [hits === 0 ? 0 : (center - radius) / scale, hits === n ? 1 : (center + radius) / scale];
}

function metric(t: Tally, n: number) {
  const upper = t.successes + t.unknown;
  return { ...t, failures: n - upper, minimumRate: n ? t.successes / n : null, maximumRate: n ? upper / n : null,
    confidence95: n ? [interval(t.successes, n)[0], interval(upper, n)[1]] : null };
}
export type Metric = ReturnType<typeof metric>;

function chooseLand(hand: ModelCard[], sources: Source[], cost: Cost | null, remaining: Map<string, number>) {
  let best = -1, score = -1;
  for (let i = 0; i < hand.length; i++) {
    const { source, cardId } = hand[i];
    if (!source || (cardId && (remaining.get(cardId) ?? -1) >= 0)) continue;
    const next = [...sources, source];
    const matches = cost ? matchedSymbols(next, cost.symbols) : 0;
    const payable = cost && !source.tapped && next.length >= cost.total && matches === cost.symbols.length;
    const value = payable ? 100 : matches * 2 + Number(source.tapped);
    if (value > score) { best = i; score = value; }
  }
  return best;
}

export function prepareSimulation(rows: PlanRow[], catalog: Printing[], scenario: Scenario) {
  validateList(rows);
  const cards = new Map(catalog.map(c => [c.id, c]));
  const entries = rows.filter(row => row.isCommander || row.section === "MAINBOARD" || row.section === "COMMANDER")
    .sort((a, b) => {
      const left = a.cardId ?? a.cardName, right = b.cardId ?? b.cardName;
      return left < right ? -1 : left > right ? 1 : 0;
    }).map(({ id, cardId, cardName, quantity, section, isCommander }) =>
      ({ id, cardId, cardName, quantity, section, isCommander, card: null }));
  const byRow = new Map(rows.map(row => [row.id, modelCard(row, row.cardId ? cards.get(row.cardId) : undefined)]));
  const lookup = (copy: SimulatedDeckCard) => byRow.get(copy.entry.id)!;
  const commandZone: ModelCard[] = [], main: ModelCard[] = [];
  const landSources: { rowId: string; colors: string; tapped: boolean }[] = [];
  const unsupported: { rowId: string; name: string; quantity: number; reason: string }[] = [];
  for (const row of entries) {
    const card = byRow.get(row.id)!;
    const command = row.section === "COMMANDER" || row.isCommander;
    for (let copy = 0; copy < row.quantity; copy++) (command ? commandZone : main).push(card);
    if (!command && card.source) landSources.push({ rowId: row.id, ...card.source });
    if (card.unknownType || (!command && card.land && !card.source))
      unsupported.push({ rowId: row.id, name: row.cardName, quantity: row.quantity,
        reason: card.unknownType ? "Missing or ambiguous type" : "Unsupported mana or entry condition" });
  }
  const target = lineRequirements(scenario, [...commandZone, ...main], commandZone);
  const exact = (includeUnknown: boolean) => openingHandOdds(entries, {
    deckId: "", atLeast: scenario.openingAtLeastLands, match: { kind: "deck_rows",
      rowIds: entries.filter(row => {
        const card = byRow.get(row.id)!;
        return card.land || (includeUnknown && card.unknownType);
      }).map(row => row.id) },
  }).minimumProbability;
  const before = tally(), kept = tally();
  const byTurn = Array.from({ length: scenario.turns }, () => ({
    available: tally(), payable: tally(), lethal: tally(), mana: 0,
  }));
  const condition = scenario.milestone.kind === "line" ? scenario.milestone.winCondition : undefined;
  const { minLands, maxLands, maxMulligans } = scenario.mulligan;
  let mulligans = 0, exhausted = 0, completed = 0;

  function trial() {
    let state = createSampleHandState(entries, scenario.seed + ":" + completed);
    let uncertainKeep = false;
    for (;;) {
      const hand = state.hand.map(lookup);
      const lands = hand.filter(c => c.land).length;
      const unknown = hand.filter(c => c.unknownType).length;
      const threshold = scenario.openingAtLeastLands;
      if (!state.mulliganCount) count(before, lands >= threshold ? true : lands + unknown >= threshold ? null : false);
      if (state.mulliganCount === maxMulligans) break;
      if (unknown && ((lands < minLands && lands + unknown >= minLands) || (lands <= maxLands && lands + unknown > maxLands)))
        uncertainKeep = true;
      if (lands >= minLands && lands <= maxLands) break;
      state = mulliganSampleHand(state);
    }
    mulligans += state.mulliganCount;
    const bottom = new Set<string>();
    let lands = state.hand.filter(copy => lookup(copy).land).length;
    const remaining = new Map(target.needed);
    for (const card of commandZone) if (card.cardId) remaining.set(card.cardId, (remaining.get(card.cardId) ?? 0) - 1);
    const protectedIds = new Set<string>();
    for (const copy of state.hand) {
      const { cardId, unknownType } = lookup(copy);
      if (state.mulliganCount && unknownType) uncertainKeep = true;
      if (cardId && (remaining.get(cardId) ?? 0) > 0) {
        protectedIds.add(copy.instanceId);
        remaining.set(cardId, remaining.get(cardId)! - 1);
      }
    }
    while (bottom.size < Math.min(state.mulliganCount, state.hand.length)) {
      const choices = state.hand.filter(copy => !bottom.has(copy.instanceId));
      const spare = choices.filter(copy => !protectedIds.has(copy.instanceId));
      const pick = spare.find(copy => lookup(copy).land === (lands > maxLands)) ?? spare[0] ?? choices[0];
      bottom.add(pick.instanceId);
      if (lookup(pick).land) lands--;
    }
    state = keepSampleHand(state, bottom);
    const hand = state.hand.map(lookup);
    const unknown = hand.filter(card => card.unknownType).length;
    count(kept, uncertainKeep ? null : lands >= scenario.openingAtLeastLands ? true
      : lands + unknown >= scenario.openingAtLeastLands ? null : false);

    const sources: Source[] = [];
    let cursor = 0, empty = false, assembled = false, paid = false, uncertainMana = false;
    for (const [index, turn] of byTurn.entries()) {
      if (!empty && (index > 0 || scenario.playOrder === "draw")) {
        const draw = state.library[cursor++];
        if (draw) hand.push(lookup(draw));
        else { exhausted++; empty = true; }
      }
      if (!empty) {
        // Negative counts are spare copies. Only those may be played as modal lands.
        const needed = new Map(target.needed);
        const pool = scenario.milestone.kind === "commander" ? commandZone : [...commandZone, ...hand];
        for (const card of pool) {
          if (card.cardId && needed.has(card.cardId)) needed.set(card.cardId, needed.get(card.cardId)! - 1);
        }
        assembled ||= [...needed.values()].every(value => value <= 0);
        uncertainMana ||= hand.some(card => card.unknownType || (card.land && !card.source));
        const pick = chooseLand(hand, sources, target.cost, needed);
        const land = pick < 0 ? null : hand.splice(pick, 1)[0].source;
        if (land && !land.tapped) sources.push(land);
        turn.mana += sources.length;
        if (assembled && !paid && target.cost && target.cost.total <= sources.length)
          paid = matchedSymbols(sources, target.cost.symbols) === target.cost.symbols.length;
        if (land?.tapped) sources.push(land);
      }
      const payment = uncertainKeep ? null : paid ? true : assembled && (!target.cost || uncertainMana) ? null : false;
      count(turn.available, uncertainKeep ? null : assembled);
      count(turn.payable, payment);
      if (condition) count(turn.lethal, payment === false ? false : target.damage === null ? null
        : target.damage < condition.opponentLife ? false : payment);
    }
    completed++;
  }

  function report(stopReason: "cancelled" | "time_limit" | null) {
    return {
      libraryCopies: main.length, commandZoneCopies: commandZone.length, landCopies: main.filter(c => c.land).length,
      completed, incomplete: scenario.trials - completed, stopReason, mulligans, trialsWithFailedDraw: exhausted,
      landSources, unsupported, target: { pieces: target.pieces, cost: target.cost, modeledDamage: target.damage, warnings: target.unsupported },
      opening: { exactMinimum: exact(false), exactMaximum: exact(true), beforeMulligans: metric(before, completed),
        afterBottoming: metric(kept, completed) },
      byTurn: byTurn.map((t, i) => ({
        turn: i + 1, meanKnownMana: completed ? t.mana / completed : null,
        piecesAvailable: scenario.milestone.kind === "mana" ? null : metric(t.available, completed),
        canPay: metric(t.payable, completed), modeledLethal: condition ? metric(t.lethal, completed) : null,
      })),
    };
  }
  return { trial, report };
}
export type TrialReport = ReturnType<ReturnType<typeof prepareSimulation>["report"]>;

// Yield between small batches so the transport can deliver a cancellation.
// Complete both members of each pair before checking the clock.
export async function runTrials(
  scenario: Scenario, decks: ReturnType<typeof prepareSimulation>[], signal?: AbortSignal,
) {
  const deadline = performance.now() + scenario.timeLimitMs;
  for (let i = 0; i < scenario.trials; i++) {
    if (i && i % 64 === 0) await setImmediate();
    if (signal?.aborted) return decks.map(deck => deck.report("cancelled"));
    if (performance.now() >= deadline) return decks.map(deck => deck.report("time_limit"));
    for (const deck of decks) deck.trial();
  }
  return decks.map(deck => deck.report(null));
}
