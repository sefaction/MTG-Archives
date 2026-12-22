import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Next 15.5's client router can leave a switch between two /trades addresses
// suspended for a minute or more (the URL and view never change). Links that
// stay on the Trades page therefore load the whole page instead.
const page = readFileSync(new URL("../app/trades/page.tsx", import.meta.url), "utf8");

test("Trades links that stay on /trades are plain page loads", () => {
  const clientLinks = [...page.matchAll(/<Link\b[^>]*?href=\{?\s*[`"](\/trades\?[^`"]*)/gs)].map(match => match[1]);
  assert.deepEqual(clientLinks, []);
  for (const match of page.matchAll(/<Link\b[\s\S]*?href=\{?\s*([`"][^`"]*[`"]|[A-Za-z.]+)/g)) {
    assert.doesNotMatch(match[1], /^[`"]\/trades(\?|[`"])/, "client links may leave Trades, never stay on it");
    assert.notEqual(match[1], "row.negotiateHref");
  }
});

test("the Trades view tabs load whole pages", () => {
  assert.match(page, /<TradeViewTabs active=\{active\} options=\{options\} fullPage \/>/);
});
