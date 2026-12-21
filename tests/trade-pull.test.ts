import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { pulledQuantity, viewerSide } from "../lib/trade-pull";

test("pull progress is clamped to the trade line and zero clears it", () => {
  assert.equal(pulledQuantity(5, 3), 3);
  assert.equal(pulledQuantity(2.9, 3), 2);
  assert.equal(pulledQuantity(-1, 3), 0);
  assert.equal(pulledQuantity("x", 3), 0);
});

test("a member pulls only their own side of a trade", () => {
  const trade = { proposerPlayerId: "p", receiverPlayerId: "r" };
  assert.equal(viewerSide(trade, "p"), "PROPOSER");
  assert.equal(viewerSide(trade, "r"), "RECEIVER");
  assert.equal(viewerSide(trade, "someone else"), null);
});

test("pull progress is stored per line, removed with it, and never moves stock", () => {
  const sql = readFileSync("prisma/migrations/20261222090000_trade_pull_progress/migration.sql", "utf8");
  assert.match(sql, /REFERENCES "TradeLine"\("id"\) ON DELETE CASCADE/);
  assert.match(sql, /CHECK \("pulledQuantity" > 0\)/);
  const action = readFileSync("app/trades/pull-actions.ts", "utf8");
  assert.match(action, /viewerSide\(line\.trade, user\.playerId\) !== line\.side/);
  assert.match(action, /PULLABLE_TRADE_STATUSES\.includes\(line\.trade\.status\)/);
  assert.doesNotMatch(action, /inventoryItem\.(update|delete|create)|trade\.update/);
});

test("the shared pull workspace hides Card Hunt exclusions for fixed trade stock", () => {
  const workspace = readFileSync("components/PullWorkspace.tsx", "utf8");
  assert.match(workspace, /\{onScope && <details>/);
  assert.match(workspace, /\{onScope && <button/);
  assert.match(workspace, /\{onScope && row\.section && \(/);
  const list = readFileSync("components/TradePullList.tsx", "utf8");
  assert.match(list, /label="Trade pull list"/);
  assert.doesNotMatch(list, /onScope=/);
});
