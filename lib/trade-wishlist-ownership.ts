import { Prisma } from "@prisma/client";

function copies(quantity: number) {
  return quantity === 1 ? "1 copy" : `${quantity} copies`;
}

export function ownershipWarning(exact: number, total: number) {
  if (!total) return undefined;
  if (exact === total)
    return `You already own ${copies(exact)} of this printing.`;
  if (!exact)
    return `You already own ${copies(total)} of this card in ${total === 1 ? "another printing" : "other printings"}.`;
  return `You already own ${copies(total)} of this card (${exact} of this printing).`;
}

// Only the signed-in viewer's physical holdings contribute. Stock in decks and
// reserved copies still belong to the viewer until ownership actually changes.
export async function readWishlistOwnership(
  db: Pick<Prisma.TransactionClient, "$queryRaw">,
  viewerPlayerId: string | null | undefined,
  printingIds: readonly string[],
) {
  const warnings = new Map<string, string>();
  if (!viewerPlayerId || !printingIds.length) return warnings;
  const rows = await db.$queryRaw<
    { id: string; exact: bigint; total: bigint }[]
  >`
    WITH wanted AS (
      SELECT id, lower(btrim(name)) AS name FROM "Card"
      WHERE id IN (${Prisma.join([...new Set(printingIds)])})
    ), owned AS (
      SELECT c.id, lower(btrim(c.name)) AS name, sum(i.quantity) AS quantity
      FROM "InventoryItem" i JOIN "Card" c ON c.id = i."cardId"
      WHERE i."currentOwnerId" = ${viewerPlayerId} AND i.quantity > 0
        AND lower(btrim(c.name)) IN (SELECT name FROM wanted)
      GROUP BY c.id, c.name
    ), totals AS (
      SELECT name, sum(quantity)::bigint AS total FROM owned GROUP BY name
    )
    SELECT w.id, coalesce(o.quantity, 0) AS exact, totals.total
    FROM wanted w JOIN totals ON totals.name = w.name
    LEFT JOIN owned o ON o.id = w.id
  `;
  for (const row of rows) {
    const warning = ownershipWarning(Number(row.exact), Number(row.total));
    if (warning) warnings.set(row.id, warning);
  }
  return warnings;
}

// Both initial HTML and paginated public responses use the authenticated viewer.
export async function readPublicWishlistState(
  db: Pick<Prisma.TransactionClient, "$queryRaw" | "tradeWishlistItem">,
  viewer: { id: string; playerId: string | null } | null,
  sources: readonly { ownerPlayerId: string; cardId: string }[],
) {
  const targets = sources.filter(
    (source) => source.ownerPlayerId !== viewer?.playerId,
  );
  if (!viewer?.playerId || !targets.length) {
    return { ownership: new Map<string, string>(), openTradeWishlist: [] };
  }
  const cardIds = [...new Set(targets.map((source) => source.cardId))];
  const [ownership, openTradeWishlist] = await Promise.all([
    readWishlistOwnership(db, viewer.playerId, cardIds),
    db.tradeWishlistItem.findMany({
      where: {
        ownerUserId: viewer.id,
        status: "OPEN",
        targetOwnerPlayerId: {
          in: [...new Set(targets.map((source) => source.ownerPlayerId))],
        },
        cardId: { in: cardIds },
      },
      select: {
        id: true,
        targetOwnerPlayerId: true,
        cardId: true,
        quantity: true,
      },
    }),
  ]);
  return { ownership, openTradeWishlist };
}
