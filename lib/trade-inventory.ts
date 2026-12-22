import { InventorySourceType, type InventoryItem } from "@prisma/client";
import { tradeHoldingKinds } from "./location-kinds";

export const seasonLeagueLink = { league: { seasonLocationTypeId: { not: null } } };
export const ordinaryStockLocation = { commanderLeagueLinks: { none: seasonLeagueLink } };
export const outsideSeasonStorage = { NOT: { location: { commanderLeagueLinks: { some: seasonLeagueLink } } } };
// Free stock: not league season copies and not held in a trade holding location
// (#1401). One NOT keeps the shape callers spread next to their own filters.
export const ordinaryTradeStock = {
  seasonCopy: null,
  NOT: { location: { OR: [{ commanderLeagueLinks: { some: seasonLeagueLink } }, { kind: { in: [...tradeHoldingKinds] } }] } },
};

type TradedCopy = Pick<
  InventoryItem,
  | "cardId"
  | "originalOpenerId"
  | "foil"
  | "foilStatus"
  | "condition"
  | "language"
  | "roundId"
  | "acquiredFromPullId"
  | "notes"
>;

/** A received trade lot is distinct from existing copies, even of the same printing. */
export function receivedTradeInventoryData(
  item: TradedCopy,
  quantity: number,
  ownerId: string,
  locationId: string,
) {
  return {
    // Explicit fields prevent caller objects from carrying IDs, relations or source location.
    cardId: item.cardId,
    originalOpenerId: item.originalOpenerId,
    foil: item.foil,
    foilStatus: item.foilStatus,
    condition: item.condition,
    language: item.language,
    roundId: item.roundId,
    acquiredFromPullId: item.acquiredFromPullId,
    notes: item.notes,
    currentOwnerId: ownerId,
    quantity,
    sourceType: InventorySourceType.TRADE,
    locationId,
    locationSection: null,
  };
}
