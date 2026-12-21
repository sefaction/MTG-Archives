/** Requests posted as "inventoryItemId:quantity"; quantities are clamped to 1–999 and ids deduplicated. */
export function parseMatchRequests(values: readonly unknown[]) {
  const requests = new Map<string, number>();
  for (const value of values) {
    const [id, count] = String(value ?? "").split(":");
    const inventoryItemId = id?.trim();
    if (!inventoryItemId || requests.size >= 200) continue;
    const parsed = Math.trunc(Number(count));
    const quantity = Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 999) : 1;
    requests.set(inventoryItemId, Math.max(requests.get(inventoryItemId) ?? 0, quantity));
  }
  return [...requests].map(([inventoryItemId, quantity]) => ({ inventoryItemId, quantity }));
}
