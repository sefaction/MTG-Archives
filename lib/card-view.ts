export const cardViews = ["compact", "table", "binder"] as const;
export type CardView = (typeof cardViews)[number];
export function parseCardView(value: unknown): CardView | null {
  return cardViews.find(view => view === value) ?? null;
}
export const cardViewLabels: Record<CardView, string> = {
  compact: "Compact list", table: "Table View", binder: "Binder View",
};
