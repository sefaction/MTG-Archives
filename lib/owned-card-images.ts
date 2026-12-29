import type { PrismaClient } from "@prisma/client";
import { cardImageStore, type CardImageStore } from "./card-image-store";
import { parseCardImageUrl } from "./card-image-url";
import { getInventoryCardImagePair, type InventoryCardImageRow } from "./inventory-card-images";

const START_AFTER_MS = 2 * 60_000;
const BETWEEN_DOWNLOADS_MS = 2_000;
const BETWEEN_PASSES_MS = 60 * 60_000;
const WHEN_DOWN_MS = 15 * 60_000;
const PAGE = 200;

type Status = { state: "waiting" | "working" | "paused" | "full"; ready: number; total: number; done: boolean };
type Shared = typeof globalThis & { mtgOwnedCardImages?: Status };
const shared = globalThis as Shared;

type Pass = { finished: boolean; reason?: "down" | "full" };
type Options = { store?: Pick<CardImageStore, "keep">; pause?: () => Promise<void>; gone?: Set<string>; later?: Set<string>; status?: Status };

/** Go once through every printing any player owns, saving its front and back if they are missing or out of date. */
export async function saveOwnedCardImages(db: PrismaClient, options: Options = {}): Promise<Pass> {
  const store = options.store ?? cardImageStore();
  const pause = options.pause ?? (() => wait(BETWEEN_DOWNLOADS_MS));
  const gone = options.gone ?? new Set<string>();
  // One image that always fails must not hold up the rest, so the next pass starts beyond it.
  const later = options.later ?? new Set<string>();
  const status = options.status;
  const owned = { inventoryItems: { some: { quantity: { gt: 0 } } } };
  if (status) Object.assign(status, { state: "working", total: await db.card.count({ where: owned }), ...(status.done ? {} : { ready: 0 }) });
  let ready = 0, after: string | undefined;
  for (;;) {
    const cards = await db.card.findMany({
      where: { ...owned, ...(after ? { id: { gt: after } } : {}) }, orderBy: { id: "asc" }, take: PAGE,
      select: { id: true, layout: true, imageUri: true, cardFaces: true, allParts: true },
    });
    for (const card of cards) {
      // The same two pictures that Inventory shows.
      const { front, back } = getInventoryCardImagePair(card as unknown as InventoryCardImageRow);
      for (const url of new Set([front, back])) {
        const image = parseCardImageUrl(url);
        if (!image || gone.has(url) || later.has(url)) continue;
        const result = await store.keep(image.path, image.version);
        if (result === "down") {
          later.add(url);
          return { finished: false, reason: "down" };
        }
        if (result === "not-saved") return { finished: false, reason: "full" };
        if (result === "gone") gone.add(url);
        if (result !== "already") await pause();
      }
      ready++;
      if (status && !status.done) status.ready = ready;
    }
    if (cards.length < PAGE) break;
    after = cards.at(-1)!.id;
  }
  later.clear();
  if (status) Object.assign(status, { ready, total: ready, done: true, state: "waiting" });
  return { finished: true };
}

const wait = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms).unref?.(); });

/** Keep going for as long as the web server runs. Nothing here may stop the site from working. */
export function startOwnedCardImages(db: PrismaClient) {
  // Only an installation with a folder for Scryfall data has somewhere to keep them.
  if (shared.mtgOwnedCardImages || !process.env.SCRYFALL_CONTAINER_DATA_PATH) return;
  const status: Status = shared.mtgOwnedCardImages = { state: "waiting", ready: 0, total: 0, done: false };
  void (async () => {
    await wait(START_AFTER_MS);
    // Asked again after a restart, not every hour.
    const gone = new Set<string>(), later = new Set<string>();
    for (;;) {
      let next = BETWEEN_PASSES_MS;
      try {
        const pass = await saveOwnedCardImages(db, { gone, later, status });
        if (pass.reason) status.state = pass.reason === "full" ? "full" : "paused";
        if (pass.reason === "down") next = WHEN_DOWN_MS;
      } catch (error) {
        status.state = "paused";
        next = WHEN_DOWN_MS;
        console.warn("[card-images] owned cards will be tried again later", error instanceof Error ? error.name : "unknown");
      }
      await wait(next);
    }
  })();
}

export function ownedCardImageStatusText(status = shared.mtgOwnedCardImages) {
  if (!status) return "Not running";
  if (status.state === "full") return "Stopped: could not save to the server's disk, or less than 5 GB is free";
  const count = `${status.ready.toLocaleString("en-US")} of ${status.total.toLocaleString("en-US")} owned printings`;
  if (status.state === "paused") return `${count} (waiting for Scryfall)`;
  if (status.state === "waiting" && !status.done) return "Starting soon";
  return status.done ? `All ${status.total.toLocaleString("en-US")} owned printings checked` : `${count} so far`;
}
