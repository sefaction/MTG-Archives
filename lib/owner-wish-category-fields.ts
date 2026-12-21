// Client-safe pieces of the From members and Set Completion browser. Keep
// server-only imports (Prisma, catalog queries) in owner-wish-categories.ts.

export type OwnerCategoryWish =
  | { kind: "members"; id: string; quantity: number; memberName: string; memberPlayerId: string;
      notes: string | null; ownedWarning?: string; printingLabel: string }
  | { kind: "sets"; id: string; setCode: string; mode: string; collectorNumber: string | null;
      preferredFinish: string; allowOtherSets: boolean; allowOtherFinishes: boolean; printingLabel: string;
      preferenceLabel: string; collectorHref: string }
  | { kind: "matches"; id: string; direction: "want" | "have"; member: string; memberPlayerId: string | null;
      inventoryItemId: string; available: number; reasons: { label: string; quantity: number }[];
      /** Copies a request or offer starts with: the free copies, capped at the largest single need. */
      suggested: number; finish: string; printingLabel: string; inventoryHref: string;
      /** The viewer already has an open member wish for this card from this member. */
      requested: boolean };

export type MatchDirection = "want" | "have";

export const matchDirection = (value: string | undefined): MatchDirection => value === "have" ? "have" : "want";

/** The trade desk with this member, prefilled with the copy on the right side. */
export function matchTradeHref(wish: Extract<OwnerCategoryWish, { kind: "matches" }>) {
  if (!wish.memberPlayerId) return null;
  return `/trades?${new URLSearchParams({ receiverId: wish.memberPlayerId,
    [wish.direction === "want" ? "requestedInventoryItemId" : "offeredInventoryItemId"]: wish.inventoryItemId })}`;
}

export const OWNER_CATEGORY_SORT_FIELDS = ["cardName", "quantity", "member", "printingPreference", "setCode",
  "collectorNumber", "rarity", "manaCost", "typeLine", "colorIdentity", "releasedAt", "preferredPriceLabel", "updatedAt", "available"] as const;
