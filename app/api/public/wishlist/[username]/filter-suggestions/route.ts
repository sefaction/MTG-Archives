import { foldCardName } from "@/lib/card-name-search";
import { prisma } from "@/lib/prisma";
import { getPublicWishlistReferences } from "@/lib/public-wishlist";
import { publicInventoryUsername } from "@/lib/public-inventory-link";

export const dynamic = "force-dynamic";
export async function GET(request: Request, context: { params: Promise<{ username: string }> }) {
  const { username } = await context.params;
  const query = new URL(request.url).searchParams;
  const view = await getPublicWishlistReferences(prisma, publicInventoryUsername(username));
  if (!view) return Response.json({ error: "Wishlist unavailable" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  const name = foldCardName((query.get("q") ?? "").slice(0, 120)), category = query.get("category");
  const names = name && query.get("kind") === "cardName" ? [...new Set(view.wishes.filter(wish =>
    (!category || category === "all" || wish.category === category) && foldCardName(wish.name).includes(name)).map(wish => wish.name))].sort((a, b) => a.localeCompare(b)) : [];
  return Response.json({ suggestions: names.slice(0, 12).map(value => ({ value, label: value })) }, { headers: { "Cache-Control": "no-store" } });
}
