import { selectTradeCardPrice } from "./trade-value";

export function toTradeBuilderItem(
  item: {
    id: string;
    cardId?: string;
    condition: string;
    foilStatus: string;
    quantity: number;
    card: {
      name: string;
      setCode: string;
      collectorNumber: string;
      imageUri?: string | null;
      imageUris?: unknown;
      typeLine?: string | null;
      colorIdentity?: unknown;
      prices?: unknown;
    };
    location?: { name: string } | null;
  },
  preferredPriceProvider?: string | null,
) {
  const images = item.card.imageUris as {
    small?: string;
    normal?: string;
  } | null;
  const price = selectTradeCardPrice(
    item.card.prices,
    item.foilStatus,
    preferredPriceProvider,
  );
  return {
    id: item.id,
    cardId: item.cardId,
    cardName: item.card.name,
    setCode: item.card.setCode,
    collectorNumber: item.card.collectorNumber,
    condition: item.condition,
    foilStatus: item.foilStatus,
    quantity: item.quantity,
    available: item.quantity,
    imageUri: images?.small ?? images?.normal ?? item.card.imageUri ?? "",
    typeLine: item.card.typeLine ?? "",
    colorIdentity: item.card.colorIdentity,
    priceLabel: price.label,
    priceAmount: price.amount,
    priceProvider: price.provider,
    locationName: item.location?.name ?? "Unassigned",
  };
}
