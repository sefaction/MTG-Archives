import type { PlaytestCard } from "./playtest";

/** Counters the table understands. Any other name can be used and just counts. */
export const PLUS = "+1/+1", MINUS = "-1/-1", LOYALTY = "Loyalty", DEFENSE = "Defense", LORE = "Lore";

const whole = (value: string | null | undefined) => (value && /^-?\d+$/.test(value) ? Number(value) : null);

function face(card: PlaytestCard) {
  const printing = card.entry.card, side = printing?.cardFaces[card.faceIndex];
  const front = card.faceIndex === 0 ? printing : null;
  return {
    type: side?.typeLine || printing?.typeLine || "",
    power: side?.power ?? front?.power ?? null, toughness: side?.toughness ?? front?.toughness ?? null,
    loyalty: side?.loyalty ?? front?.loyalty ?? null, defense: side?.defense ?? front?.defense ?? null,
  };
}

/** Power and toughness before anything is added: what was set by hand, else what is printed. */
function base(card: PlaytestCard): { power: string; toughness: string } | null {
  if (card.basePt) return { power: String(card.basePt.power), toughness: String(card.basePt.toughness) };
  const { power, toughness } = face(card);
  if (power !== null && toughness !== null) return { power, toughness };
  // A token typed in as "1/1 Soldier" says its own size.
  const typed = !card.entry.card && /^\s*(\d{1,4})\/(\d{1,4})\b/.exec(card.entry.cardName);
  return typed ? { power: typed[1]!, toughness: typed[2]! } : null;
}

export function isCreature(card: PlaytestCard) {
  return Boolean(card.basePt) || /\bcreature\b/i.test(face(card).type) || (!card.entry.card && base(card) !== null);
}

/** The counter the + and − keys change, or null for a plain one. */
export function mainCounter(card: PlaytestCard) {
  const { type } = face(card);
  if (/\bplaneswalker\b/i.test(type)) return LOYALTY;
  if (/\bbattle\b/i.test(type)) return DEFENSE;
  if (/\bsaga\b/i.test(type)) return LORE;
  return isCreature(card) ? PLUS : null;
}

/** Puts on the counters a permanent enters with. Ones already there are kept. */
export function withStartingCounters(card: PlaytestCard): PlaytestCard {
  const main = mainCounter(card), { loyalty, defense } = face(card);
  const count = main === LOYALTY ? whole(loyalty) : main === DEFENSE ? whole(defense) : main === LORE ? 1 : null;
  return main && count && !(main in card.namedCounters)
    ? { ...card, namedCounters: { ...card.namedCounters, [main]: count } } : card;
}

const signed = (value: number) => `${value < 0 ? "−" : "+"}${Math.abs(value)}`;

/** Power and toughness with everything added, and whether that is above or below the printed size. */
export function currentStrength(card: PlaytestCard): { text: string; change: -1 | 0 | 1 } | null {
  const counters = (card.namedCounters[PLUS] ?? 0) - (card.namedCounters[MINUS] ?? 0);
  const power = card.powerModifier + (card.turn?.power ?? 0) + counters;
  const toughness = card.toughnessModifier + (card.turn?.toughness ?? 0) + counters;
  const from = base(card);
  if (!from) return power || toughness ? { text: `${signed(power)}/${signed(toughness)}`, change: power + toughness < 0 ? -1 : 1 } : null;
  // A size such as * is not a number, so what is added is shown beside it.
  const total = (value: string, add: number) => whole(value) === null ? value + (add ? signed(add) : "") : String(whole(value)! + add);
  const printed = face(card);
  const set = card.basePt && whole(printed.power) !== null && whole(printed.toughness) !== null
    ? card.basePt.power - whole(printed.power)! + card.basePt.toughness - whole(printed.toughness)! : 0;
  const sum = power + toughness + set;
  return { text: `${total(from.power, power)}/${total(from.toughness, toughness)}`, change: sum < 0 ? -1 : sum > 0 || power || toughness || card.basePt ? 1 : 0 };
}
