import { Prisma, type FoilStatus, type PrismaClient } from "@prisma/client";
import { currentOwnerStock } from "./inventory-owner-page";
import type { InventoryGroupPage } from "./inventory-sql-page";

type Db = Pick<PrismaClient, "$queryRaw">;
type Options = {
  owner: string;
  direction: "asc" | "desc";
  finishes?: FoilStatus[];
  min?: number;
  max?: number;
  skip: number;
  take: number;
};
type Row = {
  card_ids: string[] | null;
  finish: FoilStatus;
  copies: bigint;
  lots: bigint;
  name: string | null;
  groups: bigint;
  total: bigint;
  unsupported: boolean;
};

const blockSize = 125;

// Rank by price first. Small ties can straddle a block boundary, so read a
// block on either side and resolve natural-ID ties only in this window. Larger
// ties (notably missing prices) are already in final order when stored.
function rankedWindow({ skip }: Options, limit: number, ordering: Prisma.Sql) {
  const start = Math.max(0, skip - blockSize);
  const end = skip + limit + blockSize;
  return {
    first: Math.floor(start / blockSize), last: Math.floor((end - 1) / blockSize),
    select: Prisma.sql`WHERE pos >= ${start} AND pos < ${end}
      ORDER BY ${ordering} LIMIT ${limit} OFFSET ${skip - start}`,
  };
}

async function readBlocks(db: Db, options: Options, limit: number, revision: string, ordering: Prisma.Sql) {
  const { owner, direction, skip } = options;
  const window = rankedWindow(options, limit, ordering);
  const sameWindow = Prisma.sql`b.owner_id=h.owner_id AND b.descending=h.descending AND b.revision=h.revision
    AND b.block_no BETWEEN ${window.first} AND ${window.last}`;
  const rows = await db.$queryRaw<Row[]>`
    SELECT h.total_groups AS groups, h.total_copies AS total, false AS unsupported, p.*, c.name
    FROM inventory_owner_price_block h
    LEFT JOIN LATERAL (
      SELECT * FROM (
        SELECT entry.*
        FROM inventory_owner_price_block b
        CROSS JOIN LATERAL json_to_recordset(b.entries)
          AS entry(pos bigint, amount float8, card_ids text[], finish text, copies bigint, lots bigint)
        WHERE ${sameWindow}
      ) candidates ${window.select}
    ) p ON true
    LEFT JOIN "Card" c ON c.id=p.card_ids[1]
    WHERE h.owner_id=${owner} AND h.descending=${direction === "desc"} AND h.block_no=0
      AND h.revision=${revision}::bigint AND h.revision=pg_sequence_last_value('inventory_browse_revision'::regclass)
      AND (SELECT count(*) FROM inventory_owner_price_block b WHERE ${sameWindow})
        = greatest(0,least(${window.last} + 1,(h.total_groups + ${blockSize - 1}) / ${blockSize}) - ${window.first})
    ORDER BY ${ordering}`;
  if (!rows.length) return [];
  const expected = Math.min(limit, Math.max(0, Number(rows[0].groups) - skip));
  return expected === (rows[0].card_ids ? rows.length : 0) ? rows : [];
}

// Build the blocks inside PostgreSQL. Never ship all group keys to the app.
// Concurrent readers can still return their live page without waiting for a
// builder. The parent lock prevents a simultaneous player deletion mid-fill.
function saveBlocks({ owner, direction }: Options, revision: string, order: Prisma.Sql) {
  return Prisma.sql`,
    builder AS MATERIALIZED (
      SELECT id FROM "Player" WHERE id=${owner}
        AND pg_try_advisory_xact_lock(hashtextextended('inventory-price:' || id, 0))
        AND pg_sequence_last_value('inventory_browse_revision'::regclass)=${revision}::bigint
        AND NOT (SELECT unsupported FROM totals)
      FOR KEY SHARE SKIP LOCKED
    ), ranked AS MATERIALIZED (
      SELECT row_number() OVER (ORDER BY amount ${order} NULLS LAST,
        (CASE WHEN ties > ${blockSize} THEN card_ids[1] END) COLLATE inventory_natural_order,
        CASE WHEN ties > ${blockSize} THEN CASE finish WHEN 'ETCHED' THEN 0 WHEN 'FOIL' THEN 1 ELSE 2 END END,
        CASE WHEN ties > ${blockSize} THEN card_ids[1] END) - 1 AS pos,
        amount,card_ids,finish,copies,lots
      FROM (SELECT *, count(*) OVER (PARTITION BY amount) AS ties FROM named) n
    ), blocks AS (
      SELECT (pos/${blockSize})::int AS block_no,
        json_agg(ranked ORDER BY pos) AS entries
      FROM ranked GROUP BY 1
    ), trimmed AS (
      DELETE FROM inventory_owner_price_block b USING builder,totals
      WHERE b.owner_id=builder.id AND b.descending=${direction === "desc"}
        AND b.block_no::bigint * ${blockSize} >= totals.groups
    ), saved AS (
      INSERT INTO inventory_owner_price_block (owner_id,descending,block_no,revision,total_groups,total_copies,entries)
      SELECT builder.id,${direction === "desc"},block_no,${revision}::bigint,groups,total,entries
      FROM builder CROSS JOIN blocks CROSS JOIN totals
      ON CONFLICT (owner_id,descending,block_no) DO UPDATE SET revision=excluded.revision,
        total_groups=excluded.total_groups,total_copies=excluded.total_copies,entries=excluded.entries
    )`;
}

// Reuse current printing totals in the same snapshot as the prices. A dirty
// owner uses live positive lots, without forcing an unrelated index rebuild.
// The default provider has one USD bucket. Only selected rows need names.
export async function readOwnerPricePage(db: Db, options: Options, nameKey: Prisma.Sql,
  onNextPage?: (page: InventoryGroupPage) => void, revision?: string | null) {
  const { owner, direction, min, max, skip, take } = options;
  const limit = onNextPage && take <= 125 ? take * 2 : take;
  const order = direction === "desc" ? Prisma.sql`DESC` : Prisma.sql`ASC`;
  const ordering = Prisma.sql`amount ${order} NULLS LAST,card_ids[1] COLLATE inventory_natural_order,
    CASE finish WHEN 'ETCHED' THEN 0 WHEN 'FOIL' THEN 1 ELSE 2 END,card_ids[1]`;
  // Only the root browse reader supplies a revision from a standalone probe.
  // Blocks describe all finishes and prices. A filtered request must neither
  // read them nor overwrite the unfiltered order with a partial one.
  const { finishes } = options;
  const version = !finishes && min === undefined && max === undefined && revision ? revision : null;
  let rows = version ? await readBlocks(db, options, limit, version, ordering) : [];
  if (!rows.length) {
    const selected = version
      ? Prisma.sql`SELECT * FROM ranked ${rankedWindow(options, limit, ordering).select}`
      : Prisma.sql`SELECT * FROM named ORDER BY ${ordering} LIMIT ${limit} OFFSET ${skip}`;
    // Only plain, short decimals take the direct cast. Preserve the established
    // parser's missing/unsupported distinction for every other JSON value.
    rows = await db.$queryRaw<Row[]>`
      WITH grouped AS MATERIALIZED (
        WITH current_stock AS MATERIALIZED (
          SELECT FROM inventory_page_owner o WHERE ${currentOwnerStock(owner)}
        )
        SELECT card_id AS id, finish, copies, lots FROM inventory_page_printing
        WHERE owner_id=${owner} AND EXISTS (SELECT FROM current_stock)
          ${finishes ? Prisma.sql`AND finish::text IN (${Prisma.join(finishes)})` : Prisma.empty}
        UNION ALL
        SELECT i."cardId", i."foilStatus", sum(i.quantity), count(*)
        FROM "InventoryItem" i WHERE i."currentOwnerId"=${owner} AND i.quantity>0
          AND NOT EXISTS (SELECT FROM current_stock)
          ${finishes ? Prisma.sql`AND i."foilStatus"::text IN (${Prisma.join(finishes)})` : Prisma.empty}
        GROUP BY i."cardId",i."foilStatus"
      ), valued AS MATERIALIZED (
        SELECT g.*, ${nameKey} AS group_key, CASE
          WHEN raw IS NULL THEN NULL
          WHEN octet_length(raw) <= 32 AND raw ~ '^[0-9]+([.][0-9]+)?$' THEN raw::float8
          ELSE CASE inventory_number_quote(c.prices->key, 'USD')
            WHEN 'false'::jsonb THEN 'NaN'::float8
            ELSE (inventory_number_quote(c.prices->key, 'USD')->>'amount')::float8 END
          END AS amount
        FROM grouped g JOIN "Card" c ON c.id=g.id
        CROSS JOIN LATERAL (SELECT CASE g.finish WHEN 'FOIL' THEN 'usd_foil'
          WHEN 'ETCHED' THEN 'usd_etched' ELSE 'usd' END AS key) k
        CROSS JOIN LATERAL (SELECT c.prices->>key AS raw) price
      ), named AS MATERIALIZED (
        SELECT finish, sum(copies)::bigint AS copies, sum(lots)::bigint AS lots,
               array_agg(id ORDER BY amount ${order} NULLS LAST,id COLLATE inventory_natural_order,id) AS card_ids,
               ${direction === "desc" ? Prisma.sql`max(amount)` : Prisma.sql`min(amount)`} AS amount
        FROM valued WHERE true
          ${min !== undefined ? Prisma.sql`AND amount >= ${min}` : Prisma.empty}
          ${max !== undefined ? Prisma.sql`AND amount <= ${max}` : Prisma.empty}
        GROUP BY group_key,finish
      ), totals AS (
        SELECT count(*) AS groups,coalesce(sum(copies),0)::bigint AS total,
          EXISTS(SELECT FROM valued WHERE amount='NaN'::float8) AS unsupported FROM named
      ) ${version ? saveBlocks(options, version, order) : Prisma.empty},
      selected AS (${selected})
      SELECT totals.*,p.*,c.name FROM totals
      LEFT JOIN selected p ON true LEFT JOIN "Card" c ON c.id=p.card_ids[1]
      ORDER BY ${ordering}`;
  }
  if (rows[0].unsupported) return null;
  const page = (offset: number): InventoryGroupPage => ({
    groups: rows.slice(offset, offset + take).flatMap(r => r.card_ids ? [{
      cardId: r.card_ids[0], cardIds: r.card_ids, foilStatus: r.finish,
      currentOwnerId: undefined, condition: undefined, language: undefined,
      _sum: { quantity: Number(r.copies) }, _count: { _all: Number(r.lots) },
    }] : []),
    totalCopies: Number(rows[0].total), totalGroups: Number(rows[0].groups), firstName: rows[offset].name,
  });
  if (onNextPage && rows.length > take) onNextPage(page(take));
  return page(0);
}
