import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { DeckSection, PrismaClient, type Prisma } from "@prisma/client";
import { editDeckRow } from "../../lib/deck-quick-edit";
import type { DeckRowChange } from "../../lib/deck-quick-add-rows";

const url = new URL(process.env.DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
assert.ok(["/deck_quick_add_fixture", "/inventory_delete_fixture"].includes(url.pathname));
const db = new PrismaClient();
const rollback = new Error("Fixtures complete.");

async function verify(tx: Prisma.TransactionClient) {
  const me = "quickedit" + randomUUID().slice(0, 8);
  await tx.player.create({ data: { id: me, name: me, displayName: me } });
  await tx.user.create({ data: { id: me, playerId: me, username: me, passwordHash: "fixture", displayName: me } });
  const card = await tx.card.create({ data: { id: me, name: me, setCode: "tst", collectorNumber: "1", typeLine: "Artifact", rarity: "common" } });
  const deck = await tx.deck.create({ data: { ownerUserId: me, name: me } });
  const other = await tx.deck.create({ data: { ownerUserId: me, name: me + " other" } });
  const row = await tx.deckCard.create({ data: { deckId: deck.id, cardId: card.id, cardName: card.name, quantity: 2, notes: "keep" } });
  const edit = (rowId: string, change: DeckRowChange, deckId = deck.id) => editDeckRow(tx, { deckId, rowId, ownerUserId: me, ownerPlayerId: me, change });
  const list = async () => (await tx.deckCard.findMany({ where: { deckId: deck.id }, orderBy: { section: "asc" } }))
    .map((item) => [item.section, item.quantity, item.isCommander, item.notes]);
  const count = (by: 1 | -1): DeckRowChange => ({ kind: "count", by });
  const to = (section: DeckSection): DeckRowChange => ({ kind: "section", section });

  await edit(row.id, count(1));
  assert.deepEqual(await list(), [["MAINBOARD", 3, false, "keep"]]);
  await assert.rejects(edit(row.id, count(1), other.id), /no longer in the deck/, "a card in another deck cannot be reached");
  await edit(row.id, to(DeckSection.COMMANDER));
  assert.deepEqual(await list(), [["COMMANDER", 3, true, "keep"]]);
  await edit(row.id, to(DeckSection.MAINBOARD));

  await tx.deckCard.create({ data: { deckId: deck.id, cardId: card.id, cardName: card.name, section: "SIDEBOARD", quantity: 1, notes: "different" } });
  await assert.rejects(edit(row.id, to(DeckSection.SIDEBOARD)), /different notes/);
  await edit(`pending:SIDEBOARD:${card.id}`, count(1));
  assert.deepEqual((await list())[1], ["SIDEBOARD", 2, false, "different"], "a just-added card is found by its printing and section");
  await tx.deckCard.updateMany({ where: { deckId: deck.id, section: "SIDEBOARD" }, data: { notes: null } });
  await edit(row.id, to(DeckSection.SIDEBOARD));
  assert.deepEqual(await list(), [["SIDEBOARD", 5, false, "keep"]], "moving joins the same printing and keeps every copy and note");

  const joined = await tx.deckCard.findFirstOrThrow({ where: { deckId: deck.id } });
  const box = await tx.inventoryLocation.create({ data: { ownerPlayerId: me, name: me, normalizedName: me, kind: "DECK", deckId: deck.id } });
  await tx.inventoryItem.create({ data: { currentOwnerId: me, cardId: card.id, locationId: box.id, quantity: 4, condition: "NM" } });
  await edit(joined.id, count(-1));
  await assert.rejects(edit(joined.id, count(-1)), /4 physical copies/, "the list never drops below the copies in the deck");
  await assert.rejects(edit(joined.id, { kind: "remove" }), /4 physical copies/);
  await assert.rejects(edit(joined.id, to(DeckSection.MAYBEBOARD)), /4 physical copies/);
  await edit(joined.id, to(DeckSection.MAINBOARD));
  await edit(joined.id, count(1));
  await tx.deckProxyCount.create({ data: { ownerUserId: me, deckCardId: joined.id, quantity: 1 } });
  await edit(joined.id, count(1));
  await assert.rejects(edit(joined.id, count(-1)), /proxies marked/);
  await assert.rejects(edit(joined.id, to(DeckSection.SIDEBOARD)), /proxies marked/);
  assert.deepEqual(await list(), [["MAINBOARD", 6, false, "keep"]]);
  await tx.deckProxyCount.deleteMany({ where: { ownerUserId: me } });
  await tx.inventoryItem.deleteMany({ where: { currentOwnerId: me } });
  await edit(joined.id, { kind: "remove" });
  assert.deepEqual(await list(), []);
}

db.$transaction(async (tx) => { await verify(tx); throw rollback; }, { timeout: 60_000 })
  .catch((error) => { if (error !== rollback) throw error; console.log("Quick edits kept physical copies, proxies and notes. Fixtures rolled back."); })
  .finally(() => db.$disconnect())
  .catch((error) => { console.error(error); process.exitCode = 1; });
