import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ENDED_TRADE_STATUSES, PULLABLE_TRADE_STATUSES, viewerSide } from "../lib/trade-pull";

test("held copies go back only for trades that never exchanged", () => {
  for (const status of ENDED_TRADE_STATUSES) assert.ok(!PULLABLE_TRADE_STATUSES.includes(status));
  assert.ok(!ENDED_TRADE_STATUSES.includes("COMPLETED"));
  assert.ok(!ENDED_TRADE_STATUSES.includes("PROPOSED"));
});

test("a member pulls only their own side of a trade", () => {
  const trade = { proposerPlayerId: "p", receiverPlayerId: "r" };
  assert.equal(viewerSide(trade, "p"), "PROPOSER");
  assert.equal(viewerSide(trade, "r"), "RECEIVER");
  assert.equal(viewerSide(trade, "someone else"), null);
});

test("pulling moves a whole line into Trade outgoing under the trade lock", () => {
  const sql = readFileSync("prisma/migrations/20261222130000_trade_pull_origin/migration.sql", "utf8");
  assert.match(sql, /"originItemId" TEXT/);
  assert.match(sql, /"originLocationId" TEXT/);
  assert.match(sql, /"originSection" TEXT/);
  const holding = readFileSync("lib/trade-pull-holding.ts", "utf8");
  assert.match(holding, /viewerSide\(line\.trade, actor\.playerId\) !== line\.side/);
  assert.match(holding, /PULLABLE_TRADE_STATUSES\.includes\(line\.trade\.status\)/);
  // Trade row first, then inventory rows: the same order as trade completion.
  assert.ok(holding.indexOf('FROM "Trade" WHERE') < holding.indexOf('FROM "InventoryItem" WHERE'));
  assert.match(holding, /TRADE_OUTGOING/);
  // The exchange itself is unchanged: pulling never completes or confirms a trade.
  assert.doesNotMatch(holding, /trade\.update|CommittedAt/);
  const list = readFileSync("components/TradePullList.tsx", "utf8");
  assert.match(list, /quantity > 0 \? row\.quantity : 0/);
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
