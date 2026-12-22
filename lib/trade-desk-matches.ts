import type { PrismaClient } from "@prisma/client";
import type { TradeDeskMatch } from "../components/TradeDeskMatches";
import { toTradeBuilderItem } from "./trade-builder-item";
import { getWishlistMatches, type WishlistMatch } from "./wishlist-matches";

const reasonText = (match: WishlistMatch) => match.reasons.map(reason => `${reason.label} × ${reason.quantity}`).join(" · ");

/**
 * Matches between the viewer and one trade partner, both ways, as trade
 * desk cards. Printings already shown as member wishes are left out.
 */
export async function readTradeDeskMatches(db: PrismaClient, viewerId: string, partnerPlayerId: string,
  preferredPriceProvider: string | null | undefined, shown: { want: Set<string>; have: Set<string> }) {
  const [want, have] = await Promise.all([
    getWishlistMatches(db, viewerId, "want", { partnerPlayerId }),
    getWishlistMatches(db, viewerId, "have", { partnerPlayerId }),
  ]);
  const ids = [...want, ...have].flatMap(match => match.trade ? [match.trade.inventoryItemId] : []);
  const items = ids.length ? await db.inventoryItem.findMany({
    where: { id: { in: ids } }, include: { card: true, location: true },
  }) : [];
  const byId = new Map(items.map(item => [item.id, item]));
  const rows = (matches: WishlistMatch[], skip: Set<string>, seen = new Set<string>()) => matches.flatMap((match): TradeDeskMatch[] => {
    const item = match.trade && byId.get(match.trade.inventoryItemId);
    if (!item || skip.has(item.cardId)) return [];
    // One card per printing and finish, even when two accounts share an inventory owner.
    const printing = `${item.cardId}:${item.foilStatus}`;
    if (seen.has(printing)) return [];
    seen.add(printing);
    const need = Math.max(1, ...match.reasons.map(reason => reason.quantity));
    const builder = { ...toTradeBuilderItem(item, preferredPriceProvider), available: Math.min(item.quantity, match.available) };
    return [{ key: `${item.id}:${match.reasons.map(reason => reason.label).join(",")}`, item: builder,
      reasons: reasonText(match), available: match.available, suggested: Math.min(builder.available, need) }];
  });
  return { want: rows(want, shown.want), have: rows(have, shown.have) };
}
