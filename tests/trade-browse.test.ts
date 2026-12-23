import assert from "node:assert/strict";
import test from "node:test";
import { inventorySortHref } from "../components/inventorySortNavigation";
import { canonicalBrowseQuery } from "../lib/list-browse";
import {
  readTradeHistory, tradeHistoryOrderBy, tradeHistorySortOptions, tradeHistoryWhere,
  tradeVisibilityWhere, tradeWishlistOrderBy,
} from "../lib/trade-browse";
import {
  browseTradeWishlist, tradeWishlistMultiSelect, tradeWishlistParams, tradeWishSelect,
} from "../lib/trade-wishlist-browse";
import { wishlistCardFilters } from "../lib/wishlist-card-filter";

test("history sort links keep old search/status links scoped and restart at the first page", () => {
  const href = inventorySortHref("/trades", "view=history&historyQ=Anna&historyStatus=CANCELED&pageSize=10&page=2",
    "receiver", "asc", tradeHistorySortOptions.map(option => option.value));
  const query = Object.fromEntries(new URL(href, "https://example.test").searchParams);
  assert.equal(query.view, "history");
  assert.equal(query.page, undefined);
  assert.deepEqual(readTradeHistory(query), { query: "Anna", status: "CANCELLED", page: 1, pageSize: 10 });
  const visibility = tradeVisibilityWhere(false, "me");
  const where = tradeHistoryWhere(visibility, query);
  assert.deepEqual(Array.isArray(where.AND) && where.AND.slice(0, 2), [
    visibility, { status: { in: ["CANCELLED", "CANCELED"] } },
  ]);
  assert.deepEqual(tradeHistoryOrderBy(query), [
    { receiverPlayer: { displayName: "asc" } }, { proposedAt: "desc" }, { id: "desc" },
  ]);
});

test("each view accepts only its sort fields and uses stable database tie breakers", () => {
  assert.deepEqual(tradeHistoryOrderBy({ sort: "cardName", sortDir: "asc" }), [{ proposedAt: "desc" }, { id: "desc" }]);
  assert.deepEqual(tradeWishlistOrderBy({ sort: "receiver", sortDir: "asc" }), [{ updatedAt: "desc" }, { id: "asc" }]);
  assert.deepEqual(tradeWishlistOrderBy({ sort: "quantity", sortDir: "bogus" }), [{ quantity: "desc" }, { id: "asc" }]);
  assert.deepEqual(tradeWishlistOrderBy({ sort: "cardName", sortDir: "asc" }), [{ card: { name: "asc" } }, { id: "asc" }]);
});

test("trade wishlist keeps repeated card filters while discarding ambiguous scalars and desk fields", () => {
  const params = { view: "wishlist", set: ["one", "two"], rarity: ["rare", "mythic"], cardName: "Bolt" };
  assert.equal(canonicalBrowseQuery(params, tradeWishlistMultiSelect), null);
  assert.equal(canonicalBrowseQuery({ ...params, sort: ["cardName", "quantity"] }, tradeWishlistMultiSelect),
    "view=wishlist&set=one&set=two&rarity=rare&rarity=mythic&cardName=Bolt");
  assert.deepEqual(tradeWishlistParams({ ...params, receiverId: "other", offer: "copy:2", historyQ: "private" }),
    { set: "one,two", rarity: "rare,mythic", cardName: "Bolt" });
});

test("wishlist filters and suggestions use only matching requests and the requested copy's price and finish", () => {
  const card = { name: "Áether Bolt", rarity: "rare", oracleText: "Deal damage", typeLine: "Instant", setCode: "foo",
    colors: ["R"], colorIdentity: ["R"], manaValue: 2, prices: { usd: "1", usd_foil: "12" } };
  const foil = { foilStatus: "FOIL" as const };
  const rows = [
    { card, targetInventoryItem: foil },
    { card: { ...card, name: "Another card", rarity: "mythic" }, targetInventoryItem: foil },
    { card: { ...card, name: "Common", rarity: "common" }, targetInventoryItem: foil },
    { card: { ...card, name: "Missing price", prices: {} }, targetInventoryItem: foil },
    { card, targetInventoryItem: null },
  ];
  const filters = wishlistCardFilters({ finish: "foil", priceMin: "10", rarity: ["mythic", "rare"],
    set: "foo", colors: "R", mvOp: "eq", mv: "2", typeTokens: "instant", oracleText: "damage" });
  const result = browseTradeWishlist(rows, filters, "aether");
  assert.deepEqual(result.rows, [rows[0]]);
  assert.deepEqual(result.suggestionNames, ["Another card", "Áether Bolt"]);
  assert.deepEqual(browseTradeWishlist(rows, wishlistCardFilters({})).rows, rows);
  assert.deepEqual(browseTradeWishlist([], filters).suggestionNames, []);
  assert.equal(tradeWishSelect(null).card.select.setCode, false);
  assert.equal(tradeWishSelect(wishlistCardFilters({})).card.select.prices, false);
  assert.equal(tradeWishSelect(filters).card.select.prices, true);
});
