import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient, type Prisma } from "@prisma/client";
import { formatDecklistText } from "../../lib/deck-export";
import { deckListRevision } from "../../lib/deck-text";
import { applyDeckText, planDeckText } from "../../lib/deck-text-edit";

const url = new URL(process.env.DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
assert.ok(["/deck_quick_add_fixture", "/inventory_delete_fixture"].includes(url.pathname));
const db = new PrismaClient();
const rollback = new Error("Fixtures complete.");

async function verify(tx: Prisma.TransactionClient) {
  const tag = "textedit" + randomUUID().slice(0, 6);
  await tx.player.create({ data: { id: tag, name: tag, displayName: tag } });
  await tx.user.create({ data: { id: tag, playerId: tag, username: tag, passwordHash: "fixture", displayName: tag } });
  const card = (key: string, name: string, usd = "1.00") => tx.card.create({ data: {
    id: `${tag}-${key}`, name: `${tag} ${name}`, setCode: key, collectorNumber: "7", typeLine: "Artifact", rarity: "common", prices: { usd }, digital: false } });
  const ring = await card("aaa", "Ring"), sword = await card("bbb", "Sword"), cheap = await card("ccc", "Boots", "1.00"), dear = await card("ddd", "Boots", "9.00");
  const deck = await tx.deck.create({ data: { ownerUserId: tag, name: tag } });
  await tx.deckCard.create({ data: { deckId: deck.id, cardId: ring.id, cardName: ring.name, quantity: 2, notes: "keep me" } });
  await tx.deckCard.create({ data: { deckId: deck.id, cardId: sword.id, cardName: sword.name, quantity: 1, notes: "sharp" } });
  const rows = () => tx.deckCard.findMany({ where: { deckId: deck.id }, include: { card: { select: { setCode: true, collectorNumber: true } } }, orderBy: { cardName: "asc" } });
  const save = async (text: string, revision?: string) => {
    const before = await rows();
    const { targets, problems } = await planDeckText(tx as unknown as PrismaClient, { deckId: deck.id, text, rows: before, ownerPlayerId: tag, league: null });
    if (problems.length) return problems;
    await applyDeckText(tx, { deckId: deck.id, ownerUserId: tag, ownerPlayerId: tag, revision: revision ?? deckListRevision(before), targets });
    return (await rows()).map((row) => [row.cardName.slice(tag.length + 1), row.card?.setCode, row.section, row.quantity, row.notes]);
  };

  const first = await rows();
  assert.deepEqual(await save(formatDecklistText(first)), [["Ring", "aaa", "MAINBOARD", 2, "keep me"], ["Sword", "bbb", "MAINBOARD", 1, "sharp"]]);
  assert.deepEqual((await rows()).map((row) => row.id), first.map((row) => row.id), "unchanged text changes nothing");
  assert.deepEqual(await save(`Mainboard\n3 ${tag} Ring\n1 ${tag} Boots (DDD) 7\n\nSideboard\n1 ${tag} Sword`), [
    ["Boots", "ddd", "MAINBOARD", 1, null], ["Ring", "aaa", "MAINBOARD", 3, "keep me"], ["Sword", "bbb", "SIDEBOARD", 1, "sharp"]],
  "a count change and a move keep notes, and a set picks the printing");
  assert.equal((await save(`1 ${tag} Rnig\n1 ${tag} Ring`)).length, 1, "a line that cannot be found is reported");
  assert.equal((await rows()).length, 3, "and nothing is saved");
  await assert.rejects(save(`1 ${tag} Ring`, "old"), /deck changed after/);
  assert.deepEqual(await save(`1 ${tag} Ring\n1 ${tag} Ring\nSideboard\n1 ${tag} Ring\n1 ${tag} Boots`), [
    ["Boots", "ddd", "SIDEBOARD", 1, null], ["Ring", "aaa", "MAINBOARD", 2, "keep me"], ["Ring", "aaa", "SIDEBOARD", 1, null]],
  "repeated lines add up, and an unnamed printing keeps the one in the deck");
  await save(`2 ${tag} Ring`);
  assert.deepEqual(await save(`2 ${tag} Ring\n1 ${tag} Boots`), [["Boots", cheap.setCode, "MAINBOARD", 1, null], ["Ring", "aaa", "MAINBOARD", 2, "keep me"]]);
  assert.ok(dear);

  const box = await tx.inventoryLocation.create({ data: { ownerPlayerId: tag, name: tag, normalizedName: tag, kind: "DECK", deckId: deck.id } });
  await tx.inventoryItem.create({ data: { currentOwnerId: tag, cardId: ring.id, locationId: box.id, quantity: 2, condition: "NM" } });
  await assert.rejects(save(`1 ${tag} Ring`), /2 physical copies/, "text cannot drop below the copies in the deck");
}

db.$transaction(async (tx) => { await verify(tx); throw rollback; }, { timeout: 60_000 })
  .catch((error) => { if (error !== rollback) throw error; console.log("Text edits changed only what differed and kept notes, printings and physical copies. Fixtures rolled back."); })
  .finally(() => db.$disconnect())
  .catch((error) => { console.error(error); process.exitCode = 1; });
