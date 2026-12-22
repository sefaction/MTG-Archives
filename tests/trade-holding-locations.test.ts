import assert from "node:assert/strict";
import test from "node:test";
import {
  isDestinationLocationKind, isHeldLocationKind, isLockedSourceLocation, isTradeHoldingKind, tradeHoldingKinds, tradeHoldingName,
} from "../lib/location-kinds";
import { ordinaryTradeStock } from "../lib/trade-inventory";

test("Trade outgoing is held like a deck; Trade received is an inbox of free copies", () => {
  assert.deepEqual([...tradeHoldingKinds], ["TRADE_OUTGOING", "TRADE_RECEIVED"]);
  for (const kind of tradeHoldingKinds) assert.equal(isTradeHoldingKind(kind), true);
  assert.equal(isHeldLocationKind("TRADE_OUTGOING"), true);
  assert.equal(isHeldLocationKind("DECK"), true);
  assert.equal(isHeldLocationKind("TRADE_RECEIVED"), false);
  assert.equal(isTradeHoldingKind("DECK"), false);
  for (const kind of ["NORMAL", null, undefined, ""]) assert.equal(isHeldLocationKind(kind), false);
  assert.equal(tradeHoldingName("TRADE_OUTGOING"), "Trade outgoing");
  assert.equal(tradeHoldingName("TRADE_RECEIVED"), "Trade received");
});

test("neither holding location is a destination, and only Trade received copies can be moved out", () => {
  for (const kind of ["DECK", "TRADE_OUTGOING", "TRADE_RECEIVED"]) assert.equal(isDestinationLocationKind(kind), false);
  assert.equal(isDestinationLocationKind("NORMAL"), true);
  assert.equal(isLockedSourceLocation({ kind: "TRADE_RECEIVED", systemManaged: true }), false);
  assert.equal(isLockedSourceLocation({ kind: "TRADE_OUTGOING", systemManaged: true }), true);
  assert.equal(isLockedSourceLocation({ kind: "DECK", systemManaged: true }), true);
  assert.equal(isLockedSourceLocation({ kind: "NORMAL", systemManaged: true }), true);
  assert.equal(isLockedSourceLocation({ kind: "NORMAL", systemManaged: false }), false);
  assert.equal(isLockedSourceLocation(null), false);
});

test("tradeable stock excludes Trade outgoing and league season storage in one NOT", () => {
  assert.deepEqual(Object.keys(ordinaryTradeStock).sort(), ["NOT", "seasonCopy"]);
  assert.equal(ordinaryTradeStock.seasonCopy, null);
  const excluded = ordinaryTradeStock.NOT.location.OR;
  assert.ok(excluded.some(clause => "commanderLeagueLinks" in clause));
  assert.ok(excluded.some(clause => "kind" in clause && !!clause.kind?.in.includes("TRADE_OUTGOING") && !clause.kind?.in.includes("TRADE_RECEIVED")));
});
