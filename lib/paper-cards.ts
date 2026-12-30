import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rm, statfs } from "node:fs/promises";
import { join } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { StringDecoder } from "node:string_decoder";
import { createGunzip } from "node:zlib";
import type { PaperCardUpdate, Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import { acquisitionCatalogCardSchema } from "./acquisition-catalog";
import { cardWriteData } from "./card-import";
import { getBulkDataMetadataResult, getCollectorSetsResult, getScryfallConfig, getScryfallRuntimeStatus, type ScryfallCard } from "./scryfall";

const HOUR = 60 * 60_000;
const START_AFTER_MS = 10 * 60_000;
const LOOK_EVERY_MS = 10 * 60_000;
// Scryfall builds a new file about every 12 hours.
const WAIT_FOR_FILE_MS = 6 * HOUR;
const TRY_AGAIN_MS = HOUR;
const KEEP_FREE_BYTES = 5 * 1024 ** 3;
const LARGEST_FILE_BYTES = 1024 ** 3;
const LONGEST_LINE = 1024 ** 2;
// Adding a card is slow because its search text is built too. Small batches keep other work moving.
const BATCH = 100;

const setsSchema = z.object({ data: z.array(z.object({ code: z.string(), digital: z.boolean(), card_count: z.number().int().nonnegative() })) });
const fileSchema = z.object({
  type: z.literal("default_cards"), updated_at: z.string().datetime({ offset: true }),
  jsonl_download_uri: z.string().url(), compressed_size: z.number().int().positive().max(LARGEST_FILE_BYTES),
});
export type CardFile = { url: string; bytes: number; builtAt: Date };
type SetCounts = Record<string, number>;

/** Scryfall could not answer. `retryAfterMs` is how long it asked to be left alone. */
class Unavailable extends Error {
  constructor(readonly retryAfterMs = 0) { super("Scryfall is unavailable"); }
}
class DiskFull extends Error {}

/** True when a set is new or has more cards than last time. Old sets grow too, such as Secret Lair. */
export function setsGrew(before: SetCounts, now: SetCounts) {
  return Object.entries(now).some(([code, count]) => count > (before[code] ?? 0));
}

async function readSetCounts(): Promise<SetCounts> {
  const result = await getCollectorSetsResult();
  if (!result.ok) throw new Unavailable(result.error.retryAfterMs);
  return Object.fromEntries(setsSchema.parse(result.data).data.filter((set) => !set.digital).map((set) => [set.code, set.card_count]));
}

async function readCardFile(): Promise<CardFile> {
  const result = await getBulkDataMetadataResult("default_cards");
  if (!result.ok) throw new Unavailable(result.error.retryAfterMs);
  const file = fileSchema.parse(result.data);
  const url = new URL(file.jsonl_download_uri);
  if (url.protocol !== "https:" || url.hostname !== "data.scryfall.io" || !url.pathname.endsWith(".jsonl.gz"))
    throw new Error("Unexpected card file address");
  return { url: url.href, bytes: file.compressed_size, builtAt: new Date(file.updated_at) };
}

export async function downloadCardFile(file: CardFile, path: string, folder: string, request: typeof fetch = fetch) {
  await mkdir(folder, { recursive: true });
  const disk = await statfs(folder);
  if (disk.bavail * disk.bsize < KEEP_FREE_BYTES + file.bytes) throw new DiskFull();
  let response: Response;
  try {
    response = await request(file.url, {
      headers: { "User-Agent": getScryfallConfig().userAgent, Accept: "*/*" },
      redirect: "error", signal: AbortSignal.timeout(30 * 60_000),
    });
  } catch {
    throw new Unavailable();
  }
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Unavailable((Number(response.headers.get("retry-after")) || 0) * 1000);
  }
  let bytes = 0;
  const count = new Transform({ transform(chunk: Buffer, _encoding, done) {
    bytes += chunk.length;
    done(bytes > file.bytes ? new Error("Card file is larger than announced") : null, chunk);
  } });
  await pipeline(Readable.fromWeb(response.body as import("node:stream/web").ReadableStream), count, createWriteStream(path));
  if (bytes !== file.bytes) throw new Error("Card file is incomplete");
}

/** Every line of the file, without holding the file in memory. A cut-off file fails instead of ending early. */
async function* readLines(path: string) {
  const source = createReadStream(path), gunzip = createGunzip(), decoder = new StringDecoder("utf8");
  source.on("error", (error) => gunzip.destroy(error));
  source.pipe(gunzip);
  let pending = "";
  try {
    for await (const chunk of gunzip) {
      const lines = (pending + decoder.write(chunk as Buffer)).split("\n");
      pending = lines.pop()!;
      if (pending.length > LONGEST_LINE) throw new Error("Card file has an overlong line");
      yield* lines;
    }
    pending += decoder.end();
    if (pending) yield pending;
  } finally {
    source.destroy();
    gunzip.destroy();
  }
}

type LoadOptions = { added?: (count: number) => Promise<void>; pause?: (batchMs: number) => Promise<void> };

/** Add the paper cards in this file that the site does not have. Cards it has are left exactly as they are. */
export async function addMissingPaperCards(db: PrismaClient, path: string, builtAt: Date, options: LoadOptions = {}) {
  const pause = options.pause ?? ((ms: number) => wait(Math.max(ms, 1000)));
  const known = new Set((await db.card.findMany({ where: { scryfallId: { not: null } }, select: { scryfallId: true } })).map((card) => card.scryfallId));
  let batch: Prisma.CardCreateManyInput[] = [], added = 0, unreadable = 0;
  const save = async () => {
    const started = Date.now();
    // Someone may have looked a card up in the meantime; theirs stays.
    const { count } = await db.card.createMany({ data: batch, skipDuplicates: true });
    batch = [];
    added += count;
    await options.added?.(count);
    await pause(Date.now() - started);
  };
  for await (const line of readLines(path)) {
    // Most lines are cards the site has. Skip those before the slower full read.
    const id = /^\{"object":"card","id":"([0-9a-f-]{36})"/.exec(line)?.[1];
    if (!line.trim() || (id && known.has(id))) continue;
    let card: ScryfallCard;
    try {
      card = acquisitionCatalogCardSchema.parse(JSON.parse(line)) as ScryfallCard;
    } catch {
      unreadable++;
      continue;
    }
    if (known.has(card.id) || card.digital || !card.games?.includes("paper")) continue;
    known.add(card.id);
    batch.push({ ...(cardWriteData(card) as Omit<Prisma.CardCreateManyInput, "scryfallId">),
      scryfallId: card.id, catalogOnly: true, lastSyncedAt: builtAt });
    if (batch.length === BATCH) await save();
  }
  if (batch.length) await save();
  if (unreadable) console.warn(`[paper-cards] skipped ${unreadable} unreadable cards`);
  return added;
}

/** Cards someone now owns, wants or plays are ordinary cards again, so their price history starts. */
export async function noticeUsedCards(db: PrismaClient) {
  const used = await db.$queryRaw<{ id: string }[]>`
    SELECT c.id FROM "Card" c JOIN (
      SELECT "cardId" FROM "InventoryItem" UNION SELECT "cardId" FROM "DeckCard" UNION SELECT "cardId" FROM "WishlistItem"
      UNION SELECT "cardId" FROM "TradeWishlistItem" UNION SELECT "cardId" FROM "CardRequestLine"
    ) used ON used."cardId" = c.id WHERE c."catalogOnly"`;
  // An update that changes nothing would still make Inventory forget its saved pages.
  for (let start = 0; start < used.length; start += 1000)
    await db.card.updateMany({ where: { id: { in: used.slice(start, start + 1000).map((card) => card.id) } }, data: { catalogOnly: false } });
  return used.length;
}

type Sources = {
  sets: () => Promise<SetCounts>; file: () => Promise<CardFile>;
  download: (file: CardFile, path: string, folder: string) => Promise<void>; pause?: LoadOptions["pause"];
};
const scryfall: Sources = { sets: readSetCounts, file: readCardFile, download: downloadCardFile };

/** One look for new cards, if it is time. Returns false when it is not, or another process is looking. */
export async function updatePaperCards(db: PrismaClient, folder: string, everyMs: number, sources = scryfall, clock = Date.now): Promise<boolean> {
  const at = (ms: number) => new Date(clock() + ms);
  await db.paperCardUpdate.createMany({ data: { id: 1, nextCheckAt: at(0) }, skipDuplicates: true });
  const save = (data: Prisma.PaperCardUpdateUpdateInput) => db.paperCardUpdate.update({ where: { id: 1 }, data });
  // Holding the next look back also makes a restart in the middle wait, not download again at once.
  const { count } = await db.paperCardUpdate.updateMany({ where: { id: 1, nextCheckAt: { lte: at(0) } }, data: { nextCheckAt: at(TRY_AGAIN_MS) } });
  if (!count) return false;
  const path = join(folder, "paper-cards.jsonl.gz");
  try {
    const before = await db.paperCardUpdate.findUniqueOrThrow({ where: { id: 1 } });
    const sets = await sources.sets();
    const needed = setsGrew(before.setCounts as SetCounts, sets) ? at(0) : before.fileNeededAt;
    await save({ setCounts: sets, fileNeededAt: needed });
    if (needed) {
      const file = await sources.file();
      const current = file.builtAt >= needed;
      // An older file may lack the new cards, so wait for the next. The very first load is worth doing right away.
      // When sets grow at every look, a file built since the last look still has the earlier cards.
      if (current || !before.loadedFileAt || (before.fileNeededAt && file.builtAt >= before.fileNeededAt)) {
        await sources.download(file, path, folder);
        await save({ state: "LOADING", lastAdded: 0 });
        await addMissingPaperCards(db, path, file.builtAt, { pause: sources.pause,
          added: async (count) => { await save({ lastAdded: { increment: count }, totalAdded: { increment: count }, nextCheckAt: at(TRY_AGAIN_MS) }); } });
        await save({ loadedFileAt: file.builtAt, ...(current ? { fileNeededAt: null } : {}) });
      }
      await save({ state: "WAITING", lastCheckedAt: at(0), nextCheckAt: at(current ? everyMs : Math.min(everyMs, WAIT_FOR_FILE_MS)) });
    } else await save({ state: "WAITING", lastCheckedAt: at(0), nextCheckAt: at(everyMs) });
  } catch (error) {
    const wait = Math.max(TRY_AGAIN_MS, error instanceof Unavailable ? Math.min(error.retryAfterMs, 24 * HOUR) : 0);
    await save({ state: error instanceof DiskFull ? "FULL" : error instanceof Unavailable ? "DOWN" : "FAILED", nextCheckAt: at(wait) });
    console.warn("[paper-cards] will try again later", error instanceof Error ? error.message.slice(0, 200) : "unknown");
  } finally {
    await rm(path, { force: true }).catch(() => {});
  }
  return true;
}

const wait = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms).unref?.(); });
const shared = globalThis as typeof globalThis & { mtgPaperCards?: boolean };

/** Keep going for as long as the web server runs. Nothing here may stop the site from working. */
export function startPaperCards(db: PrismaClient) {
  const folder = process.env.SCRYFALL_CONTAINER_DATA_PATH;
  const { bulkDataEnabled, bulkRefreshHours } = getScryfallRuntimeStatus();
  if (shared.mtgPaperCards || !folder || !bulkDataEnabled) return;
  shared.mtgPaperCards = true;
  void (async () => {
    await wait(START_AFTER_MS);
    for (;;) {
      try {
        await noticeUsedCards(db);
        // More than once a day finds nothing new: the file is rebuilt only twice.
        await updatePaperCards(db, folder, Math.max(bulkRefreshHours, 24) * HOUR);
      } catch (error) {
        console.warn("[paper-cards] will try again later", error instanceof Error ? error.name : "unknown");
      }
      await wait(LOOK_EVERY_MS);
    }
  })();
}

export function paperCardStatusText(update: PaperCardUpdate | null) {
  if (!getScryfallRuntimeStatus().bulkDataEnabled) return "Turned off";
  const number = (value: number) => value.toLocaleString("en-US");
  if (update?.state === "LOADING") return `Adding cards: ${number(update.lastAdded)} so far`;
  const total = update?.totalAdded ? `${number(update.totalAdded)} added` : "None added yet";
  if (update?.state === "FULL") return `${total}. Stopped: less than 5 GB is free on the server's disk`;
  if (update?.state === "DOWN") return `${total}. Waiting for Scryfall`;
  if (update?.state === "FAILED") return `${total}. The last try failed; trying again within the hour`;
  if (!update?.lastCheckedAt) return "Starting soon";
  return `${total}. Last checked ${update.lastCheckedAt.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}
