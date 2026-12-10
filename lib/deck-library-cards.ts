import { DeckSection, type Prisma } from "@prisma/client";
import { calculateDeckColorIdentity } from "./deck-folders";
import { deckSectionSummaryParts } from "./decks";

export const deckLibraryCardSelect = {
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
