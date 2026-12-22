import { parseInventoryFilters, inventoryCardMatchesPostFilters, type InventoryFilters } from "./inventory-filters";
import { foldCardName } from "./card-name-search";

type Params = Record<string, string | string[] | undefined>;

// The card fields every Wishlist row can supply, whatever its category.
export type WishFilterCard = {
  name: string;
  typeLine?: string | null;
  oracleText?: string | null;
  setCode: string;
  setName?: string | null;
  rarity?: string | null;
  colorIdentity?: unknown;
  colors?: unknown;
  manaValue?: number | null;
};

const lower = (value: unknown) => String(value ?? "").toLowerCase();

/**
 * Wishlist pages share Inventory's filter panel, so they read the same
 * parameter names (`typeTokens`, `set`, `rarity`, `colors`, `mvOp`, ...).
 * The card name stays separate: each page applies it with its own search.
 */
export function wishlistCardFilters(params: Params): InventoryFilters {
  return parseInventoryFilters({ ...params, cardName: undefined, name: undefined });
}

export function hasWishlistCardFilters(filters: InventoryFilters) {
  return Boolean(filters.oracleText || filters.typeLine || filters.types.length || filters.typeTokens.length ||
    filters.sets.length || filters.rarities.length || filters.colors.length || filters.colorIdentity.length ||
    filters.mvOp || filters.priceMin !== undefined || filters.priceMax !== undefined);
}

function manaValueMatches(value: number | null | undefined, filters: InventoryFilters) {
  if (!filters.mvOp) return true;
  if (filters.mvOp === "between") {
    if (filters.mvMin === undefined && filters.mvMax === undefined) return true;
    if (value == null) return false;
    return (filters.mvMin === undefined || value >= filters.mvMin) && (filters.mvMax === undefined || value <= filters.mvMax);
  }
  if (filters.mv === undefined) return true;
  if (value == null) return false;
  switch (filters.mvOp) {
    case "eq": return value === filters.mv;
    case "lt": return value < filters.mv;
    case "lte": return value <= filters.mv;
    case "gt": return value > filters.mv;
    case "gte": return value >= filters.mv;
  }
}

/**
 * In-memory version of Inventory's card filters for Wishlist rows. `price` is
 * the row's own estimate (Wishlist prices follow the wish, not a stock lot);
 * pass `undefined` when the row has no price and a price filter must exclude it.
 */
export function wishCardMatches(card: WishFilterCard, filters: InventoryFilters, price?: number | null) {
  if (filters.oracleText && !lower(card.oracleText).includes(filters.oracleText.toLowerCase())) return false;
  if (filters.typeLine && !lower(card.typeLine).includes(filters.typeLine.toLowerCase())) return false;
  const typeLine = lower(card.typeLine);
  if (!filters.types.every(type => typeLine.includes(type))) return false;
  if (!filters.typeTokens.every(type => typeLine.includes(type.toLowerCase()))) return false;
  if (filters.sets.length && !filters.sets.some(set => lower(card.setCode) === set || lower(card.setName).includes(set))) return false;
  if (filters.rarities.length && !filters.rarities.includes(lower(card.rarity))) return false;
  if (!manaValueMatches(card.manaValue, filters)) return false;
  if (!inventoryCardMatchesPostFilters({ colorIdentity: card.colorIdentity, colors: card.colors }, { ...filters, priceMin: undefined, priceMax: undefined, keyword: undefined })) return false;
  if (filters.priceMin !== undefined && (price == null || price < filters.priceMin)) return false;
  if (filters.priceMax !== undefined && (price == null || price > filters.priceMax)) return false;
  return true;
}

export function wishCardNameMatches(name: string, query: string | undefined) {
  return !query?.trim() || foldCardName(name).includes(foldCardName(query));
}
