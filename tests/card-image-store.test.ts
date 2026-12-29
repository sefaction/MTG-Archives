import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { copyBackupDirectory } from "../lib/backup";
import { createCardImageStore } from "../lib/card-image-store";
import { cardImageSrc } from "../lib/card-image-url";

const picture = "front/a/c/ac677309-846e-4bd8-8263-5d5bcf130083";
const path = `normal/${picture}.jpg`;
const jpeg = (mark: number) => Buffer.from([0xff, 0xd8, 0xff, mark]);
const yes = async () => true, no = async () => false;

async function folder(run: (root: string) => Promise<void>) {
  const root = await mkdtemp(join(tmpdir(), "card-images-"));
  try { await run(root); } finally { await rm(root, { recursive: true, force: true }); }
}

test("only Scryfall card images use the site's copy", () => {
  assert.equal(cardImageSrc(`https://cards.scryfall.io/${path}?1797557323`), `/card-images/${path}?1797557323`);
  assert.equal(cardImageSrc(`https://cards.scryfall.io/${path}`), `/card-images/${path}`);
  for (const other of ["/api/acquisition/1/photos/2", "https://errors.scryfall.com/missing.jpg", "https://cards.scryfall.io/normal/front/../../x.jpg", "", null, undefined])
    assert.equal(cardImageSrc(other), other);
});

test("an image is downloaded once, then read from disk", () => folder(async (root) => {
  let requests = 0;
  const store = createCardImageStore(root, async () => { requests++; return new Response(jpeg(1)); }, 0);
  const both = await Promise.all([store.get(path, "1797557323", yes), store.get(path, "1797557323", yes)]);
  assert.deepEqual([both[0]?.bytes, both[1]?.type, requests], [jpeg(1), "image/jpeg", 1]);
  const offline = createCardImageStore(root, async () => { throw new Error("down"); }, 0);
  const again = await offline.get(path, "1", no);
  assert.deepEqual([again?.bytes, again?.current], [jpeg(1), true]);
  assert.deepEqual((await readdir(join(root, "normal/front/a/c"))).filter((name) => name.endsWith(".part")), []);
}));

test("a newer version replaces the saved one, which still serves while Scryfall is down", () => folder(async (root) => {
  const later = String(Math.floor(Date.now() / 1000) + 3600);
  await createCardImageStore(root, async () => new Response(jpeg(1)), 0).get(path, null, yes);
  let requests = 0;
  const down = createCardImageStore(root, async () => { requests++; throw new Error("down"); }, 0);
  const old = await down.get(path, later, yes);
  assert.deepEqual([old?.bytes, old?.current], [jpeg(1), false]);
  assert.equal(await down.keep(path, later), "down");
  // Another size stands in, and nothing waits for Scryfall again right away.
  assert.deepEqual((await down.get(`large/${picture}.jpg`, null, yes))?.bytes, jpeg(1));
  assert.equal(await down.get(`art_crop/${picture}.jpg`, null, yes), null);
  assert.equal(requests, 1);
  // The saved picture is shown right away, and its replacement is there next time.
  const up = createCardImageStore(root, async () => new Response(jpeg(2)), 0);
  assert.deepEqual((await up.get(path, later, yes))?.bytes, jpeg(1));
  assert.equal(await up.keep(path, later), "saved");
  assert.deepEqual(await readFile(join(root, path)), jpeg(2));
}));

test("nothing is fetched for visitors, bad paths or answers that are not pictures, or saved on a full disk", () => folder(async (root) => {
  let requests = 0;
  const store = createCardImageStore(root, async () => { requests++; return new Response("<html>"); }, 0);
  assert.equal(await store.get(path, null, no), null);
  assert.equal(await store.get("../../etc/passwd", null, yes), null);
  assert.equal(requests, 0);
  assert.equal(await store.get(path, null, yes), null);
  await assert.rejects(stat(join(root, path)));
  const full = createCardImageStore(root, async () => new Response(jpeg(1)), Number.MAX_SAFE_INTEGER);
  assert.deepEqual((await full.get(path, null, yes))?.bytes, jpeg(1));
  await assert.rejects(stat(join(root, path)));
}));

test("a refusal keeps the server away from Scryfall", () => folder(async (root) => {
  let requests = 0;
  const store = createCardImageStore(root, async () => { requests++; return new Response(null, { status: 429, headers: { "retry-after": "3600" } }); }, 0);
  assert.deepEqual([await store.keep(path, null), await store.keep(`large/${picture}.jpg`, null), requests], ["down", "down", 1]);
}));

test("backups leave saved card images out", () => folder(async (root) => {
  const before = process.env.SCRYFALL_CONTAINER_DATA_PATH, source = join(root, "scryfall");
  process.env.SCRYFALL_CONTAINER_DATA_PATH = source;
  try {
    await mkdir(join(source, "card-images/normal"), { recursive: true });
    await writeFile(join(source, "card-images/normal/a.jpg"), "x");
    await writeFile(join(source, "bulk.json"), "{}");
    await copyBackupDirectory(source, join(root, "copy"), join(root, "backups"));
    assert.deepEqual(await readdir(join(root, "copy")), ["bulk.json"]);
  } finally {
    if (before === undefined) delete process.env.SCRYFALL_CONTAINER_DATA_PATH; else process.env.SCRYFALL_CONTAINER_DATA_PATH = before;
  }
}));

test("every page draws card images through the saved copy", async () => {
  const missed: string[] = [];
  for (const base of ["app", "components"])
    for (const name of await readdir(base, { recursive: true })) {
      // The boundary editor only shows a member's own scan.
      if (!name.endsWith(".tsx") || name.endsWith("AcquisitionCardRegionEditor.tsx")) continue;
      const source = await readFile(join(base, name), "utf8");
      for (const [tag] of source.matchAll(/<img\b[\s\S]*?\/>|backgroundImage: `url[^`]*`/g))
        // Scans and other private pictures have their own addresses.
        if (!/cardImageSrc\(|src=\{`\/api\/|src=\{referenceUrl\}|src="\//.test(tag)) missed.push(`${name}: ${tag.slice(0, 80)}`);
    }
  assert.deepEqual(missed, []);
});
