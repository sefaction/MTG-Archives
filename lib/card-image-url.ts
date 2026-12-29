// The same address Scryfall uses, so nothing else about a card needs to be known.
const PATH = /^(?:small|normal|large|png|art_crop|border_crop)\/(?:front|back)\/([0-9a-f])\/([0-9a-f])\/\1\2[0-9a-f]{6}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(?:jpg|png)$/;
const SCRYFALL = "https://cards.scryfall.io/";

export function isCardImagePath(path: string) {
  return PATH.test(path);
}

export function scryfallImageUrl(path: string, version: string | null) {
  return `${SCRYFALL}${path}${version ? `?${version}` : ""}`;
}

/**
 * Where the browser should load a card image: this site's saved copy (see `lib/card-image-store.ts`).
 * Anything that is not a Scryfall card image, such as a scan, is returned unchanged.
 */
export function cardImageSrc<T extends string | null | undefined>(url: T): T | string {
  if (!url?.startsWith(SCRYFALL)) return url;
  const [path, version = ""] = url.slice(SCRYFALL.length).split("?");
  return isCardImagePath(path) ? `/card-images/${path}${/^\d+$/.test(version) ? `?${version}` : ""}` : url;
}
