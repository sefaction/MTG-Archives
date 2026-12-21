import { Prisma, type CollectorWishlistItem } from "@prisma/client";

type Store = Pick<Prisma.TransactionClient, "$queryRaw">;
type Filter = { setCode?: string; cardName?: string };

// Evaluate saved preferences against positive English stock in this owner's
// collection. Two-sided application printings use the same complete source
// pair rule as Collector. Independent faces do not stand for a catalog pair.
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
  ), stock AS MATERIALIZED (
    SELECT DISTINCT i."cardId", lower(i."foilStatus"::text) AS finish FROM "InventoryItem" i
    JOIN "User" u ON u."playerId" = i."currentOwnerId"
    WHERE u.id = ${ownerUserId} AND i.quantity > 0 AND lower(i.language) = 'en' AND EXISTS (SELECT FROM wishes)
  ), canonical AS (
    SELECT s."cardId", s.finish FROM stock s JOIN "Card" c ON c.id = s."cardId" WHERE c."scryfallId" IS NOT NULL
    UNION ALL
    SELECT pair.id, s.finish FROM stock s JOIN "Card" c ON c.id = s."cardId" AND c."scryfallId" IS NULL
    CROSS JOIN LATERAL (SELECT min(f."sourceCardId") AS id FROM "ApplicationCardFace" f
      WHERE f."cardId" = c.id HAVING count(DISTINCT f."sourceCardId") = 1 AND count(DISTINCT f."sourceFace") = 2) pair
  ), owned AS MATERIALIZED (
    SELECT DISTINCT k.identity, c."scryfallId", c."setCode", c."collectorNumber", s.finish
    FROM canonical s JOIN "Card" c ON c.id = s."cardId"
    CROSS JOIN LATERAL (VALUES ('name:' || lower(c.name)), ('oracle:' || c."oracleId")) k(identity)
    WHERE k.identity IS NOT NULL AND c."scryfallId" IS NOT NULL AND c.digital IS NOT TRUE
      AND (c.lang IS NULL OR lower(c.lang) = 'en')
  ), missing AS MATERIALIZED (
    SELECT t.* FROM targets t WHERE NOT EXISTS (
      SELECT FROM owned o WHERE o.identity = t.identity AND ${collectorPrintingMatch}
    )
  ), active AS (
    SELECT m.* FROM missing m WHERE m.mode <> 'grouped' OR NOT EXISTS (
      SELECT FROM missing v WHERE v.mode = 'variants' AND v."setCode" = m."setCode"
        AND (v.identity = m.identity OR ((v.identity LIKE 'name:%' OR m.identity LIKE 'name:%')
          AND lower(v."cardName") = lower(m."cardName")))
        AND (m."allowOtherFinishes" OR lower(v."preferredFinish") = lower(m."preferredFinish"))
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

export function collectorMatchPrintings(ownerUserId: string) {
  return Prisma.sql`${activeWishes(ownerUserId, {})},
    candidates AS (
      SELECT t.id AS target, c.id FROM active t JOIN "Card" c ON c."oracleId" = substring(t.identity from 8)
      WHERE t.identity LIKE 'oracle:%'
      UNION ALL
      SELECT t.id AS target, c.id FROM active t JOIN "Card" c ON lower(c.name) = substring(t.identity from 6)
      WHERE t.identity LIKE 'name:%'
    ), eligible AS (
      SELECT t.id, o.id AS "cardId", o.finish FROM active t
      JOIN (SELECT m.target, c.id, c."scryfallId", c."setCode", c."collectorNumber", c.digital, c.lang, f.finish
        FROM candidates m JOIN "Card" c ON c.id = m.id CROSS JOIN (VALUES ('nonfoil'), ('foil'), ('etched')) f(finish)) o
        ON o.target = t.id AND ${collectorPrintingMatch}
      WHERE o."scryfallId" IS NOT NULL AND o.digital IS NOT TRUE AND (o.lang IS NULL OR lower(o.lang) = 'en')
    )
    SELECT * FROM eligible
    UNION ALL
    SELECT e.id, pair."cardId", e.finish FROM eligible e JOIN (
      SELECT f."cardId", min(f."sourceCardId") AS source FROM "ApplicationCardFace" f JOIN "Card" c ON c.id = f."cardId"
      WHERE c."scryfallId" IS NULL GROUP BY f."cardId"
      HAVING count(DISTINCT f."sourceCardId") = 1
        AND count(DISTINCT f."sourceFace") = 2
    ) pair ON pair.source = e."cardId"`;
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
