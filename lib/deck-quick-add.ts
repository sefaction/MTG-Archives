import type { Prisma, PrismaClient } from "@prisma/client";
import { cardNameContains, foldCardName } from "./card-name-search";
import { leagueInventoryItemWhere } from "./commander-league-inventory";
import { deckLimitsSql, deckLimitsWhere, type DeckCardLimits } from "./deck-card-limits";
import { matchingInventoryQueryCardIds } from "./inventory-query-metadata";
import { compileCatalogQuery } from "./inventory-scryfall-query";
import { compareCheapestPlayableCards } from "./deck-search";
import { basicLandNames, basicLandWhere } from "./league-deck-cards";
import { isHeldLocationKind } from "./location-kinds";
import { searchQuickAddNames } from "./quick-add-catalog";
import type { QuickAddOption } from "./deck-quick-add-rows";

type Db = Pick<PrismaClient, "$queryRaw" | "card" | "inventoryItem" | "deckCard">;
const LIMIT = 12;
const notCards = ["token", "double_faced_token", "emblem", "art_series"];
const choice = {
  id: true, name: true, prices: true, digital: true, lang: true, oversized: true, layout: true,
  setType: true, games: true, releasedAt: true, setCode: true, collectorNumber: true,
} satisfies Prisma.CardSelect;

type League = { id: string; season: boolean } | null;
type Search = { deckId: string; query: string; ownerPlayerId: string | null; league: League };
type Limits = DeckCardLimits | null;
const paperCards: Prisma.CardWhereInput = {
  AND: [{ OR: [{ digital: false }, { digital: null }] }, { OR: [{ layout: null }, { layout: { notIn: notCards } }] }],
};
/** "t:elf" or "cmc<=3". A name such as "Circle of Protection: Red" has a space after the colon. */
const hasFilter = (query: string) => /(?:^|[\s(-])[a-z]+(?:!=|<=|>=|[:=<>])\S/i.test(query);
const FILTER_LIMIT = 40;
const FILTER_BATCH = 500;

export type DeckCardSearch = {
  options: QuickAddOption[];
  /** The text used filters, so the box keeps it for the next card. */
  filtered?: boolean;
  more?: boolean;
  /** Cards matched, but none of them fit the deck. */
  hidden?: boolean;
  error?: string;
};

/** The add box: a name, or filters in Scryfall's syntax, held to the deck's colors and format when asked. */
export async function searchDeckCards(db: Db, input: Search & { limits: Limits }): Promise<DeckCardSearch> {
  const { limits, ...search } = input;
  if (hasFilter(input.query)) {
    const result = await searchByFilter(db, search, limits);
    if (!limits || result.error || result.options.length) return result;
    return { ...result, hidden: (await searchByFilter(db, search, null)).options.length > 0 };
  }
  const options = await searchDeckQuickAdd(db, search, limits);
  const exact = (option: QuickAddOption) => foldCardName(option.name) === foldCardName(input.query);
  if (!limits || options.some(exact)) return { options };
  // A card typed in full is still offered, and says it does not fit, so Enter never adds a different card.
  const anywhere = await searchDeckQuickAdd(db, search);
  const named = anywhere.find(exact);
  if (named) return { options: [{ ...named, outside: true }, ...options] };
  return { options, hidden: !options.length && anywhere.length > 0 };
}

async function searchByFilter(db: Db, input: Search, limits: Limits): Promise<DeckCardSearch> {
  const { league, ownerPlayerId } = input;
  // Scryfall reads id:bg as "fits in black and green". Inventory's own filter reads it as "has both".
  const compiled = compileCatalogQuery(input.query.replace(/(^|[\s(-])(id|ci|identity):/gi, "$1$2<="));
  if (!compiled.ok) return { options: [], filtered: true, error: compiled.error.replace(/^[^:]*locally: /, "") };
  if (league?.season && !ownerPlayerId) return { options: [], filtered: true };
  const fits: Prisma.CardWhereInput = { AND: [compiled.narrow, limits ? deckLimitsWhere(limits) : {}] };
  const stock = ownerPlayerId || league ? await db.inventoryItem.findMany({
    where: {
      quantity: { gt: 0 }, card: fits,
      ...(league ? leagueInventoryItemWhere(league.id) : {}),
      ...(!league || league.season ? { currentOwnerId: ownerPlayerId! } : {}),
    },
    distinct: ["cardId"],
    select: { cardId: true, card: { select: { name: true } } },
  }) : [];
  const from: Prisma.CardWhereInput = league
    ? { OR: [{ id: { in: stock.map((item) => item.cardId) } }, ...(league.season ? [basicLandWhere([...basicLandNames])] : [])] }
    : paperCards;
  const where: Prisma.CardWhereInput = { AND: [from, fits] };

  const printings = new Map<string, string[]>();
  for (const card of await db.card.findMany({ where, select: { id: true, name: true } })) {
    const ids = printings.get(card.name);
    if (!ids) printings.set(card.name, [card.id]);
    else if (!compiled.sameOnEveryPrinting) ids.push(card.id);
  }
  // Cards the owner has come first, then by name.
  const owned = new Set(stock.map((item) => item.card.name));
  const queue = [...printings.keys()].sort((a, b) => Number(owned.has(b)) - Number(owned.has(a)) || a.localeCompare(b));
  const names: string[] = [];
  const matching: string[] = [];
  for (let next = 0; next < queue.length && names.length <= FILTER_LIMIT;) {
    const batch: string[] = [];
    const first = next;
    while (next < queue.length && batch.length < FILTER_BATCH) batch.push(...printings.get(queue[next++])!);
    const found = new Set(await matchingInventoryQueryCardIds(db, batch, compiled.matches, compiled.metadata));
    for (const name of queue.slice(first, next)) if (printings.get(name)!.some((id) => found.has(id))) names.push(name);
    matching.push(...found);
  }
  const shown = names.slice(0, FILTER_LIMIT);
  const options = await chooseOptions(db, input, shown,
    compiled.sameOnEveryPrinting ? { AND: [from, limits ? deckLimitsWhere(limits) : {}] } : { id: { in: matching } });
  return { options, filtered: true, more: names.length > shown.length };
}

/**
 * One printing for each matching card name: the one already in the deck, then
 * one the owner has free, then the cheapest. A League deck only offers League
 * cards, and a season deck only its own player's cards and basic lands.
 */
export async function searchDeckQuickAdd(db: Db, input: Search, limits: Limits = null): Promise<QuickAddOption[]> {
  const folded = foldCardName(input.query);
  if (folded.length < 2) return [];
  const { league, ownerPlayerId } = input;
  if (league?.season && !ownerPlayerId) return [];
  const fits = limits ? deckLimitsWhere(limits) : {};

  const stock = league ? await db.inventoryItem.findMany({
    where: {
      ...leagueInventoryItemWhere(league.id),
      quantity: { gt: 0 },
      card: { AND: [cardNameContains(input.query), fits] },
      ...(league.season ? { currentOwnerId: ownerPlayerId! } : {}),
    },
    select: { cardId: true, card: { select: { name: true } } },
  }) : [];
  const lands = league?.season ? basicLandNames.filter((name) => foldCardName(name).startsWith(folded)) : [];
  const names = league
    ? [...new Set([...lands, ...stock.map((item) => item.card.name)])]
        .sort((a, b) => Number(foldCardName(b).startsWith(folded)) - Number(foldCardName(a).startsWith(folded)) ||
          a.length - b.length || a.localeCompare(b))
        .slice(0, LIMIT)
    : (await searchQuickAddNames(db, input.query, limits ? deckLimitsSql(limits) : undefined)).map((row) => row.name);
  return chooseOptions(db, input, names, { AND: [fits, league
    ? { OR: [{ id: { in: [...new Set(stock.map((item) => item.cardId))] } }, ...(lands.length ? [basicLandWhere([...lands])] : [])] }
    : paperCards] });
}

/** The best printing for each name, in the order given. */
async function chooseOptions(db: Db, { deckId, league, ownerPlayerId }: Search, names: string[], from: Prisma.CardWhereInput): Promise<QuickAddOption[]> {
  if (!names.length) return [];
  const printings = await db.card.findMany({
    where: { AND: [{ name: { in: names } }, from] },
    select: choice,
  });
  const ids = printings.map((card) => card.id);
  const [items, listed] = await Promise.all([
    ownerPlayerId ? db.inventoryItem.findMany({
      where: { currentOwnerId: ownerPlayerId, quantity: { gt: 0 }, card: { name: { in: names } },
        ...(league ? leagueInventoryItemWhere(league.id) : {}) },
      select: { cardId: true, quantity: true, location: { select: { kind: true } } },
    }) : [],
    db.deckCard.findMany({ where: { deckId, cardId: { in: ids } }, select: { cardId: true } }),
  ]);
  const owned = new Map<string, number>();
  for (const item of items)
    if (!isHeldLocationKind(item.location?.kind)) owned.set(item.cardId, (owned.get(item.cardId) ?? 0) + item.quantity);
  const inDeck = new Set(listed.map((row) => row.cardId));
  const chosen = names.flatMap((name) => {
    const best = printings.filter((card) => card.name === name).sort((a, b) =>
      Number(inDeck.has(b.id)) - Number(inDeck.has(a.id)) ||
      Number(owned.has(b.id)) - Number(owned.has(a.id)) ||
      compareCheapestPlayableCards(a, b))[0];
    return best ? [best.id] : [];
  });
  const cards = new Map((await db.card.findMany({
    where: { id: { in: chosen } },
    select: {
      id: true, name: true, manaCost: true, cardFaces: true, layout: true, typeLine: true, setCode: true,
      setName: true, collectorNumber: true, rarity: true, prices: true, imageUri: true, imageUris: true,
      manaValue: true, colorIdentity: true, colors: true, artist: true,
    },
  })).map((card) => [card.id, card]));
  return chosen.flatMap((id) => {
    const card = cards.get(id);
    return card ? [{ cardId: id, name: card.name, owned: owned.get(id) ?? 0, card: { ...card, manaFaces: null } }] : [];
  });
}
