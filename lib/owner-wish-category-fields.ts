// Client-safe pieces of the From members and Set Completion browser. Keep
// server-only imports (Prisma, catalog queries) in owner-wish-categories.ts.

export type OwnerCategoryWish =
  | { kind: "members"; id: string; quantity: number; memberName: string; memberPlayerId: string;
      notes: string | null; ownedWarning?: string; printingLabel: string }
  | { kind: "sets"; id: string; setCode: string; mode: string; collectorNumber: string | null;
      preferredFinish: string; allowOtherSets: boolean; allowOtherFinishes: boolean; printingLabel: string;
      preferenceLabel: string; collectorHref: string };

export const OWNER_CATEGORY_SORT_FIELDS = ["cardName", "quantity", "member", "printingPreference", "setCode",
  "collectorNumber", "rarity", "manaCost", "typeLine", "colorIdentity", "releasedAt", "preferredPriceLabel", "updatedAt"] as const;
