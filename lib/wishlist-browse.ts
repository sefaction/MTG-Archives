import { WISHLIST_SOURCE_OPTIONS, wishlistAvailability } from "./wishlist-filter";

export type WishlistParams = Record<string, string | undefined>;
type RawParams = URLSearchParams | Record<string, string | string[] | undefined>;

/**
 * The shared filter panel repeats a key for each checked option
 * (`rarity=rare&rarity=mythic`). Wishlist code passes plain records to server
 * actions and links, so repeated values are joined with commas, which every
 * Wishlist and Inventory filter reader splits again.
 */
export function flatWishlistParams(raw: RawParams): WishlistParams {
  const entries = raw instanceof URLSearchParams ? [...raw.keys()].map(key => [key, raw.getAll(key)] as const)
    : Object.entries(raw).map(([key, value]) => [key, Array.isArray(value) ? value : value === undefined ? [] : [value]] as const);
  const flat: WishlistParams = {};
  for (const [key, values] of entries) {
    const kept = [...new Set(values.map(value => value.trim()).filter(Boolean))];
    if (kept.length) flat[key] = kept.join(",");
  }
  return flat;
}

/**
 * Owner and public Wishlist categories, with the same labels on both pages.
 * The owner's "all" view lists manual wishes and deck needs, the two reasons
 * that share Need, Ready and Get; the public page lists every shared category.
 */
export const WISHLIST_CATEGORIES = [
  { value: "decks", label: "Deck needs" },
  { value: "members", label: "From members" },
  { value: "sets", label: "Set Completion" },
  { value: "manual", label: "Manual wishes" },
] as const;
export type WishlistCategory = typeof WISHLIST_CATEGORIES[number]["value"];
export type OwnerWishlistReason = "combined" | WishlistCategory | "matches";

export const OWNER_WISHLIST_TABS: ReadonlyArray<{ value: OwnerWishlistReason; label: string }> = [
  { value: "combined", label: "Combined" },
  ...WISHLIST_CATEGORIES,
  { value: "matches", label: "Matches" },
];

export function ownerWishlistReason(params: WishlistParams): OwnerWishlistReason {
  // Older links used `tab` for both the reason and availability.
  const legacy = params.tab === "manual" || params.tab === "decks" ? params.tab : undefined;
  const requested = params.reason ?? legacy;
  return OWNER_WISHLIST_TABS.find(tab => tab.value === requested)?.value ?? "combined";
}

export function ownerWishlistHref(reason: OwnerWishlistReason) {
  return reason === "combined" ? "/wishlist" : `/wishlist?reason=${reason}`;
}

export function hrefWithout(path: string, params: WishlistParams, keys: string[]) {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value && key !== "page" && !keys.includes(key)) next.set(key, value);
  const query = next.toString();
  return query ? `${path}?${query}` : path;
}

export type WishlistFilterChip = { key: string; label: string; value: string; href: string };

/** Chips for the Wishlist-only filters; the shared panel adds card filters. */
export function wishlistFilterChips(path: string, params: WishlistParams): WishlistFilterChip[] {
  const chips: WishlistFilterChip[] = [];
  const add = (key: string, label: string, value: string | undefined, also: string[] = []) => {
    if (value) chips.push({ key, label, value, href: hrefWithout(path, params, [key, ...also]) });
  };
  const availability = wishlistAvailability(params);
  if (availability !== "all") add(params.availability ? "availability" : "tab", "Availability",
    availability === "available" ? "Ready" : "Get", ["availability", "tab"]);
  add("q", "Text", params.q);
  add("source", "Source", WISHLIST_SOURCE_OPTIONS.find(option => option.value === params.source)?.label ?? params.source);
  add("deck", "Deck", params.deck);
  add("member", "Member", params.member);
  add("priority", "Priority", params.priority);
  add("color", "Color identity", params.color);
  add("manaMin", "Mana value", params.manaMin && `>= ${params.manaMin}`);
  add("manaMax", "Mana value", params.manaMax && `<= ${params.manaMax}`);
  add("missingOnly", "Availability", params.missingOnly && "Get only");
  add("availableToCommit", "Availability", params.availableToCommit && "Ready only");
  return chips;
}

const SHARED_FILTER_KEYS = ["cardName", "oracleText", "typeLine", "type", "typeTokens", "set", "rarity", "finish", "colors",
  "colorMode", "colorIdentity", "colorIdentityMode", "mvOp", "mv", "mvMin", "mvMax", "manaValueMin", "manaValueMax",
  "priceMin", "priceMax", "language"];
const WISHLIST_FILTER_KEYS = ["availability", "tab", "q", "source", "deck", "member", "priority", "color", "manaMin", "manaMax",
  "missingOnly", "availableToCommit"];

export function hasWishlistFilters(params: WishlistParams) {
  return [...SHARED_FILTER_KEYS, ...WISHLIST_FILTER_KEYS].some(key => key === "tab"
    ? params.tab === "available" || params.tab === "missing" : Boolean(params[key]));
}

/** The view choices a filter change keeps: category, page size, sort and layout. */
export const WISHLIST_PRESERVED_PARAMS = ["reason", "category", "viewMode", "cardSize"];
