export function TradeWishlistOwnership({ warning }: { warning?: string }) {
  if (!warning) return null;
  return <p className="text-xs font-medium text-amber-300">{warning}</p>;
}
