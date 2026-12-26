import type { PlaytestCard, PlaytestZone } from "@/lib/playtest";
import { getInventoryCardImagePair } from "@/lib/inventory-card-images";

export const zoneLabels: Record<PlaytestZone, string> = {
  library: "Library", hand: "Hand", battlefield: "Battlefield", graveyard: "Graveyard",
  exile: "Exile", commandZone: "Command zone", sideboard: "Sideboard",
};

export function imagePair(card: PlaytestCard) {
  return getInventoryCardImagePair({
    layout: card.entry.card?.layout,
    imageUri: card.entry.card?.imageUri,
    imageSmall: card.entry.card?.imageUris.small,
    cardFaces: card.entry.card?.cardFaces,
  });
}

export function displayedName(card: PlaytestCard) {
  return card.entry.card?.cardFaces[card.faceIndex]?.name ?? card.entry.cardName;
}

export function cardImage(card: PlaytestCard) {
  const images = imagePair(card);
  return card.faceIndex === 1 && images.back ? images.back : images.front;
}
