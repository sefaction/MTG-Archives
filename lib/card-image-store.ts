import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, statfs, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { isCardImagePath, scryfallImageUrl } from "./card-image-url";

const MAX_BYTES = 10 * 1024 * 1024;
const KEEP_FREE_BYTES = 5 * 1024 ** 3;
const TIMEOUT_MS = 10_000;
// While Scryfall is down, do not make every image on a page wait for it.
const RETRY_AFTER_MS = 60_000;
// Scryfall refused us, so stay away longer.
const REFUSED_MS = 10 * 60_000;

export type CardImage = { bytes: Uint8Array; type: string; current: boolean };
/** `gone`: Scryfall has no such picture. `down`: Scryfall is unavailable or asked us to wait. */
type Download = { bytes: Buffer; type: string; saved: boolean } | "gone" | "down";
export type KeepResult = "already" | "saved" | "gone" | "down" | "not-saved";

export function cardImageRoot(env: Record<string, string | undefined> = process.env) {
  return join(env.SCRYFALL_CONTAINER_DATA_PATH || "/app/data/scryfall", "card-images");
}

function imageType(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  return null;
}

/** Card images kept on this server's disk the first time someone needs them. */
export function createCardImageStore(root: string, request: typeof fetch = fetch, keepFree = KEEP_FREE_BYTES) {
  const downloads = new Map<string, Promise<Download>>();
  let downUntil = 0;

  async function saved(path: string, version: string | null): Promise<CardImage | null> {
    try {
      const file = join(root, path);
      const [bytes, info] = await Promise.all([readFile(file), stat(file)]);
      const type = imageType(bytes);
      // Scryfall's version is the time the picture last changed, so a copy saved after that is current.
      return type && { bytes, type, current: !version || info.mtimeMs >= Number(version) * 1000 };
    } catch {
      return null;
    }
  }

  async function isCurrent(path: string, version: string | null) {
    const info = await stat(join(root, path)).catch(() => null);
    return Boolean(info?.size) && (!version || info!.mtimeMs >= Number(version) * 1000);
  }

  async function save(path: string, bytes: Buffer) {
    const file = join(root, path), part = `${file}.${randomUUID()}.part`;
    try {
      await mkdir(dirname(file), { recursive: true });
      const disk = await statfs(root);
      if (disk.bavail * disk.bsize < keepFree) return false;
      await writeFile(part, bytes);
      await rename(part, file);
      return true;
    } catch (error) {
      await rm(part, { force: true }).catch(() => {});
      console.warn("[card-images] could not save an image", (error as NodeJS.ErrnoException).code ?? "unknown");
      return false;
    }
  }

  async function download(path: string, version: string | null): Promise<Download> {
    if (Date.now() < downUntil) return "down";
    let response: Response, bytes: Buffer, wait = RETRY_AFTER_MS;
    try {
      response = await request(scryfallImageUrl(path, version), {
        headers: { "User-Agent": process.env.SCRYFALL_USER_AGENT || "MTG-Archives/1.0", Accept: "image/*" },
        redirect: "error",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      // Scryfall asks to be left alone for a while. Do as it says, up to a day.
      if (response.status === 429 || response.status === 403 || response.status >= 500) {
        const asked = Number(response.headers.get("retry-after")) * 1000;
        wait = Math.min(Math.max(asked || 0, response.status >= 500 ? RETRY_AFTER_MS : REFUSED_MS), 24 * 60 * 60 * 1000);
        await response.body?.cancel();
        throw new Error("unavailable");
      }
      if (!response.ok || Number(response.headers.get("content-length")) > MAX_BYTES) {
        await response.body?.cancel();
        return "gone";
      }
      bytes = Buffer.from(await response.arrayBuffer());
    } catch {
      downUntil = Date.now() + wait;
      return "down";
    }
    const type = imageType(bytes);
    if (!type || bytes.length > MAX_BYTES) return "gone";
    return { bytes, type, saved: await save(path, bytes) };
  }

  function downloadOnce(path: string, version: string | null) {
    const key = `${path}?${version ?? ""}`;
    const running = downloads.get(key) ?? download(path, version).finally(() => downloads.delete(key));
    downloads.set(key, running);
    return running;
  }

  return {
    /**
     * The saved image first, always. An older version is shown while its replacement downloads for next time.
     * With nothing saved it is downloaded when `mayDownload`; failing that, another saved size of the same
     * picture stands in. Null when there is none, so the caller can send the browser to Scryfall.
     */
    async get(path: string, version: string | null, mayDownload: () => Promise<boolean>): Promise<CardImage | null> {
      if (!isCardImagePath(path)) return null;
      const own = await saved(path, version);
      if (own) {
        if (!own.current && await mayDownload()) void downloadOnce(path, version);
        return own;
      }
      if (await mayDownload()) {
        const found = await downloadOnce(path, version);
        if (typeof found !== "string") return { bytes: found.bytes, type: found.type, current: true };
      }
      const [size, ...rest] = path.split("/");
      // An art crop is a different picture from the whole card.
      if (size === "art_crop") return null;
      const picture = rest.join("/").replace(/\.\w+$/, "");
      for (const other of ["large", "normal", "png", "border_crop", "small"]) {
        const found = other !== size && await saved(`${other}/${picture}.${other === "png" ? "png" : "jpg"}`, null);
        if (found) return { ...found, current: false };
      }
      return null;
    },

    /** Save an image nobody is waiting for. */
    async keep(path: string, version: string | null): Promise<KeepResult> {
      if (!isCardImagePath(path)) return "gone";
      if (await isCurrent(path, version)) return "already";
      const found = await downloadOnce(path, version);
      return typeof found === "string" ? found : found.saved ? "saved" : "not-saved";
    },
  };
}

export type CardImageStore = ReturnType<typeof createCardImageStore>;

// Pages and the background job are built separately, and both must stop when Scryfall is down.
const shared = globalThis as typeof globalThis & { mtgCardImageStore?: CardImageStore };
export function cardImageStore() {
  return shared.mtgCardImageStore ??= createCardImageStore(cardImageRoot());
}
