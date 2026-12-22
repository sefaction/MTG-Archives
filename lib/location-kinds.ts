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

/** Copies here are committed to a deck or a trade: not free stock and not a destination. */
export function isHeldLocationKind(kind: string | null | undefined) {
  return kind === "DECK" || isTradeHoldingKind(kind);
}

export function tradeHoldingName(kind: TradeHoldingKind) {
  return names[kind];
}
