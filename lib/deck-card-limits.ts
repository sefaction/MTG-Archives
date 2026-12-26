import { Prisma, type DeckFormat } from "@prisma/client";
import { deckFormatLabel } from "./decks";

const COLORS = ["W", "U", "B", "R", "G"];
const COLOR_NAMES = ["white", "blue", "black", "red", "green"];
/** What a card must be to fit a deck. Null means no limit. */
export type DeckCardLimits = { colors: string[] | null; format: string | null };

/** The commander's colors and the format's legal cards. A League decides which cards are allowed, so its decks only get the colors. */
export function deckCardLimits(
  deck: { format: DeckFormat; league: boolean },
  commanders: { card: { colorIdentity: unknown } | null }[],
): DeckCardLimits {
  const identities = commanders.map((row) => row.card?.colorIdentity);
  return {
    colors: identities.length && identities.every(Array.isArray) ? [...new Set(identities.flat().map(String))] : null,
    format: deck.league || deck.format === "CASUAL" || deck.format === "OTHER" ? null : deck.format.toLowerCase(),
  };
}

/** Said beside the checkbox, such as "Commander legal, black and green". */
export function deckLimitsLabel({ colors, format }: DeckCardLimits) {
  const names = COLOR_NAMES.filter((_, index) => colors?.includes(COLORS[index]));
  return [
    format && `${deckFormatLabel(format.toUpperCase() as DeckFormat)} legal`,
    colors && (names.length ? new Intl.ListFormat("en").format(names) : "colorless"),
  ].filter(Boolean).join(", ");
}

/** Color identities inside these colors. -1 marks unusual catalog data, which is never hidden. */
function identityMasks(colors: string[]) {
  const allowed = COLORS.reduce((mask, color, index) => mask | (colors.includes(color) ? 1 << index : 0), 0);
  return [-1, ...Array.from({ length: 32 }, (_, mask) => mask).filter((mask) => (mask & ~allowed) === 0)];
}

export function deckLimitsWhere({ colors, format }: DeckCardLimits): Prisma.CardWhereInput {
  return { AND: [
    ...(colors ? [{ inventoryIdentityMask: { in: identityMasks(colors) } }] : []),
    ...(format ? [{ OR: [
      ...["legal", "restricted"].map((status) => ({ legalities: { path: [format], equals: status } })),
      { legalities: { equals: Prisma.DbNull } },
    ] }] : []),
  ] };
}

/** The same limits as SQL conditions on "Card". */
export function deckLimitsSql({ colors, format }: DeckCardLimits) {
  return Prisma.sql`${colors ? Prisma.sql`AND "inventoryIdentityMask" IN (${Prisma.join(identityMasks(colors))})` : Prisma.empty}
    ${format ? Prisma.sql`AND (legalities IS NULL OR legalities->>${format} IN ('legal', 'restricted'))` : Prisma.empty}`;
}
