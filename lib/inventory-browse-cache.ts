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
      typeof where.currentOwnerId !== "string" || filters.visibility || sort === "effectiveVisibility" ||
      (displayMode === "exact" && grouping === "printing" && unfilteredPrintingOwner(where) &&
       (sort === "quantity" || sort === "cardName") && !filters.colors.length && !filters.colorIdentity.length && !filters.keyword &&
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

  let next: InventoryGroupPage | undefined;
  const data = await readInventorySqlPage(db, options, version ? page => { next = page; } : undefined, version);
  // Both pages came from one statement. A modification during the read
  // invalidates both, even if it affected only the following page.
  if (data && version && await inventoryBrowseRevision(db) === version) {
    const expires = Date.now() + 60_000;
    function remember(pageKey: string, page: InventoryGroupPage, revision: string) {
      if (pageKey.length > 32768 || serialize(page).length > 256 * 1024) return;
      cache.delete(pageKey);
      if (cache.size >= 64) cache.delete(cache.keys().next().value!);
      cache.set(pageKey, { version: revision, data: structuredClone(page), expires });
    }
    if (next) {
      const skip = options.skip + options.take;
      remember(serialize({ ...options, skip }).toString("base64"), next, version);
    }
    remember(key, data, version);
  }
  return data;
}
