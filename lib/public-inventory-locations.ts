import { newestStackDate } from "./inventory-row-facts";

export type PublicLocationPart = {
  locationId: string | null;
  name: string;
  section?: string | null;
  quantity: number;
  addedAt?: string;
  inventoryItemIds?: string[];
};

// Public boxes are already visibility-scoped by the collection query. Keep
// their sections distinct when exact rows or printing groups are combined.
export function publicLocationPartKey(part: PublicLocationPart) {
  return JSON.stringify([
    part.locationId,
    part.locationId == null ? part.name : null,
    part.section || null,
  ]);
}

export function publicLocationSummary(parts: PublicLocationPart[]) {
  if (!parts.length) return "Public collection";
  if (parts.length <= 2)
    return parts
      .map(
        (part) =>
          `${part.name}${part.section ? ` / ${part.section}` : ""}: ${part.quantity}`,
      )
      .join(" · ");
  const total = parts.reduce((sum, part) => sum + part.quantity, 0);
  const ownerCount = new Set(parts.map((part) => part.name.split(" — ")[0]))
    .size;
  return `${total} public cards across ${ownerCount} collections`;
}

export function aggregatePublicLocationBreakdown(parts: PublicLocationPart[]) {
  const byLocation = new Map<string, PublicLocationPart>();
  for (const part of parts) {
    const key = publicLocationPartKey(part);
    const existing = byLocation.get(key);
    if (existing) {
      existing.quantity += part.quantity;
      if (part.addedAt) existing.addedAt = newestStackDate([{ locationBreakdown: [existing, part] }]);
      existing.inventoryItemIds = [
        ...(existing.inventoryItemIds ?? []),
        ...(part.inventoryItemIds ?? []),
      ];
    } else byLocation.set(key, { ...part });
  }
  return Array.from(byLocation.values());
}
