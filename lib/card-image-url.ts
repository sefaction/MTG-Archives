// The same address Scryfall uses, so nothing else about a card needs to be known.
const PATH = /^(?:small|normal|large|png|art_crop|border_crop)\/(?:front|back)\/([0-9a-f])\/([0-9a-f])\/\1\2[0-9a-f]{6}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(?:jpg|png)$/;
const SCRYFALL = "https://cards.scryfall.io/";

export function isCardImagePath(path: string) {
  return PATH.test(path);
}

export function scryfallImageUrl(path: string, version: string | null) {
  return `${SCRYFALL}${path}${version ? `?${version}` : ""}`;
}

/** The path and version in a Scryfall card image address, or null for anything else. */
export function parseCardImageUrl(url: string | null | undefined) {
  if (!url?.startsWith(SCRYFALL)) return null;
  const [path, version = ""] = url.slice(SCRYFALL.length).split("?");
  return isCardImagePath(path) ? { path, version: /^\d{1,12}$/.test(version) ? version : null } : null;
}

/**
 * Where the browser should load a card image: this site's saved copy (see `lib/card-image-store.ts`).
 * Anything that is not a Scryfall card image, such as a scan, is returned unchanged.
 */
export function cardImageSrc<T extends string | null | undefined>(url: T): T | string {
  const image = parseCardImageUrl(url);
  return image ? `/card-images/${image.path}${image.version ? `?${image.version}` : ""}` : url;
}
