import { z } from "zod";
import { foldCardName } from "./card-name-search";
import { MemberInputError } from "./connector-input-error";
import {
  cardIdentity, describeLot, id, page, paging, poolFields, readAvailability, recentFields,
  recentlyAcquired, type AvailableLot, type Member, type Tx,
} from "./connector-availability-stock";

const text = z.string().trim().min(1).max(200);
export const availableCardsInput = z.object({
  ...poolFields, ...recentFields, ...paging,
  mode: z.enum(["any", "printing"]).default("any"),
  cardId: id.optional(), name: text.optional(), rulesText: text.optional(), typeLine: text.optional(),
  colorIdentity: z.array(z.enum(["W", "U", "B", "R", "G"])).max(5).optional()
    .describe("Allowed colors, including colorless cards. Use an empty list for only colorless."),
  manaCost: text.optional(), minManaValue: z.number().nonnegative().optional(), maxManaValue: z.number().nonnegative().optional(),
  format: z.string().trim().regex(/^[A-Za-z0-9_]{1,40}$/).optional(),
  minPriceUsd: z.number().nonnegative().optional(), maxPriceUsd: z.number().nonnegative().optional(),
  usableOnly: z.boolean().default(true),
}).strict();
type Search = z.infer<typeof availableCardsInput>;
type Card = AvailableLot["card"];

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
const label = (value: unknown) => typeof value === "string" ? value : "";

function faces(card: Card) {
  return Array.isArray(card.cardFaces) ? card.cardFaces.map(raw => {
    const face = record(raw);
    return { name: label(face.name), typeLine: label(face.type_line ?? face.typeLine),
      oracleText: label(face.oracle_text ?? face.oracleText), manaCost: label(face.mana_cost ?? face.manaCost) };
  }) : [];
}

export function matchesSearch(card: Card, query: Search) {
  const sides = [card, ...faces(card)];
  for (const [key, needle] of [["name", query.name], ["oracleText", query.rulesText],
    ["typeLine", query.typeLine], ["manaCost", query.manaCost]] as const) {
    if (needle && !sides.some(side => foldCardName(side[key] ?? "").includes(foldCardName(needle)))) return false;
  }
  if (query.minManaValue !== undefined && (card.manaValue === null || card.manaValue < query.minManaValue)) return false;
  if (query.maxManaValue !== undefined && (card.manaValue === null || card.manaValue > query.maxManaValue)) return false;
  if (query.colorIdentity && (!Array.isArray(card.colorIdentity) ||
    !card.colorIdentity.every(color => query.colorIdentity!.some(match => match === color)))) return false;
  const legality = query.format && record(card.legalities)[query.format.toLowerCase()];
  return !query.format || legality === "legal" || legality === "restricted";
}

export function totals(lots: AvailableLot[]) {
  return lots.reduce((s, lot) => {
    s.owned += lot.quantity;
    s.committed += lot.committed;
    s.reserved += lot.reserved;
    s.reservedInDeck += lot.reservedInDeck;
    s.restricted += lot.restricted;
    s.usable += lot.usable;
    return s;
  }, { owned: 0, committed: 0, reserved: 0, reservedInDeck: 0, restricted: 0, usable: 0 });
}

export function groupLots(lots: AvailableLot[], byPrinting = false) {
  const groups = new Map<string, AvailableLot[]>();
  for (const lot of lots) {
    const key = byPrinting ? lot.cardId : lot.identity;
    const group = groups.get(key);
    if (group) group.push(lot);
    else groups.set(key, [lot]);
  }
  return groups;
}

function describeGroup(identity: string, lots: AvailableLot[], format?: string) {
  const { card } = lots[0];
  const sides = faces(card);
  const legality = format ? record(card.legalities)[format.toLowerCase()] : undefined;
  const unknown = [
    ...(!card.oracleId ? ["oracleId"] : []), ...(!Array.isArray(card.games) ? ["games"] : []),
    ...(!card.oracleText && !sides.some(side => side.oracleText) ? ["rulesText"] : []),
    ...(card.manaValue === null ? ["manaValue"] : []),
    ...(!Array.isArray(card.colorIdentity) ? ["colorIdentity"] : []),
    ...(!card.legalities ? ["legalities"] : []),
  ];
  const ordered = lots.slice().sort((a, b) => b.usable - a.usable || a.id.localeCompare(b.id));
  return {
    identity, name: card.name, oracleId: card.oracleId, typeLine: card.typeLine,
    oracleText: card.oracleText, faces: sides, manaCost: card.manaCost, manaValue: card.manaValue,
    colorIdentity: card.colorIdentity, legality, unknown, ...totals(lots),
    stacks: ordered.slice(0, 20).map(lot => ({ ...describeLot(lot), ...totals([lot]) })),
    omittedStacks: Math.max(0, lots.length - 20),
  };
}

export async function searchAvailableCards(tx: Tx, user: Member, query: Search) {
  if ((query.minManaValue ?? 0) > (query.maxManaValue ?? Infinity) ||
    (query.minPriceUsd ?? 0) > (query.maxPriceUsd ?? Infinity))
    throw new MemberInputError("Minimum cannot exceed maximum.");
  const target = query.cardId && query.mode === "any"
    ? await tx.card.findUnique({ where: { id: query.cardId }, select: { oracleId: true, name: true } })
    : null;
  const matching = (await readAvailability(tx, user, query)).filter(lot => {
    if (query.cardId && (target ? lot.identity !== cardIdentity(target.oracleId, target.name) : lot.cardId !== query.cardId)) return false;
    if (query.minPriceUsd !== undefined || query.maxPriceUsd !== undefined) {
      if (lot.quote?.currency !== "USD" || lot.quote.amount < (query.minPriceUsd ?? 0) ||
        lot.quote.amount > (query.maxPriceUsd ?? Infinity)) return false;
    }
    return matchesSearch(lot.card, query);
  });
  const eligible = await recentlyAcquired(tx, user, matching, query);
  const groups = [...groupLots(eligible, query.mode === "printing")]
    .filter(([, lots]) => !query.usableOnly || lots.some(lot => lot.usable > 0))
    .sort(([a, left], [b, right]) => left[0].card.name.localeCompare(right[0].card.name) || a.localeCompare(b));
  const result = page(groups, query);
  return {
    ...result, rows: result.rows.map(([key, lots]) => describeGroup(key, lots, query.format)),
    totals: totals(groups.flatMap(([, lots]) => lots)), matchingBeforeUsableFilter: totals(eligible),
    policy: "Reserved excludes the overlap reservedInDeck already counted as committed. Restricted stock cannot be pulled. Unknown quotes are null.",
  };
}
