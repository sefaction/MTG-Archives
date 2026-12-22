/**
 * Location kinds that hold copies committed elsewhere. Pure (no Prisma runtime)
 * so client components can use it. Trade holding locations: see #1401 and
 * lib/trade-holding-locations.ts.
 */
export type TradeHoldingKind = "TRADE_OUTGOING" | "TRADE_RECEIVED";
export type LocationKind = "NORMAL" | "DECK" | TradeHoldingKind;

export const tradeHoldingKinds: readonly TradeHoldingKind[] = ["TRADE_OUTGOING", "TRADE_RECEIVED"];

const names: Record<TradeHoldingKind, string> = {
  TRADE_OUTGOING: "Trade outgoing",
  TRADE_RECEIVED: "Trade received",
};

export function isTradeHoldingKind(kind: string | null | undefined): kind is TradeHoldingKind {
  return kind === "TRADE_OUTGOING" || kind === "TRADE_RECEIVED";
}

/**
 * Copies here are committed to a deck or held for a pending trade: not free
 * stock, and only their own workflow moves them. Trade received is not one of
 * these: it is an inbox of owned copies waiting to be put away (#1401).
 */
export function isHeldLocationKind(kind: string | null | undefined) {
  return kind === "DECK" || kind === "TRADE_OUTGOING";
}

/** Only ordinary locations are offered as a place to put copies. */
export function isDestinationLocationKind(kind: string | null | undefined) {
  return !kind || kind === "NORMAL";
}

/**
 * Ordinary move and delete tools must not take copies from here. Trade
 * received is system-managed but its copies are put away with those tools.
 */
export function isLockedSourceLocation(location: { kind?: string | null; systemManaged?: boolean | null } | null | undefined) {
  if (!location) return false;
  return isHeldLocationKind(location.kind) || (Boolean(location.systemManaged) && location.kind !== "TRADE_RECEIVED");
}

export function tradeHoldingName(kind: TradeHoldingKind) {
  return names[kind];
}
