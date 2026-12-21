import { Prisma, type CollectorWishlistItem } from "@prisma/client";

type Store = Pick<Prisma.TransactionClient, "$queryRaw">;
type Filter = { setCode?: string; cardName?: string };

// Keep the physical printing ID for Inventory and match preferences against
// its catalog source. Independent faces do not stand for a complete pair.
function collectorStock(scope: Prisma.Sql) {
  return Prisma.sql`WITH stock AS MATERIALIZED (
    SELECT DISTINCT i."cardId", lower(i."foilStatus"::text) AS finish FROM "InventoryItem" i
    WHERE i.quantity > 0 AND lower(i.language) = 'en' AND ${scope}
  ), canonical AS (
    SELECT s.*, c.id AS source FROM stock s JOIN "Card" c ON c.id = s."cardId" WHERE c."scryfallId" IS NOT NULL
    UNION ALL
    SELECT s.*, pair.id AS source FROM stock s JOIN "Card" c ON c.id = s."cardId" AND c."scryfallId" IS NULL
    CROSS JOIN LATERAL (SELECT min(f."sourceCardId") AS id FROM "ApplicationCardFace" f
      WHERE f."cardId" = c.id HAVING count(DISTINCT f."sourceCardId") = 1 AND count(DISTINCT f."sourceFace") = 2) pair
  )
    SELECT s."cardId", k.identity, c."scryfallId", c."setCode", c."collectorNumber", s.finish
    FROM canonical s JOIN "Card" c ON c.id = s.source
    CROSS JOIN LATERAL (VALUES ('name:' || lower(c.name)), ('oracle:' || c."oracleId")) k(identity)
    WHERE k.identity IS NOT NULL AND c."scryfallId" IS NOT NULL AND c.digital IS NOT TRUE
      AND (c.lang IS NULL OR lower(c.lang) = 'en')`;
}

function activeWishes(ownerUserId: string, filter: Filter) {
  return Prisma.sql`WITH wishes AS MATERIALIZED (
    SELECT w.*, CASE WHEN w.mode = 'variants' AND w."targetKey" ~* ':(nonfoil|foil|etched)$'
      THEN regexp_replace(w."targetKey", ':(nonfoil|foil|etched)$', '', 'i') END AS printing
    FROM "CollectorWishlistItem" w WHERE w."ownerUserId" = ${ownerUserId}
      ${filter.setCode === undefined ? Prisma.empty : Prisma.sql`AND w."setCode" = ${filter.setCode}`}
      ${filter.cardName === undefined ? Prisma.empty : Prisma.sql`AND lower(w."cardName") = lower(${filter.cardName})`}
  ), targets AS MATERIALIZED (
    SELECT w.*, CASE WHEN w.mode = 'grouped' AND w."targetKey" NOT LIKE 'name:%' THEN 'oracle:' || w."targetKey"
      WHEN c."oracleId" IS NOT NULL THEN 'oracle:' || c."oracleId" ELSE 'name:' || lower(w."cardName") END AS identity
    FROM wishes w LEFT JOIN "Card" c ON c."scryfallId" = w.printing
  ), owned AS MATERIALIZED (
    ${collectorStock(Prisma.sql`i."currentOwnerId" = (SELECT "playerId" FROM "User" WHERE id = ${ownerUserId})
      AND EXISTS (SELECT FROM wishes)`)}
  ), missing AS MATERIALIZED (
    SELECT t.* FROM targets t WHERE NOT EXISTS (
      SELECT FROM owned o WHERE o.identity = t.identity AND ${collectorPrintingMatch}
    )
  ), variants AS MATERIALIZED (
    SELECT "setCode", identity, lower("cardName") AS name, lower("preferredFinish") AS finish
    FROM missing WHERE mode = 'variants'
  ), active AS (
    -- Keep the grouped guard inside each anti-join. An outer OR forces a
    -- correlated scan of every missing wish for each grouped target.
    SELECT m.* FROM missing m WHERE NOT EXISTS (
      SELECT FROM variants v WHERE m.mode = 'grouped' AND v."setCode" = m."setCode"
        AND v.identity = m.identity
        AND (m."allowOtherFinishes" OR v.finish = lower(m."preferredFinish"))
    ) AND NOT EXISTS (
      SELECT FROM variants v WHERE m.mode = 'grouped' AND v."setCode" = m."setCode"
        AND v.name = lower(m."cardName") AND (v.identity LIKE 'name:%' OR m.identity LIKE 'name:%')
        AND (m."allowOtherFinishes" OR v.finish = lower(m."preferredFinish"))
    )
  )`;
}

// Both fulfillment and member availability compare the canonical printing o
// against the active target t. A variant never accepts a sibling in its set.
const collectorPrintingMatch = Prisma.sql`
  (t."allowOtherFinishes" OR o.finish = lower(t."preferredFinish"))
  AND (o."setCode" = t."setCode" AND (t.mode = 'grouped' OR o."scryfallId" = t.printing
    OR (t.printing IS NULL AND o."collectorNumber" = t."collectorNumber"))
    OR t."allowOtherSets" AND o."setCode" <> t."setCode")`;

// Only expand printing/finish pairs actually stocked by potential suppliers.
// freeCopies still enforces visibility, deck and reservation rules per supplier.
export function collectorMatchPrintings(ownerUserId: string, supplierIds: string[]) {
  return Prisma.sql`${activeWishes(ownerUserId, {})},
    candidates AS MATERIALIZED (
      ${collectorStock(Prisma.sql`i."currentOwnerId" IN (${Prisma.join(supplierIds)}) AND EXISTS (SELECT FROM active)`)}
    )
    SELECT o."cardId", o.finish FROM active t JOIN candidates o
      ON o.identity = t.identity AND ${collectorPrintingMatch}`;
}

export async function countActiveCollectorWishes(db: Store, ownerUserId: string, filter: Filter = {}) {
  const [row] = await db.$queryRaw<{ count: bigint }[]>`${activeWishes(ownerUserId, filter)} SELECT count(*) FROM active`;
  return Number(row.count);
}

export async function listActiveCollectorWishes(db: Store, ownerUserId: string,
  options: Filter & { byId?: boolean; afterId?: string; take?: number; skip?: number } = {}) {
  return db.$queryRaw<CollectorWishlistItem[]>`${activeWishes(ownerUserId, options)}
    SELECT id, "ownerUserId", "cardName", "setCode", mode, "targetKey", "collectorNumber", "preferredFinish",
      "allowOtherSets", "allowOtherFinishes", "createdAt", "updatedAt" FROM active
    ${options.afterId ? Prisma.sql`WHERE id > ${options.afterId}` : Prisma.empty}
    ORDER BY ${options.byId ? Prisma.sql`id` : Prisma.sql`"createdAt" DESC, id DESC`}
    ${options.take === undefined ? Prisma.empty : Prisma.sql`LIMIT ${options.take}`}
    ${options.skip ? Prisma.sql`OFFSET ${options.skip}` : Prisma.empty}`;
}
