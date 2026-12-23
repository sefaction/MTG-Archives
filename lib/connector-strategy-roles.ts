import { z } from "zod";
import { type Member, type Tx, id, page, paging } from "./connector-availability-stock";
import { MemberInputError } from "./connector-input-error";
import {
  type Card, type Row, commander, deckFields, faces, key, mana, played, quantity, readStrategyDeck,
} from "./connector-strategy-data";

export const role = z.enum([
  "ramp", "draw", "interaction", "wipe", "protection", "synergy", "winCondition",
  "sacrificeOutlet", "freeSacrificeOutlet", "manaOutlet", "freeManaOutlet", "deathPayoff", "tokens", "recursion", "tutor", "extraTurn",
  "lifeLossToGain", "lifeGainToLoss",
]);
export type Role = z.infer<typeof role>;
type Evidence = { role: Role; source: "text" | "correction" | "theme"; face: string; alternateFace: boolean; evidence: string; conditional: boolean };

const correction = z.object({
  rowId: id, role, present: z.boolean(), conditional: z.boolean().optional(), reason: id,
}).strict();
export const theme = id.describe("A literal theme term from the player, for example Goblin. Matches type or rules text.");
const fields = {
  ...deckFields, includeCommanders: z.boolean().default(true), theme: theme.optional(),
  corrections: z.array(correction).max(50).optional().describe("For this call only. Never changes the stored list or goals."),
};
export const deckAnalysisContextInput = z.object({
  ...fields, focusRole: role.optional().describe("A specific role the player wants evaluated, without inferring it from free text."),
}).strict();
export const deckRolesInput = z.object({
  ...fields, ...paging, role: role.optional(), includeSideboard: z.boolean().default(false),
  includeMaybeboard: z.boolean().default(false),
}).strict();

const patterns: Partial<Record<Role, RegExp>> = {
  draw: /\bdraw (?:a|an additional|one|two|three|four|five|x|\d+|that many) cards?\b/i,
  interaction: /\b(?:destroy|exile|counter|return) (?:up to one )?target |\bdeals? [\w ]+ damage to (?:any target|target creature)/i,
  wipe: /\b(?:destroy|exile|return) all (?:\w+ ){0,3}(?:creatures|artifacts|enchantments|permanents)|\bto each creature\b|\ball creatures get -/i,
  protection: /\b(?:hexproof|indestructible|protection from|phase[s]? out|ward)\b/i,
  winCondition: /\byou win the game\b|\beach opponent loses the game\b/i,
  deathPayoff: /\bwhen(?:ever)? [^\n]*?(?:creature[^\n]*?dies|you sacrifice)\b/i,
  tokens: /\bcreate[s]? [^\n.]*?\btokens?\b/i,
  recursion: /\b(?:return|cast|play|put) [^\n.]*?from (?:your|a) graveyard\b/i,
  tutor: /\bsearch your library for (?!an? (?:basic )?land)/i,
  lifeLossToGain: /\bwhenever an opponent loses life, you gain that much life\b/i,
  lifeGainToLoss: /\bwhenever you gain life, (?:target|each) opponent loses that much life\b/i,
  extraTurn: /\btake (?:an|two|three) extra turns?\b/i,
};
const addsMana = /\badd (?:\{[WUBRGC]\}|[^.\n]{0,60}\bmana\b)/i;
const activation = /(?:^|, )sacrifice (?:a|another|one|two|an|x) (?:other |nontoken |artifact )?(creature|artifact|permanent|token|land)s?\s*:/i;
export function sacrificeType(evidence?: string) {
  return evidence && activation.exec(evidence)?.[1]?.toLowerCase();
}

export function evidenceFor(card: Card, term?: string) {
  const result = new Map<Role, Evidence>();
  const sides = faces(card);
  const sources = sides.some(face => face.oracleText) ? sides : [card];
  for (const [index, face] of sources.entries()) {
    const add = (role: Role, line: string, conditional: boolean, source: Evidence["source"] = "text") => {
      const prior = result.get(role);
      if (prior && (!prior.conditional || conditional)) return;
      result.set(role, { role, source, alternateFace: index > 0, face: face.name || card.name, evidence: line.slice(0, 300), conditional });
    };
    if (term && face.typeLine.toLowerCase().includes(term.toLowerCase())) add("synergy", face.typeLine, index > 0, "theme");
    for (const raw of (face.oracleText ?? "").split("\n")) {
      const line = raw.replace(/\([^()]*\)/g, "").trim();
      if (!line) continue;
      const conditional = index > 0 || /\b(?:if|when|whenever|unless|as long as|only|at the beginning|sacrifice|discard|pay)\b/i.test(line);
      if (term && line.toLowerCase().includes(term.toLowerCase())) add("synergy", line, conditional, "theme");
      for (const [name, re] of Object.entries(patterns)) if (re.test(line)) add(name as Role, line, conditional);
      if ((!/\bland\b/i.test(face.typeLine) && addsMana.test(line)) ||
        /\b(?:land card|basic land)[^.]*?onto the battlefield|play an additional land/i.test(line))
        add("ramp", line, conditional);
      const outlet = activation.exec(line);
      if (outlet) {
        add("sacrificeOutlet", line, true);
        const free = outlet.index === 0 && !/\bonly\b/i.test(line);
        if (free) add("freeSacrificeOutlet", line, true);
        if (addsMana.test(line.slice(line.indexOf(":") + 1))) {
          add("manaOutlet", line, true);
          if (free) add("freeManaOutlet", line, true);
        }
      }
    }
  }
  return result;
}

export function classify(rows: Row[], term?: string, corrections: z.infer<typeof correction>[] = []) {
  const seen = new Set<string>();
  const byId = new Map(rows.map(row => [row.id, row.card ? evidenceFor(row.card, term) : new Map<Role, Evidence>()]));
  for (const item of corrections) {
    const roles = byId.get(item.rowId);
    const id = JSON.stringify([item.rowId, item.role]);
    if (!roles || seen.has(id)) throw new MemberInputError("Correct each included row and role at most once.");
    seen.add(id);
    if (item.present) roles.set(item.role, {
      role: item.role, face: "", alternateFace: false, source: "correction", evidence: item.reason, conditional: item.conditional ?? true,
    });
    else roles.delete(item.role);
  }
  return rows.map(row => {
    const mv = row.card?.manaValue;
    const frontType = row.card && (faces(row.card)[0]?.typeLine || row.card.typeLine.split("//")[0]);
    const unknown = !row.card ? "Unresolved printing" :
      !row.card.oracleText && !faces(row.card).some(face => face.oracleText) ? "No rules text recorded" : null;
    return {
      rowId: row.id, cardId: row.cardId, name: row.cardName, quantity: row.quantity, section: row.section,
      commander: commander(row), identity: key(row), manaValue: mv ?? null,
      early: mv == null || !frontType ? null : mv <= 2 && !/\bLand\b/i.test(frontType),
      uncertainty: unknown, roles: [...byId.get(row.id)!.values()],
    };
  });
}

export function coverage(cards: ReturnType<typeof classify>) {
  return role.options.map(name => {
    const matches = cards.filter(row => row.roles.some(hit => hit.role === name));
    const identities = new Set(matches.map(row => row.identity));
    const first = matches[0];
    return {
      role: name, copies: quantity(matches), distinctNames: identities.size,
      redundancy: identities.size > 1 ? "multiple names" : identities.size ? "single name" : "no match",
      conditionalCopies: quantity(matches.filter(row => row.roles.some(hit => hit.role === name && hit.conditional))),
      earlyCopies: quantity(matches.filter(row =>
        row.early && row.roles.some(hit => hit.role === name && !hit.alternateFace))),
      example: first && { rowId: first.rowId, name: first.name, ...first.roles.find(hit => hit.role === name) },
    };
  });
}

const method = "Counts cover selected rows once per role. Text patterns and corrections are estimates. Early means front-face spell mana value at most two, not guaranteed castability. Conditional includes triggers, alternate faces and additional requirements. No match does not prove absence.";

export async function getDeckRoles(tx: Tx, user: Member, input: z.infer<typeof deckRolesInput>) {
  const { deckId, strategyRevision, rows } = await readStrategyDeck(tx, user, input);
  const included = rows.filter(row => row.section === "SIDEBOARD" ? input.includeSideboard :
    row.section === "MAYBEBOARD" ? input.includeMaybeboard : input.includeCommanders || !commander(row));
  const cards = classify(included, input.theme, input.corrections);
  return {
    deckId, strategyRevision, method, includedQuantity: quantity(cards), playedQuantity: quantity(included.filter(played)),
    corrections: input.corrections, coverage: coverage(cards),
    ...page(cards.filter(row => !input.role || row.roles.some(hit => hit.role === input.role)), input),
  };
}

export async function getDeckAnalysisContext(tx: Tx, user: Member, input: z.infer<typeof deckAnalysisContextInput>) {
  const { deckId, name, format, strategyRevision, settings, rows } = await readStrategyDeck(tx, user, input);
  const included = rows.filter(row => played(row) && (input.includeCommanders || !commander(row)));
  const cards = classify(included, input.theme, input.corrections);
  const counts = coverage(cards);
  const ranked = counts.filter(group => group.copies).sort((a, b) => b.distinctNames - a.distinctNames || b.copies - a.copies);
  const goals = settings?.goals ?? [];
  const focus = input.focusRole ?? (input.theme ? "synergy" :
    role.options.find(r => goals.some(g => g.toLowerCase() === r.toLowerCase())));
  const strength = ranked.find(group => group.role === focus && group.distinctNames > 1) ?? ranked[0];
  const bottleneck = counts.find(group => group.role === focus && group.distinctNames <= 1) ??
    ranked.find(group => group.distinctNames === 1) ?? counts.find(group => !group.copies);
  return {
    deckId, name, format, strategyRevision, method, includeCommanders: input.includeCommanders,
    commanders: rows.filter(row => played(row) && commander(row)).map(row => ({ rowId: row.id, name: row.cardName, quantity: row.quantity })),
    ...(settings && { goals, targetBracket: settings.targetBracket }),
    includedQuantity: quantity(cards), unresolvedQuantity: quantity(cards.filter(row => !row.cardId)),
    unclassifiedQuantity: quantity(cards.filter(row => !row.roles.length)),
    mana: mana(included), coverage: counts, corrections: input.corrections,
    judgment: {
      focus: focus ?? null, basis: input.focusRole ?? input.theme ?? (focus ? "Matching saved role goal" : "Counts only, no goal alignment assumed"),
      goalCoverage: counts.find(group => group.role === focus) ?? null,
      strength: strength && { ...strength, reason: strength.distinctNames > 1 ?
        "Several different cards support this role." : "This effect is present, but has no demonstrated backup." },
      bottleneck: bottleneck && { ...bottleneck, reason: bottleneck.copies ?
        "Losing this card name could remove the only detected source." : "No matching text. Check unclassified cards before adding one." },
    },
  };
}
