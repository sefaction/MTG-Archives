import { getCurrentUser } from "@/lib/auth";
import { cardImageRoot, createCardImageStore } from "@/lib/card-image-store";
import { isCardImagePath, scryfallImageUrl } from "@/lib/card-image-url";

const store = createCardImageStore(cardImageRoot());

/** Card art is public, so anyone may read a saved copy. Only members can make the site download one. */
export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join("/");
  if (!isCardImagePath(path)) return new Response(null, { status: 404 });
  const query = new URL(request.url).search.slice(1).replace(/=$/, "");
  const version = /^\d{1,12}$/.test(query) ? query : null;
  const image = await store.get(path, version, async () => Boolean(await getCurrentUser()));
  // Nothing saved: the browser may still reach Scryfall itself.
  if (!image) return new Response(null, { status: 307, headers: { Location: scryfallImageUrl(path, version), "Cache-Control": "no-store" } });
  return new Response(image.bytes as BodyInit, { headers: {
    "Content-Type": image.type,
    "Content-Length": String(image.bytes.length),
    // A version never changes. A stand-in is only for now.
    "Cache-Control": !image.current ? "no-store" : version ? "public, max-age=31536000, immutable" : "public, max-age=86400",
  } });
}
