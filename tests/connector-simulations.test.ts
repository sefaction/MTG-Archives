import assert from "node:assert/strict";
import test from "node:test";
import type { PlanRow } from "../lib/connector-deck-plan-rows";
import { matchedSymbols, simulationScenario, type Printing, type Scenario } from "../lib/connector-simulation-cards";
import { prepareSimulation, runTrials } from "../lib/connector-simulation-engine";
import { compareSimulationsInput, saveSimulationChange } from "../lib/connector-simulations";

function row(id: string, quantity: number, section: PlanRow["section"] = "MAINBOARD"): PlanRow {
  return { id, quantity, section, cardName: id, cardId: id, isCommander: section === "COMMANDER",
    oracleId: null, scryfallId: null, setCode: null, collectorNumber: null, notes: null, requestedFinish: null };
}

function card(id: string, typeLine: string, manaCost: string | null, oracleText: string | null = null): Printing {
  return { id, typeLine, manaCost, oracleText, name: id, layout: "normal", cardFaces: [] };
}
const catalog = [
  card("Island", "Basic Land — Island", null), card("Forest", "Basic Land — Forest", null),
  card("Bear", "Creature", "{1}{G}"), card("Captain", "Legendary Creature", "{1}{U}"),
  card("Tap", "Land", null, "This land enters tapped.\n{T}: Add {U} or {G}."),
  card("Maybe", "Land", null, "This land enters tapped unless you control a Forest.\n{T}: Add {U}."),
  card("Bolt", "Instant", "{U}", "Bolt deals 3 damage to any target."),
  card("Conditional", "Sorcery", "{U}", "Conditional deals 5 damage to each opponent if you control a Bear."),
  card("Scaling", "Sorcery", "{X}{U}", "Scaling deals X damage to each opponent."),
  { ...card("Modal", "Sorcery // Land", "{U}"), layout: "modal_dfc", cardFaces: [
    { type_line: "Sorcery", mana_cost: "{U}" }, { type_line: "Land", oracle_text: "{T}: Add {U}." },
  ] },
];
const fixture = [row("Island", 24), row("Bear", 36)];
const base = simulationScenario.parse({ seed: "test", trials: 32, turns: 3, milestone: { kind: "mana", cost: "{U}" },
  mulligan: { minLands: 0, maxLands: 7, maxMulligans: 0 } });
async function run(rows: PlanRow[], overrides: Partial<Scenario> = {}) {
  const scenario = { ...base, ...overrides };
  return (await runTrials(scenario, [prepareSimulation(rows, catalog, scenario)]))[0];
}

test("10,000 trials reproduce under row reorder and agree with exact no-replacement odds", async () => {
  const scenario = { ...base, trials: 10_000, timeLimitMs: 8000 };
  const [a, b] = await runTrials(scenario, [fixture, [...fixture].reverse()].map(rows => prepareSimulation(rows, catalog, scenario)));
  assert.deepEqual(a, b);
  assert.equal(a.completed, 10_000);
  const { exactMinimum, exactMaximum, beforeMulligans } = a.opening;
  // P(X >= 2) = 1 - (C(36,7) + 24*C(36,6)) / C(60,7).
  const exact = 1 - (8347680 + 24 * 1947792) / 386206920;
  assert(Math.abs(exactMinimum - exact) < 1e-12);
  assert.equal(exactMaximum, exactMinimum);
  assert(Math.abs(beforeMulligans.minimumRate! - exact) < 0.02);
  assert.equal(beforeMulligans.failures + beforeMulligans.successes, a.completed);
  assert.equal(beforeMulligans.unknown, 0);
  assert(a.byTurn[2].canPay.successes >= a.byTurn[0].canPay.successes);
});

test("London redraws seven, bottoms a copy, and a first-turn draw can see it again", async () => {
  const s = { openingAtLeastLands: 7, mulligan: { minLands: 2, maxLands: 4, maxMulligans: 1 } };
  const r = await run([row("Island", 7)], s);
  assert.equal(r.mulligans, base.trials);
  assert.equal(r.opening.beforeMulligans.successes, base.trials);
  assert.equal(r.opening.afterBottoming.failures, base.trials);
  assert.equal(r.byTurn[1].meanKnownMana, 2);
  assert.equal(r.trialsWithFailedDraw, base.trials);
  const onDraw = await run([row("Island", 7)], { ...s, playOrder: "draw" });
  assert.equal(onDraw.byTurn[1].meanKnownMana, 0);
});

test("commanders stay outside the library, need the right colors and cannot come from a sideboard or hand", async () => {
  const scenario = { milestone: { kind: "commander", cardId: "Captain" } } as const;
  const command = row("Captain", 1, "COMMANDER");
  const r = await run([row("Island", 10), command, row("Forest", 20, "SIDEBOARD"), row("Bear", 30, "MAYBEBOARD")], scenario);
  assert.equal(r.libraryCopies, 10);
  assert.equal(r.commandZoneCopies, 1);
  assert.equal(r.byTurn[0].piecesAvailable!.successes, base.trials);
  assert.equal(r.byTurn[0].canPay.failures, base.trials);
  assert.equal(r.byTurn[1].canPay.successes, base.trials);
  const wrong = await run([row("Forest", 10), command], scenario);
  assert.equal(wrong.byTurn[2].canPay.failures, base.trials);
  const missing = await run([row("Island", 10), row("Captain", 1)], scenario);
  assert.equal(missing.byTurn[2].piecesAvailable!.failures, base.trials);
  assert.match(missing.target.warnings[0], /Missing/);
});

test("dual sources pay one pip each, honor tapped entry and do not substitute for colorless", async () => {
  const dual = { colors: "UG", tapped: false };
  assert.equal(matchedSymbols([dual], ["U", "G"]), 1);
  assert.equal(matchedSymbols([dual, { colors: "U", tapped: false }], ["U", "G"]), 2);
  assert.equal(matchedSymbols([dual], ["C"]), 0);
  const tap = await run([row("Tap", 10)]);
  assert.equal(tap.byTurn[0].canPay.successes, 0);
  assert.equal(tap.byTurn[1].canPay.successes, base.trials);
  const conditional = await run([row("Maybe", 10)]);
  assert.equal(conditional.byTurn[2].canPay.unknown, base.trials);
  assert.equal(conditional.unsupported[0].quantity, 10);
});

test("a modal spell can provide mana or be a piece, never both from one copy", async () => {
  const rows = [row("Modal", 1), row("Bear", 6)];
  assert.equal((await run(rows)).byTurn[0].canPay.successes, base.trials);
  const milestone: Scenario["milestone"] = { kind: "line", cardIds: ["Modal"] };
  const reserved = await run(rows, { milestone });
  assert.equal(reserved.byTurn[0].piecesAvailable!.successes, base.trials);
  assert.equal(reserved.byTurn[0].canPay.failures, base.trials);
  assert.equal((await run([row("Modal", 2)], { milestone })).byTurn[0].canPay.successes, base.trials);
});

test("direct damage requires all copies, total payment and enough damage, with no inferred game win", async () => {
  const milestone: Scenario["milestone"] = { kind: "line", cardIds: ["Bolt", "Bolt"],
    winCondition: { kind: "direct_damage", opponentLife: 6 } };
  const r = await run([row("Island", 5), row("Bolt", 2)], { milestone,
    mulligan: { minLands: 6, maxLands: 7, maxMulligans: 1 } });
  assert.equal(r.byTurn[0].piecesAvailable!.successes, base.trials);
  assert.equal(r.byTurn[0].modeledLethal!.failures, base.trials);
  assert.equal(r.byTurn[1].modeledLethal!.successes, base.trials);
  const low = await run([row("Island", 5), row("Bolt", 1)], { milestone: { ...milestone, cardIds: ["Bolt"] } });
  assert.equal(low.byTurn[0].canPay.successes, base.trials);
  assert.equal(low.byTurn[0].modeledLethal!.failures, base.trials);
  assert.equal((await run(fixture)).byTurn[0].modeledLethal, null);
});

test("unsupported costs, effects and missing types remain visible as unknowns", async () => {
  const milestone: Scenario["milestone"] = { kind: "line", cardIds: ["Scaling"],
    winCondition: { kind: "direct_damage", opponentLife: 1 } };
  const r = await run([row("Island", 6), row("Scaling", 1)], { milestone });
  assert.equal(r.target.modeledDamage, null);
  assert.equal(r.byTurn[0].canPay.unknown, base.trials);
  assert.equal(r.byTurn[0].modeledLethal!.unknown, base.trials);
  assert.equal(r.byTurn[0].modeledLethal!.successes, 0);
  const conditional = await run([row("Island", 6), row("Conditional", 1)], {
    milestone: { ...milestone, cardIds: ["Conditional"] },
  });
  assert.equal(conditional.byTurn[0].canPay.successes, base.trials);
  assert.equal(conditional.byTurn[0].modeledLethal!.unknown, base.trials);
  const unknown = await run([row("Missing", 7)]);
  assert.equal(unknown.opening.exactMinimum, 0);
  assert.equal(unknown.opening.exactMaximum, 1);
  assert.equal(unknown.opening.beforeMulligans.unknown, base.trials);
});

test("cancellation and deadlines preserve a common completed prefix and never fabricate rates", async () => {
  const s = { ...base, trials: 10_000 };
  const controller = new AbortController();
  controller.abort();
  const [empty] = await runTrials(s, [prepareSimulation(fixture, catalog, s)], controller.signal);
  assert.equal(empty.stopReason, "cancelled");
  assert.equal(empty.completed, 0);
  assert.equal(empty.opening.beforeMulligans.minimumRate, null);
  const mid = new AbortController();
  setImmediate(() => mid.abort());
  const [a, b] = await runTrials(s, [prepareSimulation(fixture, catalog, s), prepareSimulation(fixture, catalog, s)], mid.signal);
  assert.equal(a.stopReason, "cancelled");
  assert(a.completed > 0 && a.incomplete > 0);
  assert.deepEqual(a, b);
  const timeout = await run(fixture, { trials: 10_000, timeLimitMs: 1 });
  assert.equal(timeout.stopReason, "time_limit");
  assert.equal(timeout.completed + timeout.incomplete, 10_000);
});

test("reject oversized requests, ambiguous variants, malformed costs and client-authored results", () => {
  for (const patch of [{ trials: 10_001 }, { turns: 16 }, { timeLimitMs: 8001 }, { seed: "" },
    { milestone: { kind: "mana", cost: "{U/G}" } }, { mulligan: { minLands: 4, maxLands: 3, maxMulligans: 1 } }])
    assert(!simulationScenario.safeParse({ ...base, ...patch }).success);
  assert.throws(() => prepareSimulation([row("Island", 501)], catalog, base), /500/);
  const input = { baseline: { deckId: "a" }, scenario: base };
  assert(!compareSimulationsInput.safeParse({ ...input, variant: { deckId: "b", edits: [{ type: "remove", rowId: "a" }] } }).success);
  assert(!saveSimulationChange.safeParse({ ...input, kind: "save_simulation", summary: {} }).success);
});
