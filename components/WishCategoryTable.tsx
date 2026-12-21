"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ColumnDef, VisibilityState } from "@tanstack/react-table";
import { InventoryBrowser, type InventoryRow } from "./InventoryBrowser";
import { CardDetailDrawer } from "./CardDetailDrawer";
import { SubmitButton } from "./feedback/SubmitButton";
import { TradeWishlistOwnership } from "./TradeWishlistOwnership";
import { CardManaCost, ColorIdentityIcons, SetSymbol } from "./mtg/CardSymbols";
import type { CollectionCardSize } from "./cardGrid";
import { cn, filterButtonClass, filterDangerButtonClass } from "./filterStyles";
import { cancelTradeWishlistItem } from "@/app/trades/actions";
import { removeSetCompletionWish, updateSetCompletionPreferences } from "@/app/wishlist/set-completion-actions";
import { matchTradeHref, OWNER_CATEGORY_SORT_FIELDS, type OwnerCategoryWish } from "@/lib/owner-wish-category-fields";
import { MatchRequestForm } from "./MatchRequestForm";

type Category = "members" | "sets" | "matches";
type MatchWish = Extract<OwnerCategoryWish, { kind: "matches" }>;
const reasonText = (wish: MatchWish) => wish.reasons.map(reason => `${reason.label} × ${reason.quantity}`).join(" · ");
const menuItem = "block w-full rounded px-3 py-2 text-left text-sm hover:bg-zinc-800";

function wishOf(row: InventoryRow) {
  if (!row.categoryWish) throw new Error("Missing Wishlist category row.");
  return row.categoryWish;
}

const tradeDeskHref = (wish: Extract<OwnerCategoryWish, { kind: "members" }>) =>
  `/trades?${new URLSearchParams({ receiverId: wish.memberPlayerId })}`;

function MatchActions({ wish, cardName, className }: { wish: MatchWish; cardName: string; className: string }) {
  const trade = matchTradeHref(wish);
  return <>
    {wish.direction === "want" && wish.memberPlayerId ? wish.requested
      ? <p className={cn(className, "text-[var(--app-muted)]")}>Already requested from {wish.member}</p>
      : <MatchRequestForm className={className} label={`Request ${wish.suggested} from ${wish.member}`}
        requests={[{ inventoryItemId: wish.inventoryItemId, quantity: wish.suggested }]}
        confirmMessage={`Ask ${wish.member} for ${wish.suggested} × ${cardName}? They will see it as a member wish.`} /> : null}
    {trade ? <Link className={className} href={trade}>
      {wish.direction === "want" ? `Start a trade with ${wish.member}` : `Offer in a trade to ${wish.member}`}
    </Link> : null}
    <Link className={className} prefetch={false} href={wish.inventoryHref}>
      {wish.direction === "want" ? `View in ${wish.member}'s inventory` : "View in your inventory"}
    </Link>
  </>;
}

function RemoveWishForm({ wish, cardName, className }: { wish: OwnerCategoryWish; cardName: string; className: string }) {
  if (wish.kind === "matches") return null;
  return wish.kind === "members"
    ? <form action={cancelTradeWishlistItem}>
      <input type="hidden" name="tradeWishlistItemId" value={wish.id} />
      <SubmitButton pendingLabel="Removing…" className={className}
        confirmMessage={`Stop asking ${wish.memberName} for ${cardName}?`}>Remove wish</SubmitButton>
    </form>
    : <form action={removeSetCompletionWish}>
      <input type="hidden" name="wishId" value={wish.id} />
      <SubmitButton pendingLabel="Removing…" className={className}
        confirmMessage={`Remove the Set Completion wish for ${cardName}?`}>Remove wish</SubmitButton>
    </form>;
}

function RowActions({ row, onDetails }: { row: InventoryRow; onDetails: () => void }) {
  const wish = wishOf(row);
  return <details className="relative inline-block text-left">
    <summary aria-label={`Actions for ${row.cardName}`}
      className="list-none rounded border border-zinc-700 px-2 py-1 text-zinc-200 marker:hidden hover:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-sky-600">⋯</summary>
    <div className="absolute right-0 z-40 mt-1 w-60 rounded border border-zinc-700 bg-zinc-950 p-1 shadow-xl">
      <button type="button" className={menuItem} onClick={onDetails}>
        {wish.kind === "sets" ? "View details and preferences" : "View details"}
      </button>
      {wish.kind === "members"
        ? <Link className={menuItem} href={tradeDeskHref(wish)}>Open trade desk with {wish.memberName}</Link>
        : wish.kind === "sets" ? <Link className={menuItem} href={wish.collectorHref}>Open in Collector</Link>
        : <MatchActions wish={wish} cardName={row.cardName} className={menuItem} />}
      <RemoveWishForm wish={wish} cardName={row.cardName} className={cn(menuItem, "text-red-200 hover:bg-red-950/40")} />
    </div>
  </details>;
}

function CategoryDrawer({ row, onClose }: { row: InventoryRow; onClose: () => void }) {
  const wish = wishOf(row);
  return <CardDetailDrawer label={row.cardName} onClose={onClose}>
    <div className="mb-4 flex items-start justify-between gap-4">
      <div>
        <h2 className="text-xl font-bold">{row.cardName}</h2>
        <p className="text-sm text-[var(--app-muted)]">
          {wish.kind === "members" ? `Wanted ${wish.quantity} from ${wish.memberName}`
            : wish.kind === "matches" ? `${wish.available} available ${wish.direction === "want" ? "from" : "for"} ${wish.member}`
            : `Set Completion · ${wish.preferenceLabel}`}
        </p>
      </div>
      <button type="button" onClick={onClose} className={filterButtonClass}>Close</button>
    </div>
    <section className="grid gap-4 md:grid-cols-[220px_1fr]">
      <div className="rounded border border-[var(--app-border)] p-2">
        {row.imageUri ? <img src={row.imageUri} alt={row.cardName} className="w-full rounded" />
          : <div className="flex aspect-[63/88] items-center justify-center text-sm text-[var(--app-muted)]">No image</div>}
      </div>
      <div className="space-y-2 text-sm">
        <p><b>Printing:</b> {wish.printingLabel}</p>
        {row.typeLine ? <p><b>Type line:</b> {row.typeLine}</p> : null}
        {row.manaCost ? <p><b>Mana cost:</b> <CardManaCost card={row} showFaceNames /></p> : null}
        <p><b>Price:</b> {row.preferredPriceLabel}</p>
        {wish.kind === "members" && wish.notes ? <p><b>Notes:</b> {wish.notes}</p> : null}
        {wish.kind === "matches" ? <p><b>{wish.direction === "want" ? "You want it for" : `${wish.member} wants it for`}:</b> {reasonText(wish)}</p> : null}
        {wish.kind === "members" ? <TradeWishlistOwnership warning={wish.ownedWarning} /> : null}
      </div>
    </section>
    {wish.kind === "sets" ? <form action={updateSetCompletionPreferences} className="mt-4 space-y-2 rounded border border-[var(--app-border)] p-3 text-sm">
      <h3 className="font-semibold">Accepted copies</h3>
      <input type="hidden" name="wishId" value={wish.id} />
      <label className="flex items-center gap-2"><input type="checkbox" name="allowOtherSets" defaultChecked={wish.allowOtherSets} /> Allow another set</label>
      <label className="flex items-center gap-2"><input type="checkbox" name="allowOtherFinishes" defaultChecked={wish.allowOtherFinishes} /> Allow a different finish</label>
      <SubmitButton className={filterButtonClass} pendingLabel="Saving…">Save preferences</SubmitButton>
    </form> : null}
    <div className="mt-4 flex flex-wrap gap-2">
      {wish.kind === "members"
        ? <Link className={filterButtonClass} href={tradeDeskHref(wish)}>Open trade desk with {wish.memberName}</Link>
        : wish.kind === "sets" ? <Link className={filterButtonClass} href={wish.collectorHref}>Open in Collector</Link>
        : <MatchActions wish={wish} cardName={row.cardName} className={filterButtonClass} />}
      <RemoveWishForm wish={wish} cardName={row.cardName} className={filterDangerButtonClass} />
    </div>
  </CardDetailDrawer>;
}

const visibility = (category: Category): VisibilityState => ({
  cardName: true, quantity: category !== "matches", member: category !== "sets", available: category === "matches",
  reasons: category === "matches", printingPreference: true, preference: category === "sets",
  setCode: false, rarity: false, manaCost: false, typeLine: false, colorIdentity: false, preferredPriceLabel: true,
  notes: false, actions: true,
});

export function WishCategoryTable({ category, rows, totalRows, totalCards, page, totalPages, pageSize, cardSize, query,
  sortField, sortDirection, label }: {
  category: Category;
  label?: string;
  rows: InventoryRow[];
  totalRows: number;
  totalCards: number;
  page: number;
  totalPages: number;
  pageSize: number;
  cardSize: CollectionCardSize;
  query: Record<string, string | undefined>;
  sortField: string;
  sortDirection: "asc" | "desc";
}) {
  const [detail, setDetail] = useState<InventoryRow | null>(null);
  const direction = query.direction === "have" ? "have" : "want";
  const columns = useMemo<ColumnDef<InventoryRow>[]>(() => [
    { id: "cardName", accessorFn: row => row.cardName, header: "Card Name",
      cell: ({ row }) => <button type="button" className="inventory-card-title" onClick={() => setDetail(row.original)}>{row.original.cardName}</button> },
    { id: "quantity", accessorFn: row => row.quantity, header: "Wanted" },
    { id: "member", accessorFn: row => { const wish = wishOf(row);
      return wish.kind === "members" ? wish.memberName : wish.kind === "matches" ? wish.member : ""; },
      header: category === "matches" ? (direction === "have" ? "Wanted by" : "Available from") : "Member",
      cell: ({ row }) => { const wish = wishOf(row.original); return wish.kind === "members"
        ? <span>{wish.memberName}<TradeWishlistOwnership warning={wish.ownedWarning} /></span>
        : wish.kind === "matches" ? <span>{wish.member}</span> : null; } },
    { id: "available", accessorFn: row => { const wish = wishOf(row); return wish.kind === "matches" ? wish.available : 0; },
      header: "Available", cell: ({ row }) => { const wish = wishOf(row.original);
        return wish.kind === "matches" ? <span className="whitespace-nowrap">{wish.available} available</span> : null; } },
    { id: "reasons", accessorFn: row => { const wish = wishOf(row); return wish.kind === "matches" ? reasonText(wish) : ""; },
      header: "Wanted for", enableSorting: false },
    { id: "printingPreference", accessorFn: row => wishOf(row).printingLabel, header: "Printing" },
    { id: "preference", accessorFn: row => { const wish = wishOf(row); return wish.kind === "sets" ? wish.preferenceLabel : ""; },
      header: "Accepts", enableSorting: false },
    { id: "setCode", accessorFn: row => row.setCode, header: "Set",
      cell: ({ row }) => <SetSymbol setCode={row.original.setCode ?? ""} setName={row.original.setName} rarity={row.original.rarity} /> },
    { id: "rarity", accessorFn: row => row.rarity, header: "Rarity" },
    { id: "manaCost", accessorFn: row => row.manaCost ?? "", header: "Mana Cost", cell: ({ row }) => <CardManaCost card={row.original} /> },
    { id: "typeLine", accessorFn: row => row.typeLine, header: "Type Line" },
    { id: "colorIdentity", accessorFn: row => row.colorIdentity, header: "Color Identity",
      cell: ({ row }) => <ColorIdentityIcons value={String(row.original.colorIdentity ?? "").replaceAll(",", "") || "Colorless"} /> },
    { id: "preferredPriceLabel", accessorFn: row => row.preferredPriceLabel, header: "Price" },
    { id: "notes", accessorFn: row => { const wish = wishOf(row); return wish.kind === "members" ? wish.notes ?? "" : ""; },
      header: "Notes", enableSorting: false },
    { id: "actions", header: "Actions", enableSorting: false,
      cell: ({ row }) => <RowActions row={row.original} onDetails={() => setDetail(row.original)} /> },
  ], [category, direction]);
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value && key !== "page") search.set(key, value);
  search.set("pageSize", String(pageSize));
  const defaults = visibility(category);
  return <section className="space-y-3" aria-label={label}>
    <InventoryBrowser rows={rows} collectionKind="wishlist" collectionPilot uiMode="owner-editable" displayMode="exact"
      isAdmin={false} players={[]} locations={[]} cardLabels={{}}
      totalMatchingCount={totalRows} totalMatchingCards={totalCards} currentPage={page} totalPages={totalPages}
      hasPreviousPage={page > 1} hasNextPage={page < totalPages} persistPageSize
      pageHrefBase={search.toString()} sortActionPath="/wishlist" infiniteApiPath="/api/wishlist/category"
      initialPageSize={pageSize} initialBrowsingMode={query.browse === "infinite" ? "infinite" : "paginated"}
      initialSortField={sortField} initialSortDirection={sortDirection}
      ownerWishlist={{
        columns, defaults, phoneDefaults: { ...defaults, printingPreference: false, preference: false, preferredPriceLabel: false },
        initialSize: cardSize, sortFields: OWNER_CATEGORY_SORT_FIELDS, toolbar: null,
        showDetails: row => setDetail(row),
        binderActions: row => {
          const wish = wishOf(row);
          return <div className="flex flex-wrap items-center justify-between gap-2 py-1 text-sm">
            <span>{wish.kind === "members" ? `${wish.quantity} from ${wish.memberName}`
              : wish.kind === "matches" ? `${wish.member} · ${wish.available} available · ${reasonText(wish)}` : wish.preferenceLabel}
              {wish.kind === "members" ? <TradeWishlistOwnership warning={wish.ownedWarning} /> : null}</span>
            <RowActions row={row} onDetails={() => setDetail(row)} />
          </div>;
        },
      }} />
    {detail && <CategoryDrawer row={detail} onClose={() => setDetail(null)} />}
  </section>;
}
