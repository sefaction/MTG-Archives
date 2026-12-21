import { DeckSection, type Prisma } from "@prisma/client";
import { calculateDeckColorIdentity } from "./deck-folders";
import { deckSectionSummaryParts, isDeckTotalSection, summarizeEffectiveDeckCoverage } from "./decks";
import { isBasicLandCard } from "./card-types";
import { deckRowStock } from "./deck-committed-printings";

export const deckLibraryCardSelect = {
  id: true,
  oracleId: true,
  cardId: true,
  cardName: true,
  quantity: true,
  section: true,
  isCommander: true,
  card: {
    select: {
      colorIdentity: true,
      colors: true,
      typeLine: true,
      cardFaces: true,
      imageUris: true,
      imageUri: true,
    },
  },
} satisfies Prisma.DeckCardSelect;

type LibraryCard = Prisma.DeckCardGetPayload<{
  select: typeof deckLibraryCardSelect;
}>;

export const deckLibraryStockSelect = {
  inventoryItems: {
    where: { quantity: { gt: 0 } },
    select: {
      id: true,
      currentOwnerId: true,
      cardId: true,
      quantity: true,
      card: { select: { id: true, name: true, oracleId: true } },
    },
  },
} satisfies Prisma.InventoryLocationSelect;

type LibraryStock = Prisma.InventoryLocationGetPayload<{ select: typeof deckLibraryStockSelect }>;

export function deckLibraryCommittedCount(deck: {
  cards: LibraryCard[];
  ownerUser: { playerId: string | null };
  deckLocation: LibraryStock | null;
}) {
  const owner = deck.ownerUser.playerId;
  const stock = owner
    ? deck.deckLocation?.inventoryItems.filter(item => item.currentOwnerId === owner) ?? []
    : [];
  // Allocate across all sections before counting the main deck. An exact
  // sideboard match can consume a printing that would also fit the mainboard.
  const { plans } = deckRowStock(deck.cards, stock);
  const committed = new Map(plans.map(plan => [plan.rowId, plan.committed]));
  return summarizeEffectiveDeckCoverage(
    deck.cards.filter(row => isDeckTotalSection(row.section)).map(row => ({
      quantity: row.quantity,
      exactOwned: 0,
      otherOwned: 0,
      committedToThisDeck: committed.get(row.id) ?? 0,
      isBasicLand: isBasicLandCard(row.card),
    })),
  ).effectiveCommitted;
}

function artCrop(card: LibraryCard["card"]) {
  const images = card?.imageUris as {
    art_crop?: string;
    normal?: string;
    small?: string;
  } | null;
  return (
    images?.art_crop ?? images?.normal ?? images?.small ?? card?.imageUri ?? ""
  );
}

export function deckLibraryCardDetails(cards: LibraryCard[], format: string) {
  const commanders = cards.filter(
    (row) => row.isCommander || row.section === DeckSection.COMMANDER,
  );
  const primary = cards.filter(
    (row) =>
      row.section === DeckSection.MAINBOARD ||
      row.section === DeckSection.COMMANDER,
  );
  return {
    colorIdentity: calculateDeckColorIdentity(cards, format),
    cardSummary: deckSectionSummaryParts(cards).join(" · "),
    cardCount: primary.reduce((total, row) => total + row.quantity, 0),
    commanderNames: [
      ...new Set(commanders.map((row) => row.cardName).filter(Boolean)),
    ],
    commanderImages: [
      ...new Set(commanders.map((row) => artCrop(row.card)).filter(Boolean)),
    ],
  };
}
