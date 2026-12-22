import { publicWishlistCategories } from "./public-wishlist";

const DECK_LABEL = publicWishlistCategories.find(category => category.value === "decks")!.label;

type MatchWish = {
  kind: "matches"; direction: "want" | "have"; memberPlayerId: string | null; requested: boolean;
  inventoryItemId: string; available: number; member: string; reasons: { label: string; quantity: number }[];
};

/**
 * One member request per card still short for your decks: the member with
 * the most free copies, asking for the shortage (capped at their free copies).
 * Cards already requested from someone are left alone.
 */
export function deckShortageRequests(rows: { name: string; wish: MatchWish }[]) {
  const best = new Map<string, { inventoryItemId: string; quantity: number; member: string; available: number }>();
  const requestedNames = new Set(rows.filter(row => row.wish.requested).map(row => row.name.toLowerCase()));
  for (const { name, wish } of rows) {
    const deck = wish.reasons.find(reason => reason.label === DECK_LABEL);
    const key = name.toLowerCase();
    if (wish.direction !== "want" || !deck || !wish.memberPlayerId || requestedNames.has(key)) continue;
    const prior = best.get(key);
    if (prior && prior.available >= wish.available) continue;
    best.set(key, { inventoryItemId: wish.inventoryItemId, quantity: Math.min(deck.quantity, wish.available),
      member: wish.member, available: wish.available });
  }
  const requests = [...best.values()];
  return { requests: requests.map(({ inventoryItemId, quantity }) => ({ inventoryItemId, quantity })),
    copies: requests.reduce((sum, request) => sum + request.quantity, 0),
    members: new Set(requests.map(request => request.member)).size };
}
