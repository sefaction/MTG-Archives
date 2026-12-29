import assert from "node:assert/strict";
import test from "node:test";
import type { PrismaClient } from "@prisma/client";
import type { KeepResult } from "../lib/card-image-store";
import { ownedCardImageStatusText, saveOwnedCardImages } from "../lib/owned-card-images";

const uuid = (n: number) => `ab${String(n).padStart(6, "0")}-846e-4bd8-8263-5d5bcf130083`;
const url = (n: number, side = "front") => `https://cards.scryfall.io/normal/${side}/a/b/${uuid(n)}.jpg?17`;
const cards = Array.from({ length: 450 }, (_, n) => ({ id: String(n).padStart(4, "0"), imageUri: url(n),
  cardFaces: n === 0 ? [{ image_uris: { normal: url(0) } }, { image_uris: { normal: url(0, "back") } }] : null }));
const queries: any[] = [];
const db = { card: {
  count: async () => cards.length,
  findMany: async ({ where, take }: any) => { queries.push(where); return cards.filter((card) => card.id > (where.id?.gt ?? "")).slice(0, take); },
} } as unknown as PrismaClient;

test("every owned printing is saved once, front and back, with a pause after each download", async () => {
  const kept = new Set<string>();
  let pauses = 0;
  const store = { keep: async (path: string): Promise<KeepResult> => { if (kept.has(path)) return "already"; kept.add(path); return "saved"; } };
  const options = { store, pause: async () => { pauses++; } };
  assert.deepEqual(await saveOwnedCardImages(db, options), { finished: true });
  assert.deepEqual([kept.size, pauses], [451, 451]);
  assert.ok(queries.every((where) => where.inventoryItems.some.quantity.gt === 0));
  await saveOwnedCardImages(db, options);
  assert.equal(pauses, 451);
});

test("it stops when Scryfall is down, moves past an image that keeps failing, and reports progress", async () => {
  const asked: string[] = [], later = new Set<string>(), gone = new Set<string>();
  const status = { state: "waiting" as const, ready: 0, total: 0, done: false };
  const store = { keep: async (path: string): Promise<KeepResult> => {
    asked.push(path);
    return path.includes(uuid(3)) ? "down" : path.includes(uuid(5)) ? "gone" : "already";
  } };
  const options = { store, pause: async () => {}, later, gone, status };
  assert.deepEqual(await saveOwnedCardImages(db, options), { finished: false, reason: "down" });
  assert.match(ownedCardImageStatusText(status), /^3 of 450 owned printings/);
  assert.deepEqual(await saveOwnedCardImages(db, options), { finished: true });
  assert.equal(ownedCardImageStatusText(status), "All 450 owned printings checked");
  asked.length = 0;
  await saveOwnedCardImages(db, options);
  assert.ok(asked.some((path) => path.includes(uuid(3))));
  assert.ok(!asked.some((path) => path.includes(uuid(5))));
  assert.deepEqual(await saveOwnedCardImages(db, { ...options, store: { keep: async () => "not-saved" } }), { finished: false, reason: "full" });
});
