import assert from "node:assert/strict";
import test from "node:test";
import { buildWishlistView } from "../lib/wishlist";
import { filterWishlistGroups, wishlistAvailability } from "../lib/wishlist-filter";
import { wishCardMatches, wishlistCardFilters } from "../lib/wishlist-card-filter";
import {
  flatWishlistParams,
  hasWishlistFilters,
  ownerWishlistHref,
  ownerWishlistReason,
  wishlistFilterChips,
} from "../lib/wishlist-browse";
import { ownerCategoryOrder } from "../lib/owner-wish-categories";

function card(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id, scryfallId: `${id}-sf`, oracleId: `${id}-oracle`, name: id, manaCost: "{R}", manaValue: 1,
    oracleText: "Deal 3 damage to any target.", typeLine: "Instant", colorIdentity: ["R"], colors: ["R"],
    setCode: "clu", setName: "Ravnica Clue Edition", collectorNumber: "1", rarity: "uncommon", imageUri: null,
    prices: { usd: "1.00" }, ...overrides,
  };
}

const bolt = card("Lightning Bolt");
const angel = card("Serra Angel", { manaValue: 5, typeLine: "Creature — Angel", colorIdentity: ["W"], colors: ["W"],
  oracleText: "Flying, vigilance", setCode: "dom", setName: "Dominaria", rarity: "uncommon", prices: { usd: "0.25" } });
const elves = card("Llanowar Elves", { manaValue: 1, typeLine: "Creature — Elf Druid", colorIdentity: ["G"], colors: ["G"],
  oracleText: "{T}: Add {G}.", setCode: "m19", setName: "Core Set 2019", rarity: "common", prices: { usd: "0.30" } });
const groups = buildWishlistView({
  manualItems: [bolt, angel, elves].map((entry, index) => ({
    id: `wish-${index}`, cardId: entry.id, quantity: 1, priority: index ? "low" : "high", notes: null,
    desiredFinish: index === 1 ? "FOIL" : null, desiredLanguage: index === 2 ? "ja" : null, desiredCondition: null, card: entry,
  })), decks: [], inventoryItems: [],
}).groups;
const names = (params: Record<string, string | undefined>) => filterWishlistGroups(groups, params).map(group => group.card.name).sort();

test("Wishlist filters read the shared Inventory panel's parameter names", () => {
  assert.deepEqual(names({ typeTokens: "Creature" }), ["Llanowar Elves", "Serra Angel"]);
  assert.deepEqual(names({ typeTokens: "Creature,Angel" }), ["Serra Angel"]);
  assert.deepEqual(names({ oracleText: "flying" }), ["Serra Angel"]);
  assert.deepEqual(names({ set: "dom,m19" }), ["Llanowar Elves", "Serra Angel"]);
  assert.deepEqual(names({ rarity: "common" }), ["Llanowar Elves"]);
  assert.deepEqual(names({ colors: "R,W", colorMode: "any" }), ["Lightning Bolt", "Serra Angel"]);
  assert.deepEqual(names({ colorIdentity: "G", colorIdentityMode: "exact" }), ["Llanowar Elves"]);
  assert.deepEqual(names({ mvOp: "gte", mv: "2" }), ["Serra Angel"]);
  assert.deepEqual(names({ mvOp: "between", mvMin: "1", mvMax: "1" }), ["Lightning Bolt", "Llanowar Elves"]);
  assert.deepEqual(names({ priceMax: "0.50" }), ["Llanowar Elves", "Serra Angel"]);
  assert.deepEqual(names({ finish: "foil" }), ["Serra Angel"]);
  assert.deepEqual(names({ language: "JA" }), ["Llanowar Elves"]);
});

test("older Wishlist filter links keep working", () => {
  assert.deepEqual(names({ type: "angel" }), ["Serra Angel"]);
  assert.deepEqual(names({ finish: "Foil" }), ["Serra Angel"]);
  assert.deepEqual(names({ color: "g" }), ["Llanowar Elves"]);
  assert.deepEqual(names({ manaMin: "2" }), ["Serra Angel"]);
  assert.deepEqual(names({ priority: "high" }), ["Lightning Bolt"]);
  assert.equal(wishlistAvailability({ tab: "missing" }), "missing");
  assert.equal(wishlistAvailability({ availability: "available", tab: "missing" }), "available");
  assert.equal(wishlistAvailability({ tab: "manual" }), "all");
});

test("repeated filter values become one comma list, and the reason survives legacy links", () => {
  const flat = flatWishlistParams(new URLSearchParams("rarity=rare&rarity=mythic&rarity=rare&reason=sets&q=+"));
  assert.deepEqual(flat, { rarity: "rare,mythic", reason: "sets" });
  assert.deepEqual(flatWishlistParams({ set: ["dom", "m19"], empty: undefined }), { set: "dom,m19" });
  assert.equal(ownerWishlistReason({ tab: "decks" }), "decks");
  assert.equal(ownerWishlistReason({ reason: "members", tab: "decks" }), "members");
  assert.equal(ownerWishlistReason({ reason: "nonsense" }), "combined");
  assert.equal(ownerWishlistHref("combined"), "/wishlist");
  assert.equal(ownerWishlistHref("sets"), "/wishlist?reason=sets");
});

test("Wishlist-only filters have removable chips and count as active filters", () => {
  const params = { reason: "manual", availability: "missing", deck: "Elves", page: "3", sort: "cardName" };
  const chips = wishlistFilterChips("/wishlist", params);
  assert.deepEqual(chips.map(chip => [chip.label, chip.value]), [["Availability", "Get"], ["Deck", "Elves"]]);
  // A chip drops its own filter and the page, keeping the tab and sort.
  assert.equal(chips[0].href, "/wishlist?reason=manual&deck=Elves&sort=cardName");
  assert.equal(hasWishlistFilters(params), true);
  assert.equal(hasWishlistFilters({ reason: "manual", sort: "cardName", tab: "manual" }), false);
  assert.equal(hasWishlistFilters({ rarity: "rare" }), true);
});

test("card filters for member and Set Completion wishes ignore the card name and handle unpriced rows", () => {
  const filters = wishlistCardFilters({ cardName: "Serra", priceMin: "1" });
  assert.equal(filters.cardName, undefined);
  assert.equal(wishCardMatches({ name: "x", setCode: "dom" }, filters, null), false);
  assert.equal(wishCardMatches({ name: "x", setCode: "dom" }, filters, 2), true);
  assert.equal(wishCardMatches({ name: "x", setCode: "dom", manaValue: null }, wishlistCardFilters({ mvOp: "eq", mv: "3" })), false);
});

test("member and Set Completion tabs sort newest first unless a field is chosen", () => {
  assert.deepEqual(ownerCategoryOrder({}), { field: "updatedAt", direction: "desc" });
  assert.deepEqual(ownerCategoryOrder({ sort: "member" }), { field: "member", direction: "asc" });
  assert.deepEqual(ownerCategoryOrder({ sort: "quantity", sortDir: "asc" }), { field: "quantity", direction: "asc" });
  assert.deepEqual(ownerCategoryOrder({ sort: "locationName" }), { field: "updatedAt", direction: "desc" });
});

test("the client category browser never loads server-only Wishlist queries", async () => {
  const { readFileSync } = await import("node:fs");
  const table = readFileSync("components/WishCategoryTable.tsx", "utf8");
  // owner-wish-categories pulls in Prisma.sql, which throws when bundled for the browser.
  assert.doesNotMatch(table, /lib\/owner-wish-categories"/);
  assert.match(table, /lib\/owner-wish-category-fields"/);
  const fields = readFileSync("lib/owner-wish-category-fields.ts", "utf8");
  assert.doesNotMatch(fields, /^import(?! type)/m);
});
