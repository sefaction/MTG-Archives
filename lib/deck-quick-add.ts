import type { Prisma, PrismaClient } from "@prisma/client";
import { cardNameContains, foldCardName } from "./card-name-search";
import { leagueInventoryItemWhere } from "./commander-league-inventory";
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

/**
 * One printing for each matching card name: the one already in the deck, then
 * one the owner has free, then the cheapest. A League deck only offers League
 * cards, and a season deck only its own player's cards and basic lands.
 */
export async function searchDeckQuickAdd(db: Db, input: {
  deckId: string;
  query: string;
  ownerPlayerId: string | null;
  league: { id: string; season: boolean } | null;
}): Promise<QuickAddOption[]> {
  const folded = foldCardName(input.query);
  if (folded.length < 2) return [];
  const { league, ownerPlayerId } = input;
  if (league?.season && !ownerPlayerId) return [];

  const stock = league ? await db.inventoryItem.findMany({
    where: {
      ...leagueInventoryItemWhere(league.id),
      quantity: { gt: 0 },
      card: cardNameContains(input.query),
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
    : (await searchQuickAddNames(db, input.query)).map((row) => row.name);
  if (!names.length) return [];

  const printings = await db.card.findMany({
    where: league
      ? { name: { in: names }, OR: [{ id: { in: [...new Set(stock.map((item) => item.cardId))] } }, ...(lands.length ? [basicLandWhere([...lands])] : [])] }
      : { name: { in: names }, AND: [{ OR: [{ digital: false }, { digital: null }] }, { OR: [{ layout: null }, { layout: { notIn: notCards } }] }] },
    select: choice,
  });
  const ids = printings.map((card) => card.id);
  const [items, listed] = await Promise.all([
    ownerPlayerId ? db.inventoryItem.findMany({
      where: { currentOwnerId: ownerPlayerId, quantity: { gt: 0 }, card: { name: { in: names } },
        ...(league ? leagueInventoryItemWhere(league.id) : {}) },
      select: { cardId: true, quantity: true, location: { select: { kind: true } } },
    }) : [],
    db.deckCard.findMany({ where: { deckId: input.deckId, cardId: { in: ids } }, select: { cardId: true } }),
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
