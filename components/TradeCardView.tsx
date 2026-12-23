"use client";

import type { ReactNode } from "react";
import { CardViewSwitch, useCardView } from "./WorkflowDefaults";

/** Trades remember the card view separately, like Inventory and Wishlist. */
export const tradeCardViewKey = "tradeViewMode";

export function useTradeCardView() {
  return useCardView(tradeCardViewKey);
}

/** The same Compact / Table / Binder switch Inventory uses. */
export function TradeCardViewSwitch() {
  const [view, choose] = useTradeCardView();
  return <CardViewSwitch value={view} onChange={choose} />;
}

/** Shows the compact list layout, or the picture layout for Table and Binder. */
export function ByTradeCardView({ compact, pictures }: { compact: ReactNode; pictures: ReactNode }) {
  const [view] = useTradeCardView();
  return <>{view === "compact" ? compact : pictures}</>;
}
