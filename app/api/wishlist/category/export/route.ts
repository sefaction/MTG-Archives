import { requireLogin } from "@/lib/auth";
import { csvDownload } from "@/lib/list-csv";
import { getOwnerCategoryWishes } from "@/lib/owner-wish-categories";
import { prisma } from "@/lib/prisma";
import { wishCategoryCsv } from "@/lib/wish-category-csv";
import { flatWishlistParams, ownerWishlistReason } from "@/lib/wishlist-browse";

/** Every filtered row of the From members, Set Completion or Matches tab. */
const EXPORT_LIMIT = 100_000;

export async function GET(request: Request) {
  const user = await requireLogin();
  const params = flatWishlistParams(new URL(request.url).searchParams);
  const reason = ownerWishlistReason(params);
  if (reason !== "members" && reason !== "sets" && reason !== "matches") {
    return Response.json({ error: "Choose a Wishlist category." }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  }
  const result = await getOwnerCategoryWishes(prisma, user, reason, { ...params, page: "1" }, EXPORT_LIMIT);
  return csvDownload(`wishlist-${reason}${reason === "matches" ? `-${params.direction === "have" ? "others-want" : "i-want"}` : ""}.csv`,
    wishCategoryCsv(reason, result.rows));
}
