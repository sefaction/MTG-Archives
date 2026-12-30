import assert from "node:assert/strict";
import { existsSync, mkdtempSync } from "node:fs";
import { readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after } from "node:test";
import { gzipSync } from "node:zlib";
import type { PrismaClient } from "@prisma/client";
import { addMissingPaperCards, downloadCardFile, paperCardStatusText, setsGrew, updatePaperCards } from "../lib/paper-cards";

const id = (n: number) => `ab${String(n).padStart(6, "0")}-846e-4bd8-8263-5d5bcf130083`;
const card = (n: number, more = {}) => ({ object: "card", id: id(n), name: `Card ${n} é`, set: "tst", set_name: "Test", collector_number: `${n}`,
  rarity: "common", color_identity: [], lang: "en", digital: false, games: ["paper"], ...more });
const lines = (cards: object[]) => cards.map((row) => JSON.stringify(row)).join("\n");
const folder = mkdtempSync(join(tmpdir(), "paper-cards-"));
after(() => rm(folder, { recursive: true, force: true }));

function fakeDb(have: string[] = []) {
  const cards: any[] = have.map((scryfallId) => ({ scryfallId, mine: true }));
  let row: any;
  const apply = (data: any) => { for (const [key, value] of Object.entries<any>(data)) row[key] = value?.increment === undefined ? value : row[key] + value.increment; };
  const db = {
    card: {
      findMany: async () => cards.map(({ scryfallId }) => ({ scryfallId })),
      createMany: async ({ data }: any) => { const fresh = data.filter((entry: any) => !cards.some((old) => old.scryfallId === entry.scryfallId)); cards.push(...fresh); return { count: fresh.length }; },
    },
    paperCardUpdate: {
      createMany: async ({ data }: any) => { row ??= { state: "WAITING", setCounts: {}, fileNeededAt: null, loadedFileAt: null, lastCheckedAt: null, lastAdded: 0, totalAdded: 0, ...data }; },
      updateMany: async ({ where, data }: any) => { if (row.nextCheckAt > where.nextCheckAt.lte) return { count: 0 }; apply(data); return { count: 1 }; },
      findUniqueOrThrow: async () => ({ ...row }), update: async ({ data }: any) => apply(data),
    },
  };
  return { db: db as unknown as PrismaClient, cards, row: () => row };
}
const noPause = async () => {};

test("only missing paper cards are added, and cards the site has stay as they are", async () => {
  const path = join(folder, "mixed.gz");
  await writeFile(path, gzipSync([lines([card(1), card(2), card(3, { digital: true }), card(4, { games: ["mtgo"] })]),
    "{not json", lines([card(5), { object: "card", id: "bad" }, card(5)])].join("\n")));
  const { db, cards } = fakeDb([id(1)]);
  assert.equal(await addMissingPaperCards(db, path, new Date("2026-12-29"), { pause: noPause }), 2);
  assert.deepEqual(cards.map((row) => [row.scryfallId, row.mine ?? row.catalogOnly]), [[id(1), true], [id(2), true], [id(5), true]]);
  assert.deepEqual([cards[1].name, cards[1].lastSyncedAt.toISOString().slice(0, 10)], ["Card 2 é", "2026-12-29"]);
});

test("a cut-off file is an error, not an early end", async () => {
  const path = join(folder, "cut.gz"), whole = gzipSync(lines(Array.from({ length: 400 }, (_, n) => card(n))));
  await writeFile(path, whole.subarray(0, whole.length - 40));
  await assert.rejects(addMissingPaperCards(fakeDb().db, path, new Date(), { pause: noPause }));
});

test("a set that is new or larger needs new cards; the same or a smaller one does not", () => {
  assert.equal(setsGrew({}, { sld: 1 }), true);
  assert.equal(setsGrew({ sld: 1 }, { sld: 2 }), true);
  assert.equal(setsGrew({ sld: 2, old: 1 }, { sld: 2 }), false);
  assert.equal(setsGrew({ sld: 2 }, { sld: 1 }), false);
});

test("the file is downloaded only when a set grew, and only once it was built after that", async () => {
  const hour = 3_600_000, { db, row } = fakeDb();
  let now = Date.parse("2026-12-29T12:00:00Z"), sets: Record<string, number> = { tst: 1 }, builtAt = now - hour, contents = [card(1)], downloads = 0;
  const look = () => updatePaperCards(db, folder, 24 * hour, { pause: noPause, sets: async () => sets, file: async () => ({ url: "", bytes: 1, builtAt: new Date(builtAt) }),
    download: async (_file, path) => { downloads++; await writeFile(path, gzipSync(lines(contents))); } }, () => now);
  const nextHours = () => (row().nextCheckAt.getTime() - now) / hour;

  assert.equal(await look(), true); // Never loaded: take the file there is, then the next one too.
  assert.deepEqual([downloads, row().totalAdded, nextHours()], [1, 1, 6]);
  assert.equal(await look(), false); // Not time yet.
  now += 6 * hour; builtAt = now - hour;
  await look();
  assert.deepEqual([downloads, row().totalAdded, nextHours()], [2, 1, 24]);
  now += 24 * hour; builtAt = now - hour;
  await look();
  assert.deepEqual([downloads, nextHours()], [2, 24]); // Nothing grew.
  now += 24 * hour; sets = { tst: 2 }; contents = [card(1), card(2)]; builtAt = now - hour;
  await look();
  assert.deepEqual([downloads, nextHours()], [2, 6]); // This file may be too old.
  now += 6 * hour; builtAt = now - hour; sets = { tst: 3 };
  await look(); // Grew again, but this file has the earlier card.
  assert.deepEqual([downloads, row().totalAdded, nextHours()], [3, 2, 6]);
  assert.ok(!existsSync(join(folder, "paper-cards.jsonl.gz")));
});

test("a failed look is tried again later and forgets nothing", async () => {
  const { db, row } = fakeDb(), now = Date.parse("2026-12-29T12:00:00Z");
  const sources = { sets: async () => ({ tst: 1 }), file: async () => ({ url: "", bytes: 1, builtAt: new Date(now) }), download: async () => { throw new Error("cut off"); } };
  assert.equal(await updatePaperCards(db, folder, 1, sources, () => now), true);
  assert.deepEqual([row().state, row().nextCheckAt.getTime() - now, row().fileNeededAt.getTime(), row().loadedFileAt], ["FAILED", 3_600_000, now, null]);
});

test("a download must be exactly the size Scryfall announced", async () => {
  const path = join(folder, "download"), builtAt = new Date();
  const answer = (body: string, status = 200, headers = {}) => (async () => new Response(body, { status, headers })) as unknown as typeof fetch;
  await downloadCardFile({ url: "https://x.test", bytes: 4, builtAt }, path, folder, answer("card"));
  assert.equal(await readFile(path, "utf8"), "card");
  await assert.rejects(downloadCardFile({ url: "https://x.test", bytes: 4, builtAt }, path, folder, answer("car")), /incomplete/);
  await assert.rejects(downloadCardFile({ url: "https://x.test", bytes: 4, builtAt }, path, folder, answer("cards")), /larger/);
  await assert.rejects(downloadCardFile({ url: "https://x.test", bytes: 4, builtAt }, path, folder, answer("", 429, { "retry-after": "7200" })),
    (error: any) => error.retryAfterMs === 7_200_000);
});

test("Admin says what is happening in words", () => {
  const row = { id: 1, state: "WAITING", nextCheckAt: new Date(), lastCheckedAt: new Date("2026-12-29T14:05:00Z"), setCounts: {}, fileNeededAt: null, loadedFileAt: null, lastAdded: 35, totalAdded: 94012 };
  assert.equal(paperCardStatusText(null), "Starting soon");
  assert.equal(paperCardStatusText(row), "94,012 added. Last checked 2026-12-29 14:05 UTC");
  assert.equal(paperCardStatusText({ ...row, state: "LOADING", lastAdded: 1200 }), "Adding cards: 1,200 so far");
  assert.match(paperCardStatusText({ ...row, state: "DOWN" }), /Waiting for Scryfall/);
});
