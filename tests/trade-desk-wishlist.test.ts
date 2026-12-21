import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseTradePrefill, TRADE_PREFILL_LIMIT, tradePrefillParam } from "../lib/trade-prefill";

test("trade desk prefill links round-trip copies and quantities within the limit", () => {
  const lines = Array.from({ length: 60 }, (_, index) => ({ inventoryItemId: `item${index}`, quantity: index % 3 + 1 }));
  const param = tradePrefillParam(lines);
  assert.equal(param.split(",").length, TRADE_PREFILL_LIMIT);
  assert.deepEqual(parseTradePrefill(param), lines.slice(0, TRADE_PREFILL_LIMIT));
  // Repeated parameters and junk are tolerated; ids are deduplicated.
  assert.deepEqual(parseTradePrefill(["a:2,b", "a:1", ""]), [
    { inventoryItemId: "a", quantity: 2 }, { inventoryItemId: "b", quantity: 1 },
  ]);
  assert.deepEqual(parseTradePrefill(undefined), []);
});

test("adding to a trade draft clamps to the copies available", async () => {
  const { draftQuantity } = await import("../components/TradeBuilder");
  assert.equal(draftQuantity({ available: 3 }, 5), 3);
  assert.equal(draftQuantity({ available: 3 }), 1);
  assert.equal(draftQuantity({ available: 3 }, 0), 1);
  assert.equal(draftQuantity({ available: 0 }, 2), 2);
});

test("the trade desk shows Wishlist matches for the selected partner only", () => {
  const page = readFileSync("app/trades/page.tsx", "utf8");
  assert.match(page, /readTradeDeskMatches\(prisma, user\.id, receiverId/);
  // Matches describe the signed-in member, so an admin proposing for another player sees none.
  assert.match(page, /proposerId === user\.playerId/);
  assert.match(page, /readTradePrefill\(prisma, proposerId, params\.offer\)/);
  assert.match(page, /readTradePrefill\(prisma, receiverId, params\.request\)/);
  const matches = readFileSync("lib/wishlist-matches.ts", "utf8");
  assert.match(matches, /scope\.partnerPlayerId \? \{ AND: \{ playerId: scope\.partnerPlayerId \} \}/);
  const desk = readFileSync("lib/trade-desk-matches.ts", "utf8");
  // Printings already listed as member wishes are not shown twice.
  assert.match(desk, /skip\.has\(item\.cardId\)/);
});
