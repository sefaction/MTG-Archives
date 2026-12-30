import { Prisma } from "@prisma/client";
import { inventorySourceLabel } from "./inventory-row-facts";

// The ordering rules of inventory-sort.ts and inventory-row-facts.ts, for a
// stock group `g` and its card `c`. Every rule here must order exactly as the
// application does; scripts/ci/inventory-group-pages.ts compares the two.
export type InventorySqlSort = {
  /** Later keys only separate rows that are equal on the earlier ones. */
  keys: Prisma.Sql[];
  /** Facts about the stock itself, gathered for each group from lots `i` at locations `l`. */
  facts?: { columns: Prisma.Sql; merged: "all" | "first"; ownerDefaults?: boolean };
  /** Card data only the application can interpret. */
  unknown?: Prisma.Sql;
  needsSuffixOrder?: boolean;
};

const natural = Prisma.sql`COLLATE "inventory_natural_order"`;
const spaces = "\u0009\u000a\u000b\u000c\u000d\u0020\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff";
const sourceTypes = ["ACQUISITION", "CSV_PULL_IMPORT", "PULL", "TRADE", "MANUAL", "CORRECTION", "PRIZE", "OTHER"];

const range = (value: Prisma.Sql) => Prisma.sql`min(${value} COLLATE "C") AS lo, max(${value} COLLATE "C") AS hi`;
const single = (value: Prisma.Sql, mixed: string) =>
  Prisma.sql`(CASE WHEN g.lo = g.hi THEN ${value} ELSE ${mixed}::text END) ${natural}`;

export function inventorySqlSort(sort: string, publicOwners: boolean): InventorySqlSort | null {
  switch (sort) {
    case "cardName": return { keys: [Prisma.sql`c.name ${natural}`] };
    case "quantity": return { keys: [Prisma.sql`g.copies`] };
    case "setCode": return { keys: [Prisma.sql`c."setCode" ${natural}`] };
    case "releasedAt": return { keys: [Prisma.sql`c."releasedAt"`] };
    case "typeLine": return { keys: [Prisma.sql`c."typeLine" ${natural}`] };
    case "manaValue": return { keys: [Prisma.sql`c."manaValue"`] };
    case "manaCost": return { keys: [Prisma.sql`c."manaValue"`,
      Prisma.sql`(CASE WHEN c."manaValue" IS NULL THEN '' ELSE COALESCE(c."manaCost", '') END) ${natural}`] };
    case "rarity": return { keys: [Prisma.sql`(CASE lower(c.rarity) WHEN 'common' THEN 1 WHEN 'uncommon' THEN 2 WHEN 'rare' THEN 3
      WHEN 'mythic' THEN 4 WHEN 'mythic_rare' THEN 4 WHEN 'special' THEN 5 WHEN 'bonus' THEN 6 ELSE 99 END)`] };
    case "foilStatus": return { keys: [Prisma.sql`(CASE g."foilStatus" WHEN 'NONFOIL' THEN 1 WHEN 'FOIL' THEN 2 ELSE 3 END)`] };
    case "collectorNumber": {
      // Trimming digits is much cheaper here than a regular expression for each printing.
      const raw = Prisma.sql`btrim(c."collectorNumber", ${spaces})`;
      const suffix = Prisma.sql`ltrim(${raw}, '0123456789')`;
      return { needsSuffixOrder: true, keys: [
        Prisma.sql`COALESCE(NULLIF(left(${raw}, least(300, length(${raw}) - length(${suffix}))), '')::numeric::float8, 'Infinity'::float8)`,
        Prisma.sql`lower(${suffix} ${natural}) COLLATE "inventory_suffix_order"`,
      ] };
    }
    case "colorIdentity": {
      const identity = Prisma.sql`c."colorIdentity"`;
      return {
        unknown: Prisma.sql`(c."inventoryIdentityMask" = -1 OR jsonb_typeof(${identity}) NOT IN ('array', 'null'))`,
        // Nearly every card has no color or one; only the rest need their list read.
        keys: [Prisma.sql`(CASE WHEN ${identity} IS NULL OR jsonb_typeof(${identity}) <> 'array' THEN '0'
          ELSE CASE ${identity} WHEN '[]' THEN '0' WHEN '["W"]' THEN '1' WHEN '["U"]' THEN '2' WHEN '["B"]' THEN '3' WHEN '["R"]' THEN '4' WHEN '["G"]' THEN '5'
          ELSE (
            SELECT CASE WHEN count(*) > 1 THEN '9-' ELSE '' END || string_agg(
              CASE token WHEN 'W' THEN '1' WHEN 'U' THEN '2' WHEN 'B' THEN '3' WHEN 'R' THEN '4' WHEN 'G' THEN '5' ELSE '8' END, '-' ORDER BY place)
            FROM (SELECT upper(value) AS token, min(ordinality) AS place
              FROM jsonb_array_elements_text(${identity}) WITH ORDINALITY GROUP BY 1) tokens
          ) END END) ${natural}`],
      };
    }
    case "locationName":
    case "locationSummary": return {
      facts: { columns: Prisma.sql`min(COALESCE(l.name, 'Unassigned') ${natural}) AS lo`, merged: "first" },
      keys: [Prisma.sql`g.lo ${natural}`],
    };
    // Newest addition of the group, so a card just added again comes up first.
    case "addedAt": return {
      facts: { columns: Prisma.sql`min(i."addedAt") AS lo, max(i."addedAt") AS hi`, merged: "all" },
      keys: [Prisma.sql`g.hi`],
    };
    case "sourceType": return {
      facts: { columns: range(Prisma.sql`i."sourceType"::text`), merged: "all" },
      keys: [single(Prisma.sql`(CASE g.lo ${Prisma.join(sourceTypes.map(type =>
        Prisma.sql`WHEN ${type} THEN ${inventorySourceLabel(type)}`), " ")} ELSE 'Unknown' END)`, "Mixed")],
    };
    case "currentOwner": return {
      facts: { columns: range(Prisma.sql`i."currentOwnerId"`), merged: "all" },
      keys: [publicOwners
        ? single(Prisma.sql`COALESCE((SELECT COALESCE(NULLIF(u."publicDisplayName", ''), NULLIF(u."displayName", '')) FROM "User" u
            WHERE u."playerId" = g.lo AND u."isActive" ORDER BY u."createdAt" LIMIT 1), 'Public collection')`, "Public collections")
        : single(Prisma.sql`(SELECT p."displayName" FROM "Player" p WHERE p.id = g.lo)`, "Multiple owners")],
    };
    case "effectiveVisibility": return {
      facts: { columns: range(Prisma.sql`(CASE WHEN l.visibility IN ('PUBLIC', 'PRIVATE') THEN l.visibility::text
        ELSE COALESCE(od.visibility, 'PRIVATE') END)`), merged: "all", ownerDefaults: true },
      keys: [single(Prisma.sql`g.lo`, "MIXED")],
    };
    default: return null;
  }
}
