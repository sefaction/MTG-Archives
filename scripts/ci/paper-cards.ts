import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { PrismaClient } from "@prisma/client";
import { noticeUsedCards, updatePaperCards } from "../../lib/paper-cards";

// The unit tests cover the schedule. This checks the real table, triggers and queries.
assert(["localhost", "127.0.0.1"].includes(new URL(process.env.DATABASE_URL ?? "").hostname), "Use a local test database");
const db = new PrismaClient();
const ids = [randomUUID(), randomUUID(), randomUUID()];
const card = (id: string, name: string) => ({ object: "card", id, name, set: "tst", set_name: "Test", collector_number: "1a", rarity: "common",
  type_line: "Creature — Squirrel", oracle_text: "Trample", color_identity: ["G"], colors: ["G"], lang: "en", digital: false, games: ["paper"], prices: { usd: "1.25" } });

async function main() {
  const folder = await mkdtemp(join(tmpdir(), "paper-cards-"));
  const previous = await db.paperCardUpdate.findUnique({ where: { id: 1 } });
  let deckId: string | undefined, userId: string | undefined;
  try {
    assert.equal(previous, null, "Use a fresh test database");
    const mine = await db.card.create({ data: { scryfallId: ids[0], name: "Mine", typeLine: "Land", setCode: "tst", collectorNumber: "1", rarity: "common" } });
    const sources = { sets: async () => ({ tst: 3 }), file: async () => ({ url: "", bytes: 1, builtAt: new Date() }), pause: async () => {},
      download: async (_file: unknown, path: string) => writeFile(path, gzipSync(ids.map((id, n) => JSON.stringify(card(id, `New Squirrel ${n}`))).join("\n"))) };
    const looks = await Promise.all(Array.from({ length: 4 }, () => updatePaperCards(db, folder, 1, sources)));
    assert.equal(looks.filter(Boolean).length, 1, "only one process looks at a time");
    assert.deepEqual(await db.card.findUnique({ where: { id: mine.id } }), mine, "a card the site has is untouched");
    const added = await db.card.findMany({ where: { scryfallId: { in: ids.slice(1) } }, orderBy: { name: "asc" }, include: { queryTexts: true } });
    assert.deepEqual(added.map((row) => [row.name, row.searchName, row.catalogOnly, row.prices]),
      [1, 2].map((n) => [`New Squirrel ${n}`, `new squirrel ${n}`, true, { usd: "1.25" }]));
    assert(added.every((row) => row.queryTexts.length), "new cards can be searched by their text");
    const state = await db.paperCardUpdate.findUniqueOrThrow({ where: { id: 1 } });
    assert.deepEqual([state.state, state.totalAdded, state.setCounts], ["WAITING", 2, { tst: 3 }]);

    assert.equal(await noticeUsedCards(db), 0);
    userId = (await db.user.create({ data: { username: `paper-${randomUUID()}`, displayName: "Paper", passwordHash: "x" } })).id;
    deckId = (await db.deck.create({ data: { name: "Paper", ownerUserId: userId, cards: { create: { cardId: added[0].id, cardName: added[0].name, quantity: 1, section: "MAINBOARD" } } } })).id;
    assert.equal(await noticeUsedCards(db), 1);
    assert.deepEqual((await db.card.findMany({ where: { scryfallId: { in: ids } }, orderBy: { name: "asc" }, select: { catalogOnly: true } })).map((row) => row.catalogOnly),
      [false, false, true], "a card in a deck gets price history; an unused one does not");
    console.log("PASS paper cards: one look at a time, old cards untouched, searchable, used cards noticed");
  } finally {
    if (deckId) await db.deck.delete({ where: { id: deckId } });
    if (userId) await db.user.delete({ where: { id: userId } });
    await db.card.deleteMany({ where: { scryfallId: { in: ids } } });
    if (!previous) await db.paperCardUpdate.deleteMany({ where: { id: 1 } });
    await rm(folder, { recursive: true, force: true });
    await db.$disconnect();
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
