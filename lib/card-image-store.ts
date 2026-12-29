import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, statfs, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { isCardImagePath, scryfallImageUrl } from "./card-image-url";

const MAX_BYTES = 10 * 1024 * 1024;
const KEEP_FREE_BYTES = 5 * 1024 ** 3;
const TIMEOUT_MS = 10_000;
// While Scryfall is down, do not make every image on a page wait for it.
const RETRY_AFTER_MS = 60_000;

export type CardImage = { bytes: Uint8Array; type: string; current: boolean };
type Download = { bytes: Buffer; type: string } | null;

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

  async function save(path: string, bytes: Buffer) {
    const file = join(root, path), part = `${file}.${randomUUID()}.part`;
    try {
      await mkdir(dirname(file), { recursive: true });
      const disk = await statfs(root);
      if (disk.bavail * disk.bsize < keepFree) return;
      await writeFile(part, bytes);
      await rename(part, file);
    } catch (error) {
      await rm(part, { force: true }).catch(() => {});
      console.warn("[card-images] could not save an image", (error as NodeJS.ErrnoException).code ?? "unknown");
    }
  }

  async function download(path: string, version: string | null): Promise<Download> {
    if (Date.now() < downUntil) return null;
    let response: Response, bytes: Buffer;
    try {
      response = await request(scryfallImageUrl(path, version), {
        headers: { "User-Agent": process.env.SCRYFALL_USER_AGENT || "MTG-Archives/1.0", Accept: "image/*" },
        redirect: "error",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.status >= 500 || response.status === 429) throw new Error("unavailable");
      if (!response.ok || Number(response.headers.get("content-length")) > MAX_BYTES) {
        await response.body?.cancel();
        return null;
      }
      bytes = Buffer.from(await response.arrayBuffer());
    } catch {
      downUntil = Date.now() + RETRY_AFTER_MS;
      return null;
    }
    const type = imageType(bytes);
    if (!type || bytes.length > MAX_BYTES) return null;
    await save(path, bytes);
    return { bytes, type };
  }

  return {
    /**
     * The saved image, downloading it first when `mayDownload`. If Scryfall cannot be reached, an older
     * copy or another size of the same picture is better than nothing. Null when there is neither.
     */
    async get(path: string, version: string | null, mayDownload: () => Promise<boolean>): Promise<CardImage | null> {
      if (!isCardImagePath(path)) return null;
      const own = await saved(path, version);
      if (own?.current) return own;
      if (await mayDownload()) {
        const key = `${path}?${version ?? ""}`;
        const running = downloads.get(key) ?? download(path, version).finally(() => downloads.delete(key));
        downloads.set(key, running);
        const found = await running;
        if (found) return { ...found, current: true };
      }
      if (own) return own;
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
  };
}
