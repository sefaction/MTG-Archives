import { z } from "zod";
import { planId, type PlanRow } from "./connector-deck-plan-rows";
import { MemberInputError } from "./connector-input-error";
import { typeLineIsLand } from "./sample-hands";

const costPattern = /^(?:\{(?:[WUBRGC]|\d{1,2})\})+$/;
export const simulationScenario = z.object({
  seed: z.string().trim().min(1).max(128),
  trials: z.number().int().min(1).max(10_000).default(2000),
  turns: z.number().int().min(1).max(15).default(8),
  timeLimitMs: z.number().int().min(1).max(8000).default(5000),
  playOrder: z.enum(["play", "draw"]).default("play"),
  openingAtLeastLands: z.number().int().min(0).max(7).default(2),
  mulligan: z.object({
    minLands: z.number().int().min(0).max(7),
    maxLands: z.number().int().min(0).max(7),
    maxMulligans: z.number().int().min(0).max(6),
  }).strict().refine(m => m.minLands <= m.maxLands, "Check the keep range.")
    .default({ minLands: 2, maxLands: 5, maxMulligans: 1 }),
  milestone: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("mana"), cost: z.string().max(64).regex(costPattern) }).strict(),
    z.object({ kind: z.literal("commander"), cardId: planId }).strict(),
    z.object({
      kind: z.literal("line"), cardIds: z.array(planId).min(1).max(8),
      winCondition: z.object({
        kind: z.literal("direct_damage"), opponentLife: z.number().int().min(1).max(999),
      }).strict().optional(),
    }).strict(),
  ]),
}).strict();

export type Scenario = z.infer<typeof simulationScenario>;
export type Printing = {
  id: string; name: string; manaCost: string | null; layout: string | null;
  typeLine: string; cardFaces: unknown; oracleText: string | null;
};
export type Source = { colors: string; tapped: boolean };
export type Cost = { total: number; symbols: string[] };
type Face = { type: string; text: string; cost: string | null };

function face(value: unknown): Face {
  const obj = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const str = (a: string, b: string) => {
    const v = obj[a] ?? obj[b];
    return typeof v === "string" ? v.trim() : "";
  };
  return { type: str("typeLine", "type_line"), text: str("oracleText", "oracle_text"),
    cost: str("manaCost", "mana_cost") || null };
}

function sourceFor({ type, text }: Face): Source | null {
  const basics = { Plains: "W", Island: "U", Swamp: "B", Mountain: "R", Forest: "G" };
  const subtypes = Object.entries(basics).filter(([name]) => type.split(/\s+/).includes(name));
  if (/\bBasic Land\b/i.test(type) && subtypes.length === 1)
    return { colors: subtypes[0][1], tapped: false };

  // Do not infer unconditional production from color identity or producedMana.
  // Fetches, filters, conditional entry and multiple mana per tap need other models.
  const lines = text.split("\n").map(line => line.trim()).filter(Boolean);
  const entersTapped = /^(?:This land|[^.,]+) enters (?:the battlefield )?tapped\.$/i;
  const tapped = lines.some(line => entersTapped.test(line) && !/\b(if|unless|when)\b/i.test(line));
  const abilities = lines.filter(line => !(tapped && entersTapped.test(line)));
  if (abilities.length !== 1) return null;
  const tap = abilities[0].replace(/^\((.*)\)$/, "$1");
  if (tap === "{T}: Add one mana of any color.") return { colors: "WUBRG", tapped };
  if (!/^\{T\}: Add \{[WUBRGC]\}(?:(?:, \{[WUBRGC]\})*,? or \{[WUBRGC]\})?\.$/.test(tap)) return null;
  return { colors: [...tap.matchAll(/\{([WUBRGC])\}/g)].map(m => m[1]).join(""), tapped };
}

export function modelCard(row: PlanRow, printing?: Printing) {
  const faces = Array.isArray(printing?.cardFaces) ? printing.cardFaces.map(face) : [];
  const front = faces[0] ?? face(printing);
  const playable = printing?.layout === "modal_dfc" ? faces : [front];
  const unknownType = !front.type || front.type.includes("//") || !playable.length || playable.some(f => !f.type);
  const lands = playable.filter(f => typeLineIsLand(f.type));
  const land = !unknownType && lands.length > 0;
  const source = land && lands.length === 1 ? sourceFor(lands[0]) : null;
  const spell = !unknownType && !typeLineIsLand(front.type);
  const cost = spell && front.cost && costPattern.test(front.cost) ? front.cost : null;
  // Deliberately accept only an entire, unconditional spell with this effect.
  const subject = [printing?.name, "This spell"].find(name => name && front.text.startsWith(name + " "));
  const damageText = subject ? front.text.slice(subject.length + 1) : "";
  const damage = spell && /\b(Instant|Sorcery)\b/.test(front.type)
    ? /^deals (\d{1,3}) damage to (?:each opponent|any target|target opponent)\.$/.exec(damageText) : null;
  return { cardId: row.cardId, land, source, unknownType, cost, damage: damage ? Number(damage[1]) : null };
}
export type ModelCard = ReturnType<typeof modelCard>;

export function lineRequirements(scenario: Scenario, playable: ModelCard[], commandZone: ModelCard[]) {
  const target = scenario.milestone;
  const ids = target.kind === "line" ? target.cardIds : target.kind === "commander" ? [target.cardId] : [];
  const pool = target.kind === "commander" ? commandZone : playable;
  const needed = new Map<string, number>();
  const unsupported: string[] = [];
  const pieces: { cardId: string; cost: string | null; damage: number | null }[] = [];
  const costs: string[] = target.kind === "mana" ? [target.cost] : [];
  let damage: number | null = target.kind === "line" && target.winCondition ? 0 : null;
  for (const id of ids) {
    const count = (needed.get(id) ?? 0) + 1;
    needed.set(id, count);
    const card = pool.filter(item => item.cardId === id)[count - 1];
    pieces.push({ cardId: id, cost: card?.cost ?? null, damage: card?.damage ?? null });
    if (!card) unsupported.push(`Missing required copy of ${id} in the selected zone.`);
    else if (!card.cost) unsupported.push(`Unsupported or unknown front-face spell cost for ${id}.`);
    else costs.push(card.cost);
    if (damage !== null) {
      if (card?.damage == null) {
        unsupported.push("Direct damage cannot be established for every piece.");
        damage = null;
      } else damage += card.damage;
    }
  }
  const cost: Cost = { total: 0, symbols: [] };
  for (const text of costs) {
    for (const [, symbol] of text.matchAll(/\{(\w+)\}/g)) {
      if (/^\d+$/.test(symbol)) cost.total += Number(symbol);
      else { cost.total++; cost.symbols.push(symbol); }
    }
  }
  return { needed, pieces, cost: costs.length === Math.max(1, ids.length) ? cost : null, damage, unsupported };
}

// Maximum bipartite matching. A dual land can pay one pip only, and a
// previously assigned dual may have to move to free a scarce color.
export function matchedSymbols(sources: Source[], symbols: string[]) {
  const assigned = sources.map(() => -1);
  function assign(pip: number, seen: Set<number>): boolean {
    for (let i = 0; i < sources.length; i++) {
      if (seen.has(i) || !sources[i].colors.includes(symbols[pip])) continue;
      seen.add(i);
      if (assigned[i] === -1 || assign(assigned[i], seen)) {
        assigned[i] = pip;
        return true;
      }
    }
    return false;
  }
  let matches = 0;
  for (let i = 0; i < symbols.length && matches < sources.length; i++) {
    if (assign(i, new Set())) matches++;
  }
  return matches;
}

export function validateList(rows: PlanRow[]) {
  if (!rows.some(row => row.section === "MAINBOARD" && !row.isCommander))
    throw new MemberInputError("Add a mainboard card before simulating.");
  if (rows.length > 250 || rows.reduce((n, row) => n + row.quantity, 0) > 500)
    throw new MemberInputError("Simulations support up to 250 rows and 500 copies across all sections.");
}
