import assert from "node:assert/strict";
import test from "node:test";
import { WishlistUndoError } from "../lib/wishlist-bulk";
import { removeExpiredRecords } from "../lib/expired-records";

test("wishlist undo distinguishes a full rollback from an expired receipt", () => {
  assert.match(new WishlistUndoError(true).message, /Nothing was restored because a removed printing was added again/);
  assert.match(new WishlistUndoError(false).message, /no longer available/);
});

test("every cleanup uses a bounded skip-locked batch and leaves token deletion to grant cascades", async () => {
  const statements: string[] = [];
  const db = { $executeRaw: async (parts: TemplateStringsArray) => {
    statements.push(parts.join(""));
    return 1;
  } } as unknown as Parameters<typeof removeExpiredRecords>[0];
  assert.deepEqual(await removeExpiredRecords(db), { receipts: 7, codes: 1, grants: 1 });
  for (const sql of statements) {
    assert.match(sql, /LIMIT \d+ FOR UPDATE SKIP LOCKED/);
    assert.doesNotMatch(sql, /ScanConnectorToken/);
  }
});
