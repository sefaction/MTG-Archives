import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { removeExpiredRecords } from "../../lib/expired-records";

const url = new URL(process.env.DATABASE_URL!);
assert.equal(url.hostname, "127.0.0.1");
assert.equal(url.pathname, "/inventory_delete_fixture");
const db = new PrismaClient();
const rollback = new Error("fixture rollback");

async function main() {
  await assert.rejects(db.$transaction(async tx => {
    const past = new Date(Date.now() - 10 * 86400000);
    const recent = new Date(Date.now() - 86400000);
    const future = new Date(Date.now() + 86400000);
    const owner = randomUUID();
    const active = randomUUID();
    const grace = randomUUID();
    const scopes = ["scans:read"];
    await tx.user.create({ data: { id: owner, username: owner, displayName: owner, passwordHash: "fixture" } });
    for (const grant of [
      { id: active, expiresAt: future },
      { id: grace, expiresAt: future, revokedAt: recent },
      { id: randomUUID(), expiresAt: past },
      { id: randomUUID(), expiresAt: future, revokedAt: past },
    ]) {
      await tx.scanConnectorGrant.create({ data: {
        ...grant, userId: owner, securityKey: "fixture", scopes,
        tokens: { create: [null, recent].map(rotatedAt => ({
          hash: randomUUID(), refreshHash: randomUUID(), scopes, expiresAt: past, rotatedAt,
        })) },
        codes: { create: [past, recent, future].map(expiresAt => ({
          hash: randomUUID(), challenge: "fixture", redirectUri: "fixture", expiresAt,
        })) },
      } });
    }

    const live = randomUUID();
    const expired = randomUUID();
    for (const [owner, expiresAt] of [[live, future], [expired, past]] as const) {
      await tx.user.create({ data: { id: owner, username: owner, displayName: owner, passwordHash: "fixture" } });
      await tx.player.create({ data: { id: owner, name: owner, displayName: owner } });
      await tx.inventoryLocation.create({ data: {
        id: owner, name: owner, normalizedName: owner, ownerPlayerId: owner,
      } });
      await tx.$executeRaw`INSERT INTO "WishlistRemoval" ("ownerUserId", token, items, "expiresAt")
        VALUES (${owner},${owner},'[]',${expiresAt})`;
      await tx.$executeRaw`INSERT INTO "DeckFolderUndo" ("actorId","ownerId",token,operation,folder,children,decks,"expiresAt")
        VALUES (${owner},${owner},${owner},'delete','{}','[]','[]',${expiresAt})`;
      await tx.$executeRaw`INSERT INTO "DeckListUndo" ("actorId","ownerId",token,name,deck,cards,tags,bundles,"expiresAt")
        VALUES (${owner},${owner},${owner},'deck','{}','[]','[]','[]',${expiresAt})`;
      await tx.$executeRaw`INSERT INTO "InventoryDeleteUndo" ("actorId","ownerId",token,"cardName",lot,links,"expiresAt")
        VALUES (${owner},${owner},${owner},'card','{}','[]',${expiresAt})`;
      await tx.$executeRaw`INSERT INTO "LocationParentUndo" ("actorId","ownerId",token,"locationId","savedRevision","expiresAt")
        VALUES (${owner},${owner},${owner},${owner},now(),${expiresAt})`;
      await tx.$executeRaw`INSERT INTO "UnusedLocationUndo" ("actorId","ownerId",token,location,links,leagues,"expiresAt")
        VALUES (${owner},${owner},${owner},'{}','[]','[]',${expiresAt})`;
      await tx.$executeRaw`INSERT INTO "StorageMoveUndo" (id,"actorUserId","ownerPlayerId",destination,"movedCards","expiresAt")
        VALUES (${owner},${owner},${owner},'box',1,${expiresAt})`;
      await tx.$executeRaw`INSERT INTO "StorageMoveUndoLine"
        ("receiptId","sourceId","originalQuantity",reserved,"sourceStamp","destinationStamp")
        VALUES (${owner},${owner},1,0,'fixture','fixture')`;
    }
    const result = await removeExpiredRecords(tx);
    assert.equal(result.receipts, 7);
    assert.equal(await tx.storageMoveUndoLine.count({ where: { receiptId: expired } }), 0);
    assert.equal(await tx.storageMoveUndoLine.count({ where: { receiptId: live } }), 1);
    const grants = await tx.scanConnectorGrant.findMany({
      where: { userId: owner }, include: { tokens: true, codes: true },
    });
    assert.deepEqual(grants.map(g => g.id).sort(), [active, grace].sort());
    for (const grant of grants) {
      assert.equal(grant.tokens.length, 2);
      assert.equal(grant.codes.length, 2);
      assert(grant.codes.every(c => c.expiresAt >= recent));
    }
    assert.deepEqual(await removeExpiredRecords(tx), { receipts: 0, grants: 0, codes: 0 });
    throw rollback;
  }), error => error === rollback);
  console.log("Expired receipts, child lines, grant cascades, refresh history and retention windows passed.");
}
main().finally(() => db.$disconnect()).catch(error => { console.error(error); process.exitCode = 1; });
