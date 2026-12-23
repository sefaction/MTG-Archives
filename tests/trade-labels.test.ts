import assert from "node:assert/strict";
import test from "node:test";
import { tradeEventLabel, tradeStatusLabel } from "../lib/trade-labels";

test("trade statuses and events read as words, never stored codes", () => {
  assert.equal(tradeStatusLabel("ACCEPTED_PENDING_EXCHANGE"), "Accepted, waiting for the exchange");
  assert.equal(tradeStatusLabel("CANCELED"), "Cancelled");
  assert.equal(tradeEventLabel("proposer_confirmed_physical_exchange"), "Proposer confirmed the exchange");
  assert.equal(tradeEventLabel("cancelled"), "Withdrawn");
  // A code added later still reads as plain words.
  assert.equal(tradeEventLabel("someday_new_event"), "Someday new event");
});
