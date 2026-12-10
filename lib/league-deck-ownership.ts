import type { Prisma } from "@prisma/client";

// Warnings use total copies by name across all played sections and printings.
// The submitted deck remains an independent record even if inventory is entered later.
export async function leagueDeckOwnershipWarnings(
  tx: Prisma.TransactionClient,
  leagueId: string,
  playerId: string,
  entries: {
    cardName: string;
    cardId: string | null;
    quantity: number;
    section: string;
    card: { typeLine: string } | null;
  }[],
) {
  const required = new Map<
    string,
    { name: string; cardId: string | null; quantity: number }
  >();
  for (const row of entries) {
    if (
      ["MAYBEBOARD", "SIDEBOARD"].includes(row.section) ||
      /\bBasic\b.*\bLand\b/i.test(row.card?.typeLine ?? "")
    )
      continue;
    const key = row.cardName.toLowerCase();
    const entry = required.get(key) ?? {
      name: row.cardName,
      cardId: row.cardId,
      quantity: 0,
    };
    entry.quantity += row.quantity;
    required.set(key, entry);
  }
  if (!required.size) return [];
  const stock = await tx.inventoryItem.findMany({
    where: {
      location: { active: true, commanderLeagueLinks: { some: { leagueId } } },
      quantity: { gt: 0 },
      card: {
        name: {
          in: [...required.values()].map((e) => e.name),
          mode: "insensitive",
        },
      },
    },
    select: {
      currentOwnerId: true,
      quantity: true,
      card: { select: { name: true } },
    },
  });
  const totals = new Map<string, { owned: number; pool: number }>();
  for (const item of stock) {
    const key = item.card.name.toLowerCase();
    const row = totals.get(key) ?? { owned: 0, pool: 0 };
    row.pool += item.quantity;
    if (item.currentOwnerId === playerId) row.owned += item.quantity;
    totals.set(key, row);
  }
  return [...required.entries()].flatMap(([key, row]) => {
    const counts = totals.get(key) ?? { owned: 0, pool: 0 };
    return counts.owned < row.quantity ? [{ ...row, ...counts }] : [];
  });
}
