import { compileLocalScryfallQuery } from "./inventory-scryfall-query";

export type PublicInventoryMember = {
  username: string;
  ownerPlayerId: string;
  displayName: string;
  hidePricing: boolean;
  hideDecks: boolean;
  acceptsCardRequests?: boolean;
};

export type PublicInventoryParams = Record<string, string | string[] | undefined>;

// Scope comes from the route's resolved account, never a visitor's query string.
export function scopedPublicInventoryParams(params: PublicInventoryParams, member?: PublicInventoryMember): PublicInventoryParams {
  if (!member) return params;
  const next = { ...params };
  delete next.owner;
  delete next.ownerId;
  delete next.hideDecks;
  delete next.publicInventoryHideDecks;
  if (member.hidePricing) {
    delete next.priceMin;
    delete next.priceMax;
    // Ignore the entire expression if any branch depends on prices. Removing
    // just one clause changes the meaning of OR and negation.
    if (Array.isArray(next.scryfallQuery)) delete next.scryfallQuery;
    else if (next.scryfallQuery) {
      const parsed = compileLocalScryfallQuery(next.scryfallQuery);
      if (parsed.ok && parsed.usesPricing) delete next.scryfallQuery;
    }
    const sorts = Array.isArray(next.sort) ? next.sort : [next.sort];
    if (sorts.some(sort => sort === "preferredPriceLabel" || sort === "priceUsd")) {
      delete next.sort;
      delete next.sortDir;
    }
  }
  return next;
}

// Omit prices from the public client payload as well as the visible controls.
export function publicInventoryRowsWithoutPricing<T extends object>(rows: T[]): T[] {
  return rows.map(row => Object.fromEntries(Object.entries(row).filter(([key]) =>
    !key.startsWith("price") && key !== "preferredPriceLabel",
  )) as T);
}
