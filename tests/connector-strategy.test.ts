import assert from "node:assert/strict";
import test from "node:test";
import { deckRolesInput, deckLegalityInput, functionalAlternativesInput, upgradeCandidatesInput } from "../lib/connector-strategy";
import { type Card, type Row, type StrategyDeck, mana, quantity, variant } from "../lib/connector-strategy-data";
import { copyLimit, formatCheck, pairing } from "../lib/connector-strategy-format";
import { advisory, leagueCheck } from "../lib/connector-strategy-legality";
import { classify, coverage, evidenceFor } from "../lib/connector-strategy-roles";
import type { AvailableLot } from "../lib/connector-availability";

function printing(name: string, oracleText = "", fields: Partial<Card> = {}): Card {
  return {
    id: name + "-card", name, oracleId: name + "-oracle", typeLine: "Creature", oracleText, setCode: "tst",
    collectorNumber: "1", rarity: "common", colorIdentity: ["B"], colors: ["B"], manaCost: "{1}{B}",
    manaValue: 2, producedMana: null, keywords: [], games: ["paper"], oversized: false, digital: false,
    cardFaces: null, layout: "normal", legalities: { commander: "legal", vintage: "legal" }, ...fields,
  };
}
function entry(card: Card, fields: Partial<Row> = {}): Row {
  return {
    id: card.name, cardName: card.name, quantity: 1, section: "MAINBOARD", isCommander: false,
    cardId: card.id, oracleId: card.oracleId, card, scryfallId: null, notes: null, requestedFinish: null,
    setCode: card.setCode, collectorNumber: card.collectorNumber, ...fields,
  };
}
const leader = entry(printing("Captain", "", { typeLine: "Legendary Creature — Wizard" }), { section: "COMMANDER" });
const basic = entry(printing("Swamp", "", { typeLine: "Basic Land — Swamp", producedMana: ["B"], manaCost: null,
  manaValue: 0 }), { quantity: 99 });
const outlet = entry(printing("Altar", "Sacrifice a creature: Add {C}{C}."));
const payoff = entry(printing("Clerk", "Whenever another creature dies, draw a card."));
const token = entry(printing("Rally", "Create a 1/1 black Warrior creature token."));

test("schemas reject owner overrides, unsafe scopes, unknown requirements and empty variants", () => {
  assert(!deckRolesInput.safeParse({ deckId: "d", ownerUserId: "someone" }).success);
  assert(!deckLegalityInput.safeParse({ deckId: "d", edits: [] }).success);
  assert(!functionalAlternativesInput.safeParse({ deckId: "d", rowId: "source", essentialRoles: ["unknown"] }).success);
  assert(!upgradeCandidatesInput.safeParse({ deckId: "d" }).success);
  assert(!upgradeCandidatesInput.safeParse({ deckId: "d", goal: "draw", leagueId: "other" }).success);
  assert(!upgradeCandidatesInput.safeParse({ deckId: "d", goal: "draw", selected: [] }).success);
});

test("overlapping effects count copies once per role, including conditional and alternate-face evidence", () => {
  const card = printing("Study // Ritual", "", { cardFaces: [
    { name: "Study", type_line: "Sorcery", oracle_text: "Draw two cards. Draw a card.", mana_cost: "{B}" },
    { name: "Ritual", typeLine: "Instant", oracleText: "Destroy target creature. Draw a card.", manaCost: "{B}" },
  ] });
  const rows = [entry(card, { quantity: 3 }), payoff, entry(printing("Mystery"), { cardId: null, card: null })];
  const cards = classify(rows);
  const groups = coverage(cards);
  assert.equal(quantity(cards), 5);
  const draw = groups.find(group => group.role === "draw")!;
  assert.equal(draw.copies, 4);
  assert.equal(draw.distinctNames, 2);
  assert.equal(draw.earlyCopies, 4);
  assert.equal(draw.conditionalCopies, 1);
  const interaction = groups.find(group => group.role === "interaction")!;
  assert.equal(interaction.conditionalCopies, 3);
  assert.equal(interaction.earlyCopies, 0);
  assert.equal(interaction.example?.face, "Ritual");
  assert.equal(cards[2].uncertainty, "Unresolved printing");
  assert.equal(mana(rows).curve.unresolvedQuantity, 1);
});

test("one-call corrections are explicit, can remove false positives, and only address included rows", () => {
  const correction = { rowId: payoff.id, role: "draw" as const, present: false, reason: "Opponent draws" };
  const cards = classify([payoff], undefined, [correction, { ...correction, present: true, role: "winCondition", reason: "My line" }]);
  assert(!cards[0].roles.some(hit => hit.role === "draw"));
  assert.equal(cards[0].roles.find(hit => hit.role === "winCondition")?.source, "correction");
  assert.throws(() => classify([payoff], undefined, [correction, correction]), /once/);
  assert.throws(() => classify([], undefined, [correction]), /included/);
  assert(evidenceFor(payoff.card!).has("draw"));
});

test("sacrifice, free activation, and same-ability mana production are distinct", () => {
  assert(evidenceFor(outlet.card!).has("manaOutlet"));
  assert(evidenceFor(outlet.card!).has("freeSacrificeOutlet"));
  const scry = evidenceFor(printing("Seer", "Sacrifice a creature: Scry 1.\n{T}: Add {B}."));
  assert(scry.has("freeSacrificeOutlet"));
  assert(!scry.has("manaOutlet"));
  const paid = evidenceFor(printing("Tap", "{1}, {T}, Sacrifice a creature: Add {G}."));
  assert(paid.has("sacrificeOutlet"));
  assert(!paid.has("freeSacrificeOutlet"));
  assert(evidenceFor(outlet.card!).has("freeManaOutlet"));
  const separate = evidenceFor(printing("Split", "Sacrifice a creature: Scry 1.\n{T}, Sacrifice a creature: Add {G}."));
  assert(separate.has("manaOutlet"));
  assert(separate.has("freeSacrificeOutlet"));
  assert(!separate.has("freeManaOutlet"));
  assert(!evidenceFor(printing("Spell", "As an additional cost to cast this spell, sacrifice a creature.")).has("sacrificeOutlet"));
});

test("Commander uses exact size, combined identity, basic-land and printed copy exceptions", () => {
  assert.equal(formatCheck([leader, basic], "COMMANDER").status, "noViolationsFound");
  const group = printing("Petitioners", "A deck can have any number of cards named Petitioners.");
  assert.equal(copyLimit(group, "COMMANDER"), Infinity);
  const dwarves = printing("Dwarves", "A deck can have up to seven cards named Dwarves.");
  assert.equal(copyLimit(dwarves, "COMMANDER"), 7);
  assert.equal(copyLimit({ ...dwarves, name: "Other" }, "COMMANDER"), 1);
  const wrong = entry(printing("Red", "", { colorIdentity: ["R"] }));
  const check = formatCheck([leader, wrong, { ...wrong, id: "alternate" }], "COMMANDER");
  for (const rule of ["CR 903.5a", "CR 903.5b", "CR 903.5c"]) assert(check.findings.some(hit => hit.rule === rule));
  assert.equal(formatCheck([leader, { ...basic, card: { ...basic.card!, colorIdentity: null } }], "COMMANDER").status, "unknown");
  assert.equal(formatCheck([leader, { ...basic, card: { ...basic.card!, colorIdentity: [] } }], "COMMANDER").status, "noViolationsFound");
  assert.equal(formatCheck([leader, { ...basic, card: { ...basic.card!, legalities: {} } }], "COMMANDER").status, "unknown");
  assert.equal(formatCheck([basic], "CASUAL").status, "unknown");
});

test("Commander pairing distinguishes partner variants, named partners, Background and incomplete text", () => {
  const partner = (name: string, text: string) => printing(name, text, { typeLine: "Legendary Creature — Wizard" });
  assert(pairing(partner("A", "Partner"), partner("B", "Partner (Two commanders.)")));
  assert(!pairing(partner("A", "Partner—Character select"), partner("B", "Partner")));
  assert(pairing(partner("A", "Partner—Friends forever"), partner("B", "Friends forever")));
  assert(pairing(partner("A", "Partner with B"), partner("B", "Partner with A")));
  assert(!pairing(partner("A", "Partner with B"), partner("C", "Partner with A")));
  assert(pairing(partner("A", "Choose a Background"), printing("B", "", { typeLine: "Legendary Enchantment — Background" })));
  assert.equal(pairing(partner("A", ""), partner("B", "Partner")), null);
  const red = entry({ ...partner("B", "Partner"), colorIdentity: ["R"] }, { section: "COMMANDER" });
  const blue = entry({ ...partner("A", "Partner"), colorIdentity: ["U"] }, { section: "COMMANDER" });
  assert.deepEqual(formatCheck([red, blue], "COMMANDER").colors, ["R", "U"]);
});

test("constructed limits include sideboard across printings, exclude maybeboard and respect restricted status", () => {
  const single = entry(printing("One", "", { legalities: { vintage: "restricted" } }));
  const side = entry({ ...single.card!, id: "alt" }, { id: "side", section: "SIDEBOARD" });
  assert.equal(formatCheck([basic, single, { ...side, section: "MAYBEBOARD" }], "VINTAGE").status, "noViolationsFound");
  assert(formatCheck([basic, single, side], "VINTAGE").findings.some(f => f.rule.includes("restricted")));
  assert(formatCheck([basic, { ...outlet, quantity: 5 }], "VINTAGE").findings.some(f => f.rule.includes("100.2a")));
  assert(formatCheck([{ ...basic, quantity: 59 }], "VINTAGE").findings.some(f => f.rule.includes("100.2a")));
});

test("a plan-edit variant preserves the original and recomputes selected combo pieces and bracket drivers", () => {
  const deck = { bracket: 3, settings: { targetBracket: 2, excludedStrategies: ["infinite combos"] } } as StrategyDeck;
  const rows = [outlet, payoff, token];
  const rules = { id: "r", version: "v3", sourceUrl: null, rulesJson: { gameChangerPolicy: { bracket2: "Limited" } },
    gameChangers: [{ cardName: outlet.cardName, oracleId: null }] };
  const before = advisory(deck, rows, rules);
  assert.equal(before.potentialCombos[0].pieces.length, 3);
  assert.equal(before.potentialCombos[0].possibleConflicts.length, 1);
  assert.equal(before.gameChangers?.length, 1);
  assert.equal(before.guidance, "Limited");
  const after = variant(rows, [{ type: "remove", rowId: outlet.id }], []);
  assert.equal(advisory(deck, after, rules).potentialCombos.length, 0);
  assert.equal(advisory(deck, after, rules).gameChangers?.length, 0);
  assert.equal(advisory(deck, rows, null).gameChangers, null);
  assert.equal(rows.length, 3);
});

test("league checks cover basic lands, combined demand and unknown evidence without returning any other inventory", () => {
  const deck = { league: { round: { id: "round", monthNumber: 4 } } } as StrategyDeck;
  const lots = [{ card: outlet.card, usable: 1 }, { card: printing("Secret"), usable: 5 }] as AvailableLot[];
  const result = leagueCheck(deck, [basic, outlet, { ...outlet, id: "second" }], lots)!;
  assert.equal(result.findings.length, 1);
  assert.equal(result.findings[0].shortfall, 1);
  assert(!JSON.stringify(result).includes("Secret"));
  assert.equal(leagueCheck(deck, [outlet], null)?.status, "unknown");
});

test("unknown printing metadata stays unknown even when deck size and colors otherwise check out", () => {
  for (const fields of [{ games: null }, { typeLine: "" }, { legalities: { commander: "unexpected" } }]) {
    const row = entry(printing("Incomplete", "", fields));
    const result = formatCheck([leader, { ...basic, quantity: 98 }, row], "COMMANDER");
    assert.equal(result.status, "unknown");
    assert(result.findings.some(finding => finding.rowId === row.id));
  }
});

test("targeted interaction, wipes, explicit wins, extra turns and concrete theme terms expose the matching text", () => {
  const roles = evidenceFor(printing("Evidence", [
    "Destroy all creatures.", "Counter target spell.", "If you control a Wizard, you win the game.",
    "Take an extra turn after this one.",
  ].join("\n")), "Wizard");
  assert.equal(roles.get("wipe")?.evidence, "Destroy all creatures.");
  assert.equal(roles.get("winCondition")?.conditional, true);
  assert(roles.has("interaction"));
  assert(roles.has("extraTurn"));
  assert.equal(roles.get("synergy")?.source, "theme");
});

test("reciprocal life triggers identify separate pieces and flag explicit play-intent conflicts", () => {
  const deck = { bracket: null, settings: { excludedStrategies: ["infinite loops"] } } as StrategyDeck;
  const gain = entry(printing("Gain", "Whenever an opponent loses life, you gain that much life."));
  const drain = entry(printing("Drain", "Whenever you gain life, target opponent loses that much life."));
  assert.equal(advisory(deck, [gain], null).potentialCombos.length, 0);
  const line = advisory(deck, [gain, drain], null).potentialCombos[0];
  assert.deepEqual(line.pieces.map(piece => piece.name), ["Gain", "Drain"]);
  assert.deepEqual(line.possibleConflicts, ["infinite loops"]);
  assert.match(line.assumptions, /targets/);
});
