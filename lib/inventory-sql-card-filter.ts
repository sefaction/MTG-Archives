import { Prisma } from "@prisma/client";
import { matchesColors, type InventoryFilters } from "./inventory-filters";

const colors = ["W", "U", "B", "R", "G"];
const colorSets = Array.from({ length: 32 }, (_, mask) =>
  colors.filter((_, index) => (mask & (1 << index)) !== 0),
);

/** Filters on card details, with a sentinel for values only the application can interpret. */
export function inventorySqlCardFilter(filters: InventoryFilters) {
  const predicates: Prisma.Sql[] = [];
  const unknown: Prisma.Sql[] = [];
  for (const [column, selected, mode] of [
    [Prisma.sql`c."inventoryColorMask"`, filters.colors, filters.colorMode],
    [Prisma.sql`c."inventoryIdentityMask"`, filters.colorIdentity, filters.colorIdentityMode],
  ] as const) {
    if (!selected.length) continue;
    const masks = colorSets.flatMap((actual, mask) => matchesColors(actual, selected, mode) ? [mask] : []);
    // Include the sentinel in the scoped query so its presence and totals are
    // observed in the same snapshot. The caller can then use the JS evaluator.
    predicates.push(Prisma.sql`${column} IN (${Prisma.join([-1, ...masks])})`);
    unknown.push(Prisma.sql`${column} = -1`);
  }
  if (filters.keyword) {
    const unusual = Prisma.sql`(jsonb_typeof(c.keywords) NOT IN ('array', 'null') OR c.keywords @> '[null]')`;
    // A missing list reads as two quotation marks in the application.
    const text = Prisma.sql`(CASE WHEN jsonb_typeof(c.keywords) = 'array'
      THEN array_to_string(ARRAY(SELECT jsonb_array_elements_text(c.keywords)), ' ') ELSE '""' END)`;
    predicates.push(Prisma.sql`(${unusual} IS TRUE OR
      strpos(lower(${text} COLLATE "inventory_natural_order") COLLATE "C", ${filters.keyword.toLowerCase()} COLLATE "C") > 0)`);
    unknown.push(Prisma.sql`${unusual}`);
  }
  if (!predicates.length) return null;
  return { predicate: Prisma.join(predicates, " AND "), unknown: Prisma.join(unknown, " OR ") };
}
