import { readOwnerPricePage } from "./inventory-owner-price-page";
import { inventorySqlCardFilter } from "./inventory-sql-card-filter";
import { inventorySqlSort } from "./inventory-sql-sort";
import { Prisma, type PrismaClient, type FoilStatus } from "@prisma/client";
import type { InventoryFilters } from "./inventory-filters";
import { inventorySqlWhere } from "./inventory-sql-where";
import { readInventoryOwnerPage, unfilteredPrintingOwner } from "./inventory-owner-page";

type PageGroup = {
  cardId: string; foilStatus: FoilStatus; currentOwnerId?: string; condition?: string; language?: string;
  cardIds?: string[]; _sum: { quantity: number }; _count: { _all: number };
};

export type InventoryGroupPage = { groups: PageGroup[]; totalCopies: number; totalGroups: number; firstName: string | null };
type Db = Pick<PrismaClient, "$queryRaw">;

// Only the exact personal predicate can use the printing rollup. Derive the
// selection from the database predicate, never from UI state alone.
function priceScope(where: Prisma.InventoryItemWhereInput) {
  const { foilStatus, ...stock } = where;
  const owner = unfilteredPrintingOwner(stock);
  if (owner === null) return null;
  if (foilStatus === undefined) return { owner, finishes: undefined };
  if (!foilStatus || typeof foilStatus !== "object" || Object.keys(foilStatus).length !== 1 ||
      !Array.isArray(foilStatus.in) || !foilStatus.in.length) return null;
  return { owner, finishes: foilStatus.in };
}

// Keep the ICU order used by the ordinary application comparator. If this
// PostgreSQL build has no ICU, its existing application-side sort still works.
const natural = Prisma.sql`COLLATE "inventory_natural_order"`;
export async function readInventorySqlPage(db: Db, options: {
  where: Prisma.InventoryItemWhereInput; filters: InventoryFilters; displayMode: "exact" | "grouped";
  grouping: "printing" | "owner" | "public"; preferredProvider?: string | null; sort: string; direction: "asc" | "desc"; skip: number; take: number;
}, onNextPage?: (page: InventoryGroupPage) => void, revision?: string | null): Promise<InventoryGroupPage | null> {
  const { where, filters, grouping, sort, direction, skip, take } = options;
  const byName = options.displayMode === "grouped";
  const priceSort = sort === "priceUsd" || sort === "preferredPriceLabel";
  const priceFilter = filters.priceMin !== undefined || filters.priceMax !== undefined;
  const needsPrice = priceSort || priceFilter;
  const rule = priceSort ? null : inventorySqlSort(sort, grouping === "public");
  if ((!priceSort && !rule) || !Number.isSafeInteger(skip) || skip < 0 || !Number.isSafeInteger(take) || take < 1 || take > 250) return null;
  // A grouped rollup already visits the entire selection. Read one more page
  // from that snapshot when requested, staying within the usual 250-row cap.
  const limit = onNextPage && take <= 125 ? 2 * take : take;
  const predicate = inventorySqlWhere(where);
  if (!predicate) return null;
  const cardFilter = inventorySqlCardFilter(filters);
  const scope = byName && grouping !== "public" && priceSort && !cardFilter && !filters.visibility &&
    (!options.preferredProvider || options.preferredProvider === "scryfall") ? priceScope(where) : null;
  const blocks = scope && !scope.finishes && revision && !priceFilter ? Prisma.sql`,
    current_setting('transaction_read_only') = 'off'
      AND has_table_privilege(to_regclass('inventory_owner_price_block'), 'SELECT')
      AND has_table_privilege(to_regclass('inventory_owner_price_block'), 'INSERT')
      AND has_table_privilege(to_regclass('inventory_owner_price_block'), 'UPDATE')
      AND has_table_privilege(to_regclass('inventory_owner_price_block'), 'DELETE')
      AND has_table_privilege('"Player"', 'UPDATE') AS "priceBlocks"` : Prisma.empty;
  const [capability] = await db.$queryRaw<{ available: boolean; priceBlocks?: boolean }[]>`
    SELECT to_regcollation('inventory_natural_order') IS NOT NULL
      ${rule?.needsSuffixOrder ? Prisma.sql`AND to_regcollation('inventory_suffix_order') IS NOT NULL` : Prisma.empty} AS available ${blocks}`;
  if (!capability.available) return null;
  if (!cardFilter && options.displayMode === "exact" && grouping === "printing" && (sort === "cardName" || sort === "quantity")
      && filters.priceMin === undefined && filters.priceMax === undefined) {
    const owner = unfilteredPrintingOwner(where);
    if (owner !== null) {
      const page = await readInventoryOwnerPage(db, owner, sort, direction, skip, take);
      if (page) return page;
    }
  }
  // Match normalizedCardGroupKey, including JavaScript whitespace, empty oracle
  // IDs and case-sensitive identity. Natural collation is for sorting only.
  const whitespace = "[\u0009-\u000d\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+";
  const nameKey = Prisma.sql`COALESCE(NULLIF(c."oracleId", ''), 'name:' ||
    lower(btrim(regexp_replace(c.name COLLATE "C", ${whitespace}, ' ', 'g')) ${natural})) COLLATE "C"`;
  if (scope !== null) {
    return readOwnerPricePage(db, {
      ...scope, direction, skip, take, min: filters.priceMin, max: filters.priceMax,
    }, nameKey, onNextPage, capability.priceBlocks ? revision : null);
  }
  const keys = [Prisma.sql`i."cardId"`, Prisma.sql`i."foilStatus"`];
  if (!byName && grouping === "owner") keys.push(Prisma.sql`i."currentOwnerId"`);
  if (!byName && grouping !== "printing") keys.push(Prisma.sql`i.condition`, Prisma.sql`i.language`);
  const owner = !byName && grouping === "owner" ? Prisma.sql`g."currentOwnerId"` : Prisma.sql`NULL::text`;
  const condition = !byName && grouping !== "printing" ? Prisma.sql`g.condition` : Prisma.sql`NULL::text`;
  const language = !byName && grouping !== "printing" ? Prisma.sql`g.language` : Prisma.sql`NULL::text`;
  const provider = priceSort && options.preferredProvider ? options.preferredProvider : "scryfall";
  const usdQuote = provider === "scryfall" ? Prisma.sql`v.quote` : Prisma.sql`v.usd`;
  const usdAmount = Prisma.sql`(${usdQuote}->>'amount')::float8`;
  const priceRows = needsPrice ? Prisma.sql`,
    units AS (
      SELECT DISTINCT "cardId", "foilStatus" FROM grouped
    ), quotes AS MATERIALIZED (
      SELECT u.*, inventory_finish_quote(c.prices, f.finish, ${provider}::text) AS quote
        ${priceFilter && provider !== "scryfall" ? Prisma.sql`, inventory_finish_quote(c.prices, f.finish, 'scryfall') AS usd` : Prisma.empty}
      FROM units u JOIN "Card" c ON c.id = u."cardId"
      CROSS JOIN LATERAL (SELECT CASE u."foilStatus" WHEN 'FOIL' THEN 'foil' WHEN 'ETCHED' THEN 'etched' ELSE 'normal' END AS finish) f
    ), priced AS MATERIALIZED (
      SELECT g.*, v.quote FROM grouped g JOIN quotes v USING ("cardId", "foilStatus")
      WHERE true
        ${filters.priceMin !== undefined ? Prisma.sql`AND ${usdAmount} >= ${filters.priceMin}` : Prisma.empty}
        ${filters.priceMax !== undefined ? Prisma.sql`AND ${usdAmount} <= ${filters.priceMax}` : Prisma.empty}
    )` : Prisma.empty;
  const printingRows = needsPrice ? Prisma.sql`priced` : Prisma.sql`grouped`;
  const unsupported = needsPrice ? Prisma.sql`EXISTS(SELECT FROM quotes v WHERE v.quote = 'false'::jsonb
    ${priceFilter && provider !== "scryfall" ? Prisma.sql`OR v.usd = 'false'::jsonb` : Prisma.empty})` : Prisma.sql`false`;
  const currency = priceSort ? Prisma.sql`g.quote->>'currency'` : Prisma.sql`NULL::text`;
  const currencyRank = priceSort ? Prisma.sql`CASE WHEN g.quote IS NULL THEN 2 WHEN ${currency} = 'USD' THEN 0 ELSE 1 END` : Prisma.sql`NULL::int`;
  const currencyOrder = priceSort ? Prisma.sql`${currencyRank}, (${currency}) ${natural},` : Prisma.empty;
  const dir = direction === "desc" ? Prisma.sql`DESC` : Prisma.sql`ASC`;
  const [order, secondOrder] = rule?.keys ?? [Prisma.sql`(g.quote->>'amount')::float8`];
  const orderBy = secondOrder ? Prisma.sql`${order} ${dir} NULLS LAST, ${secondOrder} ${dir}` : Prisma.sql`${order} ${dir} NULLS LAST`;
  const identity = Prisma.sql`array_to_json(ARRAY[g."foilStatus"::text, ${owner}, ${condition}, ${language}])::text ${natural}`;
  const memberOrder = Prisma.sql`${currencyOrder} ${orderBy}, g."cardId" ${natural}, g."cardId"`;
  const facts = rule?.facts;
  const mergedFacts = !facts ? Prisma.empty : facts.merged === "first"
    ? Prisma.sql`(array_agg(g.lo ORDER BY ${memberOrder}))[1] AS lo,` : Prisma.sql`min(g.lo) AS lo, max(g.hi) AS hi,`;
  const rollup = byName ? Prisma.sql`,
    named AS MATERIALIZED (
      SELECT g."foilStatus", SUM(g.copies)::bigint AS copies, SUM(g.lots)::bigint AS lots,
        array_agg(g."cardId" ORDER BY ${memberOrder}) AS "cardIds",
        ${mergedFacts}
        ${priceSort ? Prisma.sql`(array_agg(g.quote ORDER BY ${memberOrder}))[1] AS quote,` : Prisma.empty}
        ${sort === "quantity" && direction === "desc" ? Prisma.sql`max(g.copies)` : Prisma.sql`min(g.copies)`} AS "representativeCopies"
      FROM ${printingRows} g JOIN "Card" c ON c.id = g."cardId"
      GROUP BY ${nameKey}, g."foilStatus"
    )` : Prisma.empty;
  // Account defaults, read as the application does: the newest active account of a player decides.
  const ownerDefaults = facts?.ownerDefaults ? Prisma.sql`owner_defaults AS (
      SELECT DISTINCT ON ("playerId") "playerId", "inventoryDefaultVisibility"::text AS visibility
      FROM "User" WHERE "isActive" AND "playerId" IS NOT NULL ORDER BY "playerId", "createdAt" DESC
    ),` : Prisma.empty;
  const unknown = [cardFilter?.unknown, rule?.unknown].filter((part): part is Prisma.Sql => Boolean(part));
  const source = byName ? Prisma.sql`named` : printingRows;
  const cardId = byName ? Prisma.sql`g."cardIds"[1]` : Prisma.sql`g."cardId"`;
  const cardIds = byName ? Prisma.sql`g."cardIds"` : Prisma.sql`NULL::text[]`;
  // The application uses the original printing order to break equal totals
  // when the representatives also have equivalent natural IDs and finishes.
  const representativeCopies = byName && sort === "quantity" ? Prisma.sql`g."representativeCopies"` : Prisma.sql`NULL::bigint`;
  const rows = await db.$queryRaw<{
    unsupported: boolean; totalGroups: bigint; totalCopies: bigint; cardIds: string[] | null; cardId: string | null; name: string | null; foilStatus: FoilStatus;
    ownerId: string | null; condition: string | null; language: string | null; copies: bigint; lots: bigint;
  }[]>`
    WITH ${ownerDefaults} grouped AS MATERIALIZED (
      SELECT ${Prisma.join(keys)}, SUM(i.quantity)::bigint AS copies, COUNT(*) AS lots
        ${facts ? Prisma.sql`, ${facts.columns}` : Prisma.empty}
        ${unknown.length ? Prisma.sql`, bool_or(${Prisma.join(unknown, " OR ")}) AS "unknownCard"` : Prisma.empty}
      FROM "InventoryItem" i
      LEFT JOIN "Card" c ON c.id = i."cardId"
      LEFT JOIN "InventoryLocation" l ON l.id = i."locationId"
      LEFT JOIN "Deck" d ON d.id = l."deckId"
      LEFT JOIN "User" du ON du.id = d."ownerUserId"
      ${facts?.ownerDefaults ? Prisma.sql`LEFT JOIN owner_defaults od ON od."playerId" = i."currentOwnerId"` : Prisma.empty}
      WHERE ${predicate} ${cardFilter ? Prisma.sql`AND ${cardFilter.predicate}` : Prisma.empty}
      GROUP BY ${Prisma.join(keys)}
    ) ${priceRows} ${rollup}
    SELECT (${unsupported} ${unknown.length ? Prisma.sql`OR EXISTS (SELECT FROM grouped WHERE "unknownCard")` : Prisma.empty}) AS unsupported, totals.*, p.* FROM (
      SELECT COUNT(*) AS "totalGroups", COALESCE(SUM(copies), 0)::bigint AS "totalCopies" FROM ${source}
    ) totals LEFT JOIN LATERAL (
      SELECT ${cardId} AS "cardId", ${cardIds} AS "cardIds", ${representativeCopies} AS "representativeCopies", g."foilStatus", ${owner} AS "ownerId", ${condition} AS condition, ${language} AS language,
             g.copies, g.lots, c.name, ${currencyRank} AS "currencyRank", ${currency} AS currency, ${order} AS "primaryOrder", ${secondOrder ?? Prisma.sql`NULL::int`} AS "secondOrder", ${identity} AS "identityOrder"
      FROM ${source} g JOIN "Card" c ON c.id = ${cardId}
      ORDER BY ${currencyOrder} ${orderBy}, ${cardId} ${natural},
               ${identity}, ${representativeCopies} ${dir},
               ${cardId}, ${owner}, g."foilStatus", ${condition}, ${language}
      LIMIT ${limit} OFFSET ${skip}
    ) p ON true
    ORDER BY ${priceSort ? Prisma.sql`p."currencyRank", p.currency ${natural},` : Prisma.empty} p."primaryOrder" ${dir} NULLS LAST, p."secondOrder" ${dir}, p."cardId" ${natural}, p."identityOrder", p."representativeCopies" ${dir},
             p."cardId", p."ownerId", p."foilStatus", p.condition, p.language`;
  if (rows[0].unsupported) return null;
  const page = (offset: number): InventoryGroupPage => ({
    groups: rows.slice(offset, offset + take).flatMap(row => row.cardId === null ? [] : [{
      cardId: row.cardId, ...(row.cardIds ? { cardIds: row.cardIds } : {}), foilStatus: row.foilStatus, currentOwnerId: row.ownerId ?? undefined,
      condition: row.condition ?? undefined, language: row.language ?? undefined,
      _sum: { quantity: Number(row.copies) }, _count: { _all: Number(row.lots) },
    }]),
    totalGroups: Number(rows[0].totalGroups), totalCopies: Number(rows[0].totalCopies), firstName: rows[offset].name,
  });
  if (onNextPage && rows.length > take) onNextPage(page(take));
  return page(0);
}
