import { test } from "node:test";
import assert from "node:assert/strict";
import type { Prisma } from "@prisma/client";
import { defaultCandidates, defaultReviewStamp, repairDefault } from "../lib/unassigned-review";

const current = { id: "current", normalizedName: "unassigned", ownerPlayerId: "mine", parentLocationId: null,
  kind: "NORMAL" as const, systemManaged: false, type: null, description: null, active: true,
  updatedAt: new Date(), capacityRevision: 1 };
const old = { ...current, id: "old", normalizedName: "renamed", type: "Unassigned" };
const review = { actorId: "admin", admin: true, ownerId: "mine", sourceId: old.id,
  sourceStamp: defaultReviewStamp(old), targetStamp: defaultReviewStamp(current) };

test("the report distinguishes missing, inactive and historical defaults by owner", () => {
  const former = new Set(["history"]);
  const history = { ...old, id: "history", type: "Vault" };
  const rows = [old, history, { ...old, id: "ordinary", type: "Binder" },
    { ...old, id: "system", systemManaged: true }, { ...old, id: "other", ownerPlayerId: "theirs" }];
  assert.deepEqual(defaultCandidates(rows, former, "mine"), { current: undefined, possible: [old, history] });
  const migrated = { ...history, id: "loc_mine_unassigned" };
  assert.deepEqual(defaultCandidates([migrated], new Set(), "mine").possible, [migrated]);
  const inactive = { ...current, active: false };
  assert.equal(defaultCandidates([inactive, ...rows], former, "mine").current, inactive);
  assert.notEqual(defaultReviewStamp({ ...old, capacityRevision: 2 }), review.sourceStamp);
});

test("a repair rechecks admin authority, owner, stock revision, visibility and trade destinations before writing", async () => {
  let enabled = false;
  const source = { ...old, visibility: "PRIVATE" };
  const target = { ...current, visibility: "INHERIT" };
  const tx = {
    user: { findFirst: async () => enabled ? {} : null },
    $queryRaw: async () => [], $executeRaw: async () => 1,
    inventoryLocation: { findMany: async () => [source, target],
      findUnique: async ({ where }: { where: { id: string } }) => where.id === old.id ? source : target },
    commanderLeagueLocation: { count: async () => 0 }, trade: { count: async () => 1 },
  } as unknown as Prisma.TransactionClient;
  await assert.rejects(repairDefault(tx, review), /Admin mode/);
  enabled = true;
  await assert.rejects(repairDefault(tx, { ...review, admin: false }), /Admin mode/);
  await assert.rejects(repairDefault(tx, { ...review, ownerId: "other" }), /Storage changed/);
  await assert.rejects(repairDefault(tx, { ...review, sourceStamp: "stale" }), /Storage changed/);
  await assert.rejects(repairDefault(tx, review), /visibility/);
  source.visibility = "INHERIT";
  await assert.rejects(repairDefault(tx, review), /open trades/);
});
