import type { PrismaClient } from "@prisma/client";
import { serialize } from "node:v8";
import { inventoryBrowseRevision } from "./inventory-browse-revision";
import { readInventorySqlPage, type InventoryGroupPage } from "./inventory-sql-page";
import { unfilteredPrintingOwner } from "./inventory-owner-page";

type Options = Parameters<typeof readInventorySqlPage>[1];
type Page = { version: string; data: InventoryGroupPage; expires: number };
const pages = new WeakMap<PrismaClient, Map<string, Page>>();

// Only personal SQL reads. Never store a public, cross-owner, visibility-
// dependent or transaction-local result. Index-backed sorts already read
// one page directly. Keep the full predicate, provider and offset in the key.
export async function readOwnerBrowsePage(db: PrismaClient, options: Options) {
  const { where, grouping, displayMode, filters, sort } = options;
  if (typeof db.$transaction !== "function" || grouping === "public" ||
      typeof where.currentOwnerId !== "string" || filters.visibility ||
      (displayMode === "exact" && grouping === "printing" && unfilteredPrintingOwner(where) &&
       (sort === "quantity" || sort === "cardName") && !filters.colors.length && !filters.colorIdentity.length &&
       filters.priceMin === undefined && filters.priceMax === undefined)) {
    return readInventorySqlPage(db, options);
  }
  const key = serialize(options).toString("base64");
  // These relations can change independently of the stock revision.
  if (key.length > 32768 || /"(currentOwner|deck|users)":/.test(JSON.stringify(where))) {
    return readInventorySqlPage(db, options);
  }
  const cache = pages.get(db) ?? new Map<string, Page>();
  pages.set(db, cache);
  const version = await inventoryBrowseRevision(db);
  const found = cache.get(key);
  if (version && found?.version === version && found.expires > Date.now()) return structuredClone(found.data);

  const data = await readInventorySqlPage(db, options);
  // Stock and catalog changes between the two reads make this result
  // ineligible for reuse. They don't change what the SQL statement saw.
  if (data && version && serialize(data).length <= 256 * 1024 && await inventoryBrowseRevision(db) === version) {
    cache.delete(key);
    if (cache.size >= 64) cache.delete(cache.keys().next().value!);
    cache.set(key, { version, data: structuredClone(data), expires: Date.now() + 60_000 });
  }
  return data;
}
