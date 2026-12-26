import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient, type Prisma } from "@prisma/client";
import { readDeckHistory, undoDeckStep } from "../../lib/deck-history";
import { editDeckRow } from "../../lib/deck-quick-edit";
import type { DeckRowChange } from "../../lib/deck-quick-add-rows";
import { deckListRevision } from "../../lib/deck-text";
import { applyDeckText, planDeckText } from "../../lib/deck-text-edit";

// Each step needs its own transaction, so these fixtures are saved and then removed.
const url = new URL(process.env.DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
assert.ok(["/deck_quick_add_fixture", "/inventory_delete_fixture"].includes(url.pathname));
const db = new PrismaClient();
const tag = "history" + randomUUID().slice(0, 6);

async function verify() {
  await db.player.create({ data: { id: tag, name: tag, displayName: tag } });
  await db.user.create({ data: { id: tag, playerId: tag, username: tag, passwordHash: "fixture", displayName: tag } });
  const card = (key: string) => db.card.create({ data: { id: `${tag}-${key}`, name: `${tag} ${key}`, setCode: "his", collectorNumber: key,
    typeLine: "Artifact", rarity: "common", prices: { usd: "1.00" }, digital: false } });
  const ring = await card("Ring"), sword = await card("Sword");
  const deck = await db.deck.create({ data: { ownerUserId: tag, name: tag } });
  const list = () => db.deckCard.findMany({ where: { deckId: deck.id }, orderBy: [{ cardName: "asc" }, { section: "asc" }] });
  const state = async () => (await list()).map((row) => [row.id, row.section, row.quantity, row.notes, row.tags.join()]);
  const step = <T>(work: (tx: Prisma.TransactionClient) => Promise<T>) => db.$transaction(work, { timeout: 30_000 });
  const edit = (rowId: string, change: DeckRowChange) => step((tx) => editDeckRow(tx, { deckId: deck.id, rowId, ownerUserId: tag, ownerPlayerId: tag, change }));
  const undo = (confirmed = false) => step((tx) => undoDeckStep(tx, { deckId: deck.id, ownerPlayerId: tag, confirmed }));

  const row = await db.deckCard.create({ data: { deckId: deck.id, cardId: ring.id, cardName: ring.name, quantity: 2, notes: "keep" } });
  const states = [await state()];
  await edit(row.id, { kind: "tags", tags: ["Ramp", "ramp", " #Mana  rock "] });
  assert.deepEqual((await list())[0].tags, ["Ramp", "Mana rock"], "tags are tidied");
  states.push(await state());
  await edit(row.id, { kind: "count", by: 1 }); states.push(await state());
  await edit(row.id, { kind: "section", section: "SIDEBOARD" }); states.push(await state());
  const rows = await db.deckCard.findMany({ where: { deckId: deck.id }, include: { card: { select: { setCode: true, collectorNumber: true } } } });
  const { targets, problems } = await planDeckText(db, { deckId: deck.id, rows, ownerPlayerId: tag, league: null,
    text: `1 ${ring.name} #Fast mana\n2 ${sword.name} (HIS) Sword #Equip` });
  assert.deepEqual(problems, []);
  await step((tx) => applyDeckText(tx, { deckId: deck.id, ownerUserId: tag, ownerPlayerId: tag, revision: deckListRevision(rows), targets }));
  assert.deepEqual((await list()).map((item) => [item.quantity, item.section, item.tags.join()]), [[1, "MAINBOARD", "Fast mana"], [2, "MAINBOARD", "Equip"]]);
  states.push(await state());
  await edit(row.id, { kind: "remove" });

  const history = await readDeckHistory(db, deck.id);
  assert.equal(history.length, 6, "one entry for each save, however many cards it changed");
  assert.match(history[0].lines[0], /^Removed 1 .*Ring from Mainboard$/);
  for (const expected of states.reverse()) {
    assert.ok((await undo()).done);
    assert.deepEqual(await state(), expected, "each undo returns the exact list before it, notes and tags included");
  }
  assert.ok((await undo()).done, "adding the first card can be undone too");
  await assert.rejects(undo(), /nothing to undo/);

  await db.deckCard.createMany({ data: Array.from({ length: 12 }, (_, index) => ({ deckId: deck.id, cardName: `${tag} ${index}`, quantity: 1 })) });
  assert.deepEqual(await undo(), { confirm: 12 }, "a large step asks first");
  assert.equal(await db.deckCard.count({ where: { deckId: deck.id } }), 12);
  await undo(true);
  assert.equal(await db.deckCard.count({ where: { deckId: deck.id } }), 0);

  const box = await db.inventoryLocation.create({ data: { ownerPlayerId: tag, name: tag, normalizedName: tag, kind: "DECK", deckId: deck.id } });
  await db.deckCard.create({ data: { deckId: deck.id, cardId: ring.id, cardName: ring.name, quantity: 1 } });
  await db.inventoryItem.create({ data: { currentOwnerId: tag, cardId: ring.id, locationId: box.id, quantity: 1, condition: "NM" } });
  await assert.rejects(undo(), /Physical copies/, "undo cannot strand a physical copy");
  assert.equal(await db.deckCard.count({ where: { deckId: deck.id } }), 1);
  await db.inventoryItem.deleteMany({ where: { currentOwnerId: tag } });
  await db.inventoryLocation.delete({ where: { id: box.id } });
  await db.deck.delete({ where: { id: deck.id } });
  assert.equal(await db.deckCardChange.count({ where: { deckId: deck.id } }), 0, "deleting a deck deletes its history");
}

async function clean() {
  await db.inventoryItem.deleteMany({ where: { currentOwnerId: tag } });
  await db.inventoryLocation.deleteMany({ where: { ownerPlayerId: tag } });
  await db.deck.deleteMany({ where: { ownerUserId: tag } });
  await db.card.deleteMany({ where: { id: { startsWith: `${tag}-` } } });
  await db.user.deleteMany({ where: { id: tag } });
  await db.player.deleteMany({ where: { id: tag } });
}

verify().then(() => console.log("Tags, history and undo kept exact lists. Fixtures removed."))
  .finally(clean).finally(() => db.$disconnect())
  .catch((error) => { console.error(error); process.exitCode = 1; });
