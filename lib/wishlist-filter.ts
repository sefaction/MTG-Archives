import type { WishlistGroup } from "./wishlist";
import { wishCardMatches, wishCardNameMatches, wishlistCardFilters } from "./wishlist-card-filter";

function textIncludes(value: unknown, query: string) {
  return String(value || "")
    .toLowerCase()
    .includes(query);
}

function colorIdentityLabel(value: unknown) {
  if (Array.isArray(value)) return value.join("").toLowerCase();
  return String(value || "").toLowerCase();
}

function sourceMatches(group: WishlistGroup, source: string) {
  if (!source) return true;
  return group.sourceLabel.toLowerCase() === source.toLowerCase();
}

function priorityMatches(group: WishlistGroup, priority: string) {
  if (!priority) return true;
  return group.sources.manual.some((item) =>
    textIncludes(item.priority, priority.toLowerCase()),
  );
}

function rangeMatches(
  value: number | null | undefined,
  min: string,
  max: string,
) {
  const numeric = value ?? null;
  if (numeric === null) return !min && !max;
  if (min && numeric < Number(min)) return false;
  if (max && numeric > Number(max)) return false;
  return true;
}

type Params = Record<string, string | string[] | undefined>;
const one = (params: Params, key: string) => {
  const value = params[key];
  return (Array.isArray(value) ? value[0] : value) ?? "";
};
const many = (params: Params, key: string) => {
  const value = params[key];
  return (Array.isArray(value) ? value : value ? [value] : [])
    .flatMap((entry) => entry.split(","))
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
};

/** Ready, Get or all. `tab` is the pre-December 2026 name for this filter. */
export function wishlistAvailability(params: Params) {
  const value = one(params, "availability") || one(params, "tab");
  return value === "available" || value === "missing" ? value : "all";
}

export const WISHLIST_SOURCE_OPTIONS = [
  { value: "manual", label: "Manual" },
  { value: "deck", label: "Deck" },
  { value: "manual + deck", label: "Manual + Deck" },
] as const;

// Finish names from the shared panel ("foil") and older free text ("Foil").
const finishName = (value: string) => value.replace(/[^a-z]/g, "");

export function filterWishlistGroups(all: WishlistGroup[], params: Params) {
  const availability = wishlistAvailability(params);
  const q = one(params, "q").trim().toLowerCase();
  const source = one(params, "source");
  const deck = one(params, "deck").trim().toLowerCase();
  const priority = one(params, "priority").trim().toLowerCase();
  const color = one(params, "color").trim().toLowerCase();
  const finishes = many(params, "finish").map(finishName);
  const languages = many(params, "language");
  const cards = wishlistCardFilters(params);
  let groups = all.filter(
    (group) =>
      (availability !== "available" || group.readyQuantity > 0) &&
      (availability !== "missing" || group.getQuantity > 0),
  );
  const cardName = one(params, "cardName").trim();
  if (cardName) groups = groups.filter((group) => wishCardNameMatches(group.card.name, cardName));
  if (q) {
    groups = groups.filter(
      (group) =>
        textIncludes(group.card.name, q) ||
        textIncludes(group.card.typeLine, q) ||
        textIncludes(group.card.oracleText, q) ||
        textIncludes(group.card.setCode, q) ||
        textIncludes(group.card.setName, q) ||
        group.sources.decks.some((need) => textIncludes(need.deckName, q)) ||
        group.sources.manual.some((item) => textIncludes(item.notes, q)),
    );
  }
  groups = groups.filter(
    (group) =>
      sourceMatches(group, source) &&
      (!deck ||
        group.sources.decks.some((need) =>
          textIncludes(need.deckName, deck),
        )) &&
      (!one(params, "missingOnly") || group.getQuantity > 0) &&
      (!one(params, "availableToCommit") || group.readyQuantity > 0) &&
      priorityMatches(group, priority) &&
      (!color ||
        colorIdentityLabel(group.card.colorIdentity).includes(color)) &&
      (!finishes.length ||
        group.sources.manual.some((item) =>
          finishes.includes(finishName(String(item.desiredFinish ?? "").toLowerCase())),
        )) &&
      (!languages.length ||
        group.sources.manual.some((item) =>
          languages.includes(String(item.desiredLanguage ?? "").toLowerCase()),
        )) &&
      wishCardMatches(group.card, cards, group.estimatedPrice) &&
      rangeMatches(
        group.card.manaValue ?? null,
        one(params, "manaMin"),
        one(params, "manaMax"),
      ),
  );
  return groups;
}

export function sortGroups(groups: WishlistGroup[], sort: string) {
  return [...groups].sort((a, b) => {
    switch (sort) {
      case "name":
        return a.card.name.localeCompare(b.card.name);
      case "manual":
        return b.manualQuantity - a.manualQuantity;
      case "deck":
        return b.deckQuantity - a.deckQuantity;
      case "available":
        return b.readyQuantity - a.readyQuantity;
      case "missing":
        return b.getQuantity - a.getQuantity;
      case "price":
        return (b.estimatedGetCost ?? -1) - (a.estimatedGetCost ?? -1);
      case "priority":
        return (a.sources.manual[0]?.priority || "zzz").localeCompare(
          b.sources.manual[0]?.priority || "zzz",
        );
      case "source":
        return a.sourceLabel.localeCompare(b.sourceLabel);
      case "deckName":
        return (a.sources.decks[0]?.deckName || "").localeCompare(
          b.sources.decks[0]?.deckName || "",
        );
      case "rarity":
        return a.card.rarity.localeCompare(b.card.rarity);
      case "set":
        return a.card.setCode.localeCompare(b.card.setCode);
      case "mana":
        return (a.card.manaValue ?? 0) - (b.card.manaValue ?? 0);
      case "need":
      default:
        return (
          b.needQuantity - a.needQuantity ||
          a.card.name.localeCompare(b.card.name)
        );
    }
  });
}
