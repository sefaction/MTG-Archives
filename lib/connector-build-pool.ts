import { z } from "zod";
import { normalizeCardName } from "./card-face-name";
import { isBasicLandCard } from "./card-types";
import { type AvailableLot, type Member, type Tx, describeLot, id, poolFields, readAvailability } from "./connector-availability-stock";
import { deckPreferences } from "./connector-deck-settings";
import { type Row, mana, quantity } from "./connector-strategy-data";
import { colorCheck, commandColors, formatCheck, legality } from "./connector-strategy-format";
import { classify, coverage, evidenceFor, theme } from "./connector-strategy-roles";
import { MemberInputError } from "./connector-input-error";
import { formatDecklistText } from "./deck-export";
import { comparePullLocation, comparePullSection } from "./storage-layout";

export const buildFromPoolInput = z.object({
  ...poolFields, roundId: id.optional(), commanderCardIds: z.array(id).min(1).max(2).optional(),
  theme: theme.optional(), bracket: z.number().int().min(1).max(5).optional(),
  name: z.string().trim().min(1).max(160).default("Stock draft"),
  landTarget: z.number().int().min(30).max(45).default(37),
  excludeCardIds: z.array(id).max(250).optional(),
}).strict();
type Input = z.infer<typeof buildFromPoolInput>;

function row(lot: AvailableLot, section: "COMMANDER" | "MAINBOARD"): Row {
  return {
    id: lot.id, card: lot.card, cardId: lot.cardId, cardName: lot.card.name, oracleId: lot.card.oracleId,
    setCode: lot.card.setCode, collectorNumber: lot.card.collectorNumber, quantity: 1, section,
    isCommander: section === "COMMANDER", requestedFinish: lot.finish, scryfallId: null, notes: null,
  };
}

async function protectedNames(tx: Tx, user: Member) {
  const prefs = await tx.deckOwnerSettings.findMany({
    where: { ownerUserId: user.id, deck: { ownerUserId: user.id } },
    select: { deckId: true, preferences: true },
  });
  const locks = prefs.flatMap(pref => {
    const ids = deckPreferences.parse(pref.preferences).lockedRowIds;
    return ids.length ? [{ deckId: pref.deckId, id: { in: ids } }] : [];
  });
  if (!locks.length) return new Set<string>();
  const cards = await tx.deckCard.findMany({ where: { OR: locks, deck: { ownerUserId: user.id } },
    select: { cardName: true } });
  return new Set(cards.map(card => normalizeCardName(card.cardName)));
}

async function eligibleRound(tx: Tx, user: Member, input: Input, lots: AvailableLot[]) {
  if (!input.leagueId && !input.roundId) return lots;
  if (!input.leagueId || !input.roundId) throw new MemberInputError("Select a league and a round together.");
  const round = await tx.commanderLeagueRound.findFirst({
    where: { id: input.roundId, leagueId: input.leagueId, league: { members: { some: { active: true, userId: user.id } } } },
    select: { monthNumber: true },
  });
  if (!round || !user.playerId) throw new MemberInputError("Select a round in your league.");
  const later = { acceptedAt: { not: null }, cancelledAt: null, month: { gt: round.monthNumber } };
  const registered = await tx.leagueOpeningCopy.findMany({
    where: {
      leagueId: input.leagueId, inventoryItem: { currentOwnerId: user.playerId },
      opening: { leagueId: input.leagueId, submittedAt: { not: null }, gameMonth: { lte: round.monthNumber } },
      offers: { none: later }, requests: { none: later },
    },
    select: { inventoryItemId: true },
  });
  const allowed = new Set(registered.map(copy => copy.inventoryItemId));
  return lots.filter(lot => allowed.has(lot.id));
}

function commanderCheck(lots: AvailableLot[]) {
  const rows = lots.map(lot => row(lot, "COMMANDER"));
  const result = formatCheck(rows, "COMMANDER");
  return result.findings.every(issue => issue.rule === "CR 903.5a") && result.colors !== null;
}

const land = (lot: AvailableLot) => /\bland\b/i.test(lot.card.typeLine.split("//")[0]);
const key = (lot: AvailableLot) => normalizeCardName(lot.card.name);

function assess(lot: AvailableLot, theme?: string) {
  const roles = evidenceFor(lot.card, theme);
  const fit = roles.has("synergy");
  const score = (fit ? 10 : 0) + Math.min(4, roles.size) + (lot.card.manaValue !== null && lot.card.manaValue <= 3 ? 1 : 0);
  return { lot, score, fit, roles };
}

// There are only 32 possible color identities. Rank support once per identity
// instead of rescanning the full collection for every legendary creature.
function rankLeaders(options: ReturnType<typeof assess>[], input: Input) {
  const support = new Map<string, { spells: number; lands: number; themeMatches: number; score: number }>();
  const names = new Set<string>();
  return options.flatMap(({ lot, fit }) => {
    if (names.has(key(lot)) || !commanderCheck([lot])) return [];
    names.add(key(lot));
    const colors = commandColors([row(lot, "COMMANDER")])!;
    const colorKey = [...colors].sort().join("");
    if (!support.has(colorKey)) {
      let spells = 0, lands = 0, themeMatches = 0;
      const seen = new Set<string>();
      for (const candidate of options) {
        if (colorCheck(candidate.lot.card, colors) !== true) continue;
        if (isBasicLandCard(candidate.lot.card)) {
          lands += candidate.lot.usable;
          continue;
        }
        if (seen.has(key(candidate.lot))) continue;
        seen.add(key(candidate.lot));
        if (land(candidate.lot)) lands++;
        else spells++;
        if (candidate.fit) themeMatches++;
      }
      const score = 100 * (Math.min(lands, input.landTarget) + Math.min(spells, 100 - input.landTarget))
        + Math.min(99, themeMatches);
      support.set(colorKey, { spells, lands, themeMatches, score });
    }
    const { score, ...counts } = support.get(colorKey)!;
    return [{ cardId: lot.cardId, name: lot.card.name, colors: [...colors], ...counts, score: score + (fit ? 5 : 0) }];
  }).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name) || a.cardId.localeCompare(b.cardId));
}

// Carry exact owned printing IDs through the ordinary reviewed import flow,
// including duplicate basic-land printings and foil/etched finish markers.
function draftChange(rows: Row[], name: string) {
  const lines: string[] = [];
  const selections: { lineNumber: number; cardId: string }[] = [];
  for (const section of ["COMMANDER", "MAINBOARD"] as const) {
    lines.push(section);
    for (const card of rows.filter(row => row.section === section)) {
      const text = formatDecklistText([card]).trim().split("\n");
      lines.push(text.at(-1)!);
      selections.push({ lineNumber: lines.length, cardId: card.cardId! });
    }
  }
  return { kind: "edit_deck_plan" as const, operation: {
    type: "import" as const, target: { type: "new" as const, name, format: "COMMANDER" as const },
    policy: "owned-only" as const, text: lines.join("\n"), selections,
  } };
}

export function draftFromLots(lots: AvailableLot[], input: Input) {
  const options = lots.filter(lot => lot.usable > 0 && legality(lot.card, "COMMANDER") === "legal" &&
    !input.excludeCardIds?.includes(lot.cardId)).map(lot => assess(lot, input.theme));
  const ranked = rankLeaders(options, input);
  const chosen = input.commanderCardIds ?? ranked.slice(0, 1).map(row => row.cardId);
  const leaders = chosen.flatMap(id => options.find(option => option.lot.cardId === id)?.lot ?? []);
  const candidates = ranked.slice(0, 10);
  if (!chosen.length || leaders.length !== chosen.length || !commanderCheck(leaders))
    return { candidates, complete: false, shortage: 100, previewChange: null,
      reason: "No valid commander or supported pair available in the selected stock. Choose an available printing." };
  const rows = leaders.map(lot => row(lot, "COMMANDER"));
  const allowed = commandColors(rows);
  const used = new Set(leaders.map(key));
  const eligible = options.filter(item => !used.has(key(item.lot)) && colorCheck(item.lot.card, allowed) === true)
    .sort((a, b) => b.score - a.score || a.lot.id.localeCompare(b.lot.id));
  const spells = eligible.filter(item => !land(item.lot));
  const spellsTarget = 100 - input.landTarget;
  function addSpell(lot: AvailableLot) {
    if (used.has(key(lot)) || rows.length >= spellsTarget) return false;
    rows.push(row(lot, "MAINBOARD"));
    used.add(key(lot));
    return true;
  }
  // Start with mana, cards and answers, then fill the remaining slots by fit.
  for (const role of ["ramp", "draw", "interaction"] as const) {
    let target = 8;
    for (const item of spells) if (item.roles.has(role) && addSpell(item.lot) && --target === 0) break;
  }
  for (const { lot } of spells) addSpell(lot);
  const spellsChosen = rows.length;
  const demand = mana(rows).production.colors;
  const sources = new Map<string, number>();
  const lands = eligible.filter(item => land(item.lot));
  const landRows = new Map<string, Row>();
  for (let index = 0; index < input.landTarget; index++) {
    let best: AvailableLot | undefined;
    let highest = -1;
    for (const { lot } of lands) {
      if ((!isBasicLandCard(lot.card) && used.has(key(lot))) || (landRows.get(lot.id)?.quantity ?? 0) >= lot.usable) continue;
      const score = demand.reduce((total, color) => {
        if (!Array.isArray(lot.card.producedMana) || !lot.card.producedMana.includes(color.color)) return total;
        return total + (1 + color.fixedDemand + color.flexibleDemand) / (1 + (sources.get(color.color) ?? 0));
      }, 0);
      if (score > highest) { highest = score; best = lot; }
    }
    if (!best) break;
    const existing = landRows.get(best.id);
    if (existing) existing.quantity++;
    else landRows.set(best.id, row(best, "MAINBOARD"));
    used.add(key(best));
    for (const color of demand) if (Array.isArray(best.card.producedMana) && best.card.producedMana.includes(color.color))
      sources.set(color.color, (sources.get(color.color) ?? 0) + 1);
  }
  rows.push(...landRows.values());
  const checks = formatCheck(rows, "COMMANDER");
  const shortage = 100 - quantity(rows);
  const complete = !shortage && checks.status === "noViolationsFound";
  const stock = new Map(lots.map(lot => [lot.id, lot]));
  const route = rows.map(entry => {
    const lot = stock.get(entry.id)!;
    return { ...describeLot(lot), locationId: lot.locationId ?? undefined, sectionRank: lot.sectionRank,
      quantity: entry.quantity, deckSection: entry.section };
  }).sort((a, b) => comparePullLocation(a, b) || comparePullSection(a, b) || a.inventoryItemId.localeCompare(b.inventoryItemId));
  return {
    candidates, complete, shortage, spellShortage: spellsTarget - spellsChosen, landShortage: input.landTarget - quantity([...landRows.values()]),
    commanders: leaders.map(lot => lot.card.name), checks, route, mana: mana(rows),
    roles: coverage(classify(rows, input.theme)).filter(info => info.copies),
    rationale: "Rank commanders by available spell and land slots, then theme matches. Prioritize ramp, draw and interaction. Balance lands against mana symbols using only available copies.",
    previewChange: complete ? draftChange(rows, input.name) : null,
  };
}

export async function planDeckFromPool(tx: Tx, user: Member, input: Input) {
  const stock = await eligibleRound(tx, user, input, await readAvailability(tx, user, input));
  const locked = await protectedNames(tx, user);
  const rules = await tx.commanderBracketRuleSet.findFirst({
    where: { isActive: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { version: true, gameChangers: { select: { cardName: true, oracleId: true } } },
  });
  const names = new Set(rules?.gameChangers.map(card => normalizeCardName(card.cardName)));
  const ids = new Set(rules?.gameChangers.flatMap(card => card.oracleId ?? []));
  const conservative = input.bracket !== undefined && input.bracket <= 3;
  const pool = stock.filter(lot => !locked.has(key(lot)) &&
    (!conservative || (!names.has(key(lot)) && !ids.has(lot.card.oracleId ?? ""))));
  return {
    ...draftFromLots(pool, input), bracket: input.bracket, bracketRulesVersion: rules?.version ?? null,
    policy: "Only free copies, including basics. Names in locked rows excluded. Brackets 1–3 skip known Game Changers. Bracket fit and unrecorded rules need review. A preview can save a private plan only, no stock moves or league submission.",
  };
}
