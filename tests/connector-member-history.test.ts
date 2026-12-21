import assert from "node:assert/strict";
import test from "node:test";
import { z } from "zod";
import { eventsInput, historyInput, memberTradeEvents, memberImportProgress } from "../lib/connector-member-history";

test("trade history accepts terminal states only and limits keyset pages", () => {
  const history = z.object(historyInput);
  assert.equal(history.parse({ status: "CANCELED" }).limit, 30);
  assert(!history.safeParse({ status: "PROPOSED" }).success);
  assert(!history.safeParse({ before: { at: "yesterday", id: "a" } }).success);
  assert(!z.object(eventsInput).safeParse({ tradeId: "x", limit: 101 }).success);
});

test("foreign identifiers stop before any child records are read", async () => {
  const db = {
    trade: { findFirst: async () => null },
    importBatch: { findFirst: async () => null },
  } as unknown as Parameters<typeof memberTradeEvents>[0];
  await assert.rejects(memberTradeEvents(db, "p", { tradeId: "t", limit: 1 }), /Trade unavailable/);
  await assert.rejects(memberImportProgress(db, "p", "batch"), /Import unavailable/);
});
