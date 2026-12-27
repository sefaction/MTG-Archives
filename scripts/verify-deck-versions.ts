import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient, type Prisma } from "@prisma/client";
import { ensureDeckLocation } from "../lib/deck-commitments";
import { copyDeck } from "../lib/deck-copy";
import { readDeckHistory, undoDeckStep } from "../lib/deck-history";
import { captureDeckList, restoreDeckList } from "../lib/deck-list-undo";
import { createDeckVersion, deleteDeckVersion, detachDeckVersions, readDeckVersions, renameDeckVersion } from "../lib/deck-versions";
import { publicDeckWhere } from "../lib/decks";
import { lockWritableDeck } from "../lib/deck-write-fence";
import { readWishlistDeckNeeds } from "../lib/wishlist-queries";

type Tx = Prisma.TransactionClient;

async function main() {
  const address = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1"].includes(address.hostname) || !["/import_integrity", "/app"].includes(address.pathname))
    throw Error("A local fixture database is required.");
  const db = new PrismaClient();
  const key = randomUUID().slice(0, 8), owner = `owner-${key}`, other = `other-${key}`;
  const run = <T>(work: (tx: Tx) => Promise<T>) => db.$transaction(work, { timeout: 30_000 });
  // A refused statement ends its transaction, so each refusal gets its own.
  const refused = (work: (tx: Tx) => Promise<unknown>, message: RegExp) => assert.rejects(run(work), message);
  try {
    for (const id of [owner, other]) {
      await db.player.create({ data: { id, name: id, displayName: id } });
      await db.user.create({ data: { id, playerId: id, username: id, displayName: id, passwordHash: "x" } });
    }
    const cards = await Promise.all(["Main only", "Version only"].map((name, index) => db.card.create({
      data: { name: `${name} ${key}`, oracleId: `${key}-${index}`, typeLine: "Creature", setCode: "tst", collectorNumber: `${index}`, rarity: "rare" } })));
    const row = (index: number, quantity = 1) => ({ cardId: cards[index].id, oracleId: cards[index].oracleId, cardName: cards[index].name, quantity, section: "MAINBOARD" as const });
    const deck = await db.deck.create({ data: { name: "Elf Ball", ownerUserId: owner, visibility: "PUBLIC", format: "COMMANDER",
      cards: { create: { ...row(0, 3), notes: "keep", tags: ["ramp"] } } } });
    const names = async () => (await readDeckVersions(db, deck.id)).map((version) => `${version.name}: ${version.detail}`);

    const first = await run((tx) => createDeckVersion(tx, { sourceDeckId: deck.id, ownerUserId: owner, name: "  More   ramp " }));
    assert.equal(first.name, "More ramp");
    assert.deepEqual(await names(), ["Main: 3 cards, 0 real copies", "More ramp: 3 cards, Same as Main"]);
    const copied = await db.deckCard.findFirstOrThrow({ where: { deckId: first.id } });
    assert.deepEqual([copied.notes, copied.tags, copied.quantity], ["keep", ["ramp"], 3]);

    // Separate lists, history and undo.
    assert.deepEqual(await readDeckHistory(db, first.id), []);
    await run((tx) => tx.deckCard.create({ data: { deckId: first.id, ...row(1) } }));
    assert.equal((await readDeckHistory(db, first.id)).length, 1);
    assert.deepEqual(await names(), ["Main: 3 cards, 0 real copies", "More ramp: 4 cards, 1 added"]);
    assert.equal((await db.deckCard.count({ where: { deckId: deck.id } })), 1);
    const nested = await run((tx) => createDeckVersion(tx, { sourceDeckId: first.id, ownerUserId: owner, name: "Budget" }));
    assert.equal((await db.deck.findUniqueOrThrow({ where: { id: nested.id } })).mainDeckId, deck.id);
    assert.equal(await db.deckCard.count({ where: { deckId: nested.id } }), 2);
    await run(async (tx) => { await lockWritableDeck(tx, first.id, owner); return undoDeckStep(tx, { deckId: first.id, ownerPlayerId: owner, confirmed: true }); });
    assert.equal(await db.deckCard.count({ where: { deckId: first.id } }), 1);

    // Names.
    for (const name of ["main", "MORE RAMP", " ", "x".repeat(61)])
      await refused((tx) => createDeckVersion(tx, { sourceDeckId: deck.id, ownerUserId: owner, name }), /already has|Give this|60 characters/);
    await run((tx) => renameDeckVersion(tx, { id: nested.id, ownerUserId: owner, name: "budget" }));
    await refused((tx) => renameDeckVersion(tx, { id: deck.id, ownerUserId: owner, name: "No" }), /no longer there/);
    await refused((tx) => deleteDeckVersion(tx, { id: deck.id, ownerUserId: owner }), /no longer there/);
    await refused((tx) => createDeckVersion(tx, { sourceDeckId: deck.id, ownerUserId: other, name: "Mine" }), /changed/);

    // Only Main is public, wanted by the Wishlist, or able to hold real cards.
    assert.deepEqual((await db.deck.findMany({ where: { AND: [publicDeckWhere(), { ownerUserId: owner }] } })).map((item) => item.id), [deck.id]);
    assert.equal((await readWishlistDeckNeeds(db, owner, owner)).length, 1);
    const version = { ...await db.deck.findUniqueOrThrow({ where: { id: first.id } }), ownerUser: { playerId: owner } };
    await refused((tx) => ensureDeckLocation(tx, version), /Open Main/);
    await refused((tx) => tx.inventoryLocation.create({ data: { ownerPlayerId: owner, name: "x", normalizedName: `x-${key}`, type: "Deck", deckId: first.id } }), /cannot hold real cards/);
    await refused((tx) => tx.deck.update({ where: { id: first.id }, data: { visibility: "PUBLIC" } }), /Deck_version_private_check/);
    await refused((tx) => tx.deck.create({ data: { name: "Nested", ownerUserId: owner, visibility: "PRIVATE", mainDeckId: first.id } }), /must belong to a Main/);
    await refused((tx) => tx.deck.create({ data: { name: "Stolen", ownerUserId: other, visibility: "PRIVATE", mainDeckId: deck.id } }), /must belong to a Main/);
    await run((tx) => ensureDeckLocation(tx, { ...deck, ownerUser: { playerId: owner } }));
    await refused((tx) => tx.deck.update({ where: { id: deck.id }, data: { ownerUserId: other } }), /Separate the versions/);

    const copy = await run((tx) => copyDeck(tx, first.id, owner));
    assert.deepEqual([copy.name, copy.mainDeckId], ["Copy of Elf Ball · More ramp", null]);

    // Deleting a deck takes its versions along, and Undo brings them back.
    await db.inventoryLocation.deleteMany({ where: { deckId: deck.id } });
    const before = await names();
    const token = await run(async (tx) => {
      await lockWritableDeck(tx, deck.id, owner);
      const saved = await captureDeckList(tx, deck.id, owner);
      await tx.deck.delete({ where: { id: deck.id } });
      return saved;
    });
    assert.equal(await db.deck.count({ where: { id: { in: [deck.id, first.id, nested.id] } } }), 0);
    await run((tx) => restoreDeckList(tx, owner, token!, false));
    assert.deepEqual((await names()).sort(), before.sort());

    // A deck that changes hands leaves its versions with the giver.
    await run((tx) => deleteDeckVersion(tx, { id: nested.id, ownerUserId: owner }));
    await run(async (tx) => { await detachDeckVersions(tx, deck.id); await tx.deck.update({ where: { id: deck.id }, data: { ownerUserId: other } }); });
    const kept = await db.deck.findUniqueOrThrow({ where: { id: first.id } });
    assert.deepEqual([kept.name, kept.ownerUserId, kept.visibility, kept.mainDeckId], ["Elf Ball · More ramp", owner, "PRIVATE", null]);
    console.log("Deck versions: separate lists and history, private, no real cards, undo and transfer verified.");
  } finally {
    await db.deck.deleteMany({ where: { ownerUserId: { in: [owner, other] } } });
    await db.inventoryLocation.deleteMany({ where: { ownerPlayerId: { in: [owner, other] } } });
    await db.card.deleteMany({ where: { oracleId: { startsWith: `${key}-` } } });
    await db.user.deleteMany({ where: { id: { in: [owner, other] } } });
    await db.player.deleteMany({ where: { id: { in: [owner, other] } } });
    await db.$disconnect();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
