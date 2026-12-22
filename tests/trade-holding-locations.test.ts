import assert from "node:assert/strict";
import test from "node:test";
import { isHeldLocationKind, isTradeHoldingKind, tradeHoldingKinds, tradeHoldingName } from "../lib/location-kinds";
import { ordinaryTradeStock } from "../lib/trade-inventory";

test("trade holding kinds are held, like decks, and ordinary storage is not", () => {
  assert.deepEqual([...tradeHoldingKinds], ["TRADE_OUTGOING", "TRADE_RECEIVED"]);
  for (const kind of tradeHoldingKinds) {
    assert.equal(isTradeHoldingKind(kind), true);
    assert.equal(isHeldLocationKind(kind), true);
  }
  assert.equal(isHeldLocationKind("DECK"), true);
  assert.equal(isTradeHoldingKind("DECK"), false);
  for (const kind of ["NORMAL", null, undefined, ""]) assert.equal(isHeldLocationKind(kind), false);
  assert.equal(tradeHoldingName("TRADE_OUTGOING"), "Trade outgoing");
  assert.equal(tradeHoldingName("TRADE_RECEIVED"), "Trade received");
});

test("tradeable stock excludes trade holding locations and league season storage in one NOT", () => {
  assert.deepEqual(Object.keys(ordinaryTradeStock).sort(), ["NOT", "seasonCopy"]);
  assert.equal(ordinaryTradeStock.seasonCopy, null);
  const excluded = ordinaryTradeStock.NOT.location.OR;
  assert.ok(excluded.some(clause => "commanderLeagueLinks" in clause));
  assert.ok(excluded.some(clause => "kind" in clause && !!clause.kind?.in.includes("TRADE_OUTGOING") && !!clause.kind?.in.includes("TRADE_RECEIVED")));
});
