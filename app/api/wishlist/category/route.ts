import { getCurrentUser } from "@/lib/auth";
import { listPageSize } from "@/lib/list-browse";
import { getOwnerCategoryWishes } from "@/lib/owner-wish-categories";
import { prisma } from "@/lib/prisma";
import { flatWishlistParams, ownerWishlistReason } from "@/lib/wishlist-browse";

const headers = { "Cache-Control": "private, no-store" };

// Infinite browsing for the From members, Set Completion and Matches tabs.
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.forcePasswordChange) {
    return Response.json({ error: "Sign in to browse your Wishlist." }, { status: 401, headers });
  }
  const params = flatWishlistParams(new URL(request.url).searchParams);
  const reason = ownerWishlistReason(params);
  if (reason !== "members" && reason !== "sets" && reason !== "matches") return Response.json({ error: "Choose a Wishlist category." }, { status: 400, headers });
  const size = listPageSize(params.pageSize, user.listPageSize ?? 25);
  const result = await getOwnerCategoryWishes(prisma, user, reason, params, size);
  return Response.json({ rows: result.rows, totalMatchingCount: result.totalMatchingCount,
    hasNextPage: result.page < result.totalPages, nextPage: result.page + 1 }, { headers });
}
