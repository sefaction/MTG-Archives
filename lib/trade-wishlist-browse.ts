import type { FoilStatus } from "@prisma/client";
import type { InventoryFilters } from "./inventory-filters";
import { selectTradeCardPrice } from "./trade-value";
import { wishSelect } from "./trade-wishlist-context";
import { flatWishlistParams } from "./wishlist-browse";
import { wishCardMatches, wishCardNameMatches, type WishFilterCard } from "./wishlist-card-filter";

export const tradeWishlistMultiSelect = ["typeTokens", "type", "set", "rarity", "finish", "colors", "colorIdentity"];

const cardKeys = [
  ...tradeWishlistMultiSelect, "cardName", "oracleText", "typeLine", "colorMode", "colorIdentityMode",
  "mvOp", "mv", "mvMin", "mvMax", "manaValueMin", "manaValueMax", "priceMin", "priceMax",
];

// Do not carry a desk draft or history search into card links and suggestions.
export function tradeWishlistParams(params: Record<string, string | string[] | undefined>) {
  return flatWishlistParams(Object.fromEntries(cardKeys.map(key => [key, params[key]])));
}

function needsPrice(filters: InventoryFilters) {
  return filters.priceMin !== undefined || filters.priceMax !== undefined;
}

// Across all tabs the context needs only wishSelect. On the wishlist also
// fetch the suggestion fields and any columns needed by the active filters.
// Full cards, owners and locations are still loaded only for the current page.
export function tradeWishSelect(filters: InventoryFilters | null) {
  const priced = Boolean(filters && needsPrice(filters));
  return {
    ...wishSelect,
    card: { select: {
      name: true, setCode: !!filters, setName: !!filters, typeLine: !!filters,
      rarity: !!filters?.rarities.length, colors: !!filters?.colors.length,
      colorIdentity: !!filters?.colorIdentity.length, manaValue: !!filters?.mvOp,
      oracleText: !!filters?.oracleText, prices: priced,
    } },
    targetInventoryItem: (priced || !!filters?.finishes.length) && { select: { foilStatus: true } },
  } as const;
}

type BrowseWish = {
  card: WishFilterCard & { prices?: unknown };
  targetInventoryItem?: { foilStatus: FoilStatus } | null;
};

// Apply filters to outstanding requests only, keeping the database sort.
// Name suggestions keep every other active filter, like the owner Wishlist.
export function browseTradeWishlist<T extends BrowseWish>(
  outstanding: T[], filters: InventoryFilters, cardName?: string, provider?: string | null,
) {
  const candidates = outstanding.filter(wish => {
    const finish = wish.targetInventoryItem?.foilStatus;
    if (filters.finishes.length && (!finish || !filters.finishes.includes(finish))) return false;
    const price = needsPrice(filters) ? selectTradeCardPrice(wish.card.prices, finish, provider).amount : undefined;
    return wishCardMatches(wish.card, filters, price);
  });
  const sets = new Map(outstanding.map(({ card }) => [card.setCode.toLowerCase(),
    [card.setCode.toUpperCase(), card.setName].filter(Boolean).join(" — ")]));
  return {
    rows: candidates.filter(wish => wishCardNameMatches(wish.card.name, cardName)),
    suggestionNames: [...new Set(candidates.map(wish => wish.card.name))].sort(),
    setOptions: [...sets].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label)),
    typeOptions: [...new Set(outstanding.flatMap(wish => (wish.card.typeLine ?? "").split(/[\s—-]+/)).filter(word => word.length > 2))].sort(),
  };
}
