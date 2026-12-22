/** One draft line's value, as the trade builder holds it. */
export type DraftValueLine = { id: string; quantity: number; priceAmount?: number | null };
export type TradeDraftSnapshot = { offered: DraftValueLine[]; requested: DraftValueLine[] };

const value = (lines: DraftValueLine[]) =>
  lines.reduce((sum, line) => sum + (typeof line.priceAmount === "number" ? line.priceAmount * line.quantity : 0), 0);

/** Known value you receive minus what you give: above zero means you should give more. */
export function tradeGap(draft: TradeDraftSnapshot) {
  return value(draft.requested) - value(draft.offered);
}

export type BalanceCandidate = { key: string; id: string; priceAmount?: number | null; maxQuantity: number };

/**
 * Wishlist cards whose known value closes a gap without overshooting it by
 * more than the tolerance (the larger of $0.50 or 10%). Most valuable first;
 * copies already in the draft are skipped. Unpriced cards are never suggested.
 */
export function suggestBalance(gap: number, candidates: BalanceCandidate[], inDraft: ReadonlySet<string>) {
  const tolerance = Math.max(0.5, gap * 0.1);
  if (gap <= tolerance) return { picks: [], total: 0 };
  const picks: { key: string; quantity: number }[] = [];
  let remaining = gap;
  const priced = candidates.filter(candidate => typeof candidate.priceAmount === "number" && candidate.priceAmount > 0
    && !inDraft.has(candidate.id)).sort((a, b) => b.priceAmount! - a.priceAmount! || a.key.localeCompare(b.key));
  for (const candidate of priced) {
    const price = candidate.priceAmount!;
    const quantity = Math.min(candidate.maxQuantity, Math.floor((remaining + tolerance) / price));
    if (quantity < 1) continue;
    picks.push({ key: candidate.key, quantity });
    remaining -= price * quantity;
    if (remaining <= tolerance) break;
  }
  return { picks, total: gap - remaining };
}

// The builder publishes its draft here so the trade desk lanes can suggest cards.
let current: TradeDraftSnapshot = { offered: [], requested: [] };
const listeners = new Set<() => void>();
export function publishTradeDraft(draft: TradeDraftSnapshot) {
  current = draft;
  for (const listener of listeners) listener();
}
export function subscribeTradeDraft(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const readTradeDraft = () => current;
const empty: TradeDraftSnapshot = { offered: [], requested: [] };
export const readEmptyTradeDraft = () => empty;
