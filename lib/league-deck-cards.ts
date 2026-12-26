import { DeckSection, type Prisma, type PrismaClient } from "@prisma/client";
import { leagueInventoryItemWhere } from "./commander-league-inventory";
import { isBasicLandCard } from "./card-types";

export const basicLandNames = ["Plains", "Island", "Swamp", "Mountain", "Forest"] as const;

export type LeagueDeckCard = {
  cardId: string;
  name: string;
  typeLine: string;
  manaCost: string | null;
  imageUri: string | null;
  colors: string[];
  owned: number;
  inDeck: number;
};
export type LeagueDeckLand = { cardId: string; name: string; inDeck: number };

type DeckEntry = {
  cardId: string | null;
  cardName: string;
  quantity: number;
  section: DeckSection;
  card: { name: string; typeLine: string } | null;
};

const colorList = (value: unknown) => (Array.isArray(value) ? value.map(String) : []);

/** The player's own League cards, one row per card name, with how many this deck already uses. */
export async function leagueDeckCards(
  db: Pick<PrismaClient, "inventoryItem" | "card">,
  leagueId: string,
  playerId: string,
  entries: DeckEntry[],
) {
  const used = new Map<string, number>();
  for (const entry of entries) {
    if (entry.section === DeckSection.MAYBEBOARD) continue;
    const key = entry.cardName.toLowerCase();
    used.set(key, (used.get(key) ?? 0) + entry.quantity);
  }
  const [stock, lands] = await Promise.all([
    db.inventoryItem.findMany({
      where: { ...leagueInventoryItemWhere(leagueId), currentOwnerId: playerId },
      select: {
        cardId: true,
        quantity: true,
        card: { select: { name: true, typeLine: true, manaCost: true, imageUri: true, colorIdentity: true, cardFaces: true } },
      },
      orderBy: [{ card: { name: "asc" } }, { id: "asc" }],
    }),
    // Basic lands are supplied by the player, so any normal printing will do.
    db.card.findMany({
      where: basicLandWhere([...basicLandNames]),
      select: { id: true, name: true },
      distinct: ["name"],
      orderBy: [{ name: "asc" }, { releasedAt: "desc" }, { id: "asc" }],
    }),
  ]);
  const cards = new Map<string, LeagueDeckCard>();
  for (const item of stock) {
    if (isBasicLandCard(item.card)) continue;
    const key = item.card.name.toLowerCase();
    const row = cards.get(key);
    if (row) row.owned += item.quantity;
    else
      cards.set(key, {
        cardId: item.cardId,
        name: item.card.name,
        typeLine: item.card.typeLine,
        manaCost: item.card.manaCost,
        imageUri: item.card.imageUri,
        colors: colorList(item.card.colorIdentity),
        owned: item.quantity,
        inDeck: used.get(key) ?? 0,
      });
  }
  return {
    cards: [...cards.values()],
    lands: basicLandNames.flatMap((name): LeagueDeckLand[] => {
      // Keep using the printing already in the deck so copies stay on one line.
      const cardId =
        entries.find((entry) => entry.cardId && entry.cardName === name && entry.section === DeckSection.MAINBOARD)?.cardId ??
        lands.find((land) => land.name === name)?.id;
      return cardId ? [{ cardId, name, inDeck: used.get(name.toLowerCase()) ?? 0 }] : [];
    }),
  };
}

export const basicLandWhere = (names?: string[]): Prisma.CardWhereInput => ({
  ...(names ? { name: { in: names } } : {}),
  typeLine: { startsWith: "Basic Land" },
  OR: [{ digital: false }, { digital: null }],
});
