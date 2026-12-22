import { InventorySourceType, type InventoryItem } from "@prisma/client";
import type { TradeHoldingKind } from "./location-kinds";

const heldTradeKinds: TradeHoldingKind[] = ["TRADE_OUTGOING"];

export const seasonLeagueLink = { league: { seasonLocationTypeId: { not: null } } };
export const ordinaryStockLocation = { commanderLeagueLinks: { none: seasonLeagueLink } };
export const outsideSeasonStorage = { NOT: { location: { commanderLeagueLinks: { some: seasonLeagueLink } } } };
// Free stock: not league season copies and not pulled into Trade outgoing for a
// pending trade (#1401). Trade received copies are owned and free. One NOT keeps
// the shape callers spread next to their own filters.
export const ordinaryTradeStock = {
  seasonCopy: null,
  NOT: { location: { OR: [{ commanderLeagueLinks: { some: seasonLeagueLink } }, { kind: { in: [...heldTradeKinds] } }] } },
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
