import { cn, filterInlineFieldClass, filterOptionClass, filterSelectClass } from "./filterStyles";
import { WISHLIST_SOURCE_OPTIONS, wishlistAvailability } from "@/lib/wishlist-filter";
import type { WishlistParams } from "@/lib/wishlist-browse";

const inlineInput = "ml-2 w-32 bg-transparent text-[var(--app-text)] outline-none placeholder:text-[var(--app-muted)]";

/** Wishlist-only fields for the Collection tab of the shared filter panel. */
export function WishlistFilterFields({ params, quantities = true, sources = true, members }: {
  params: WishlistParams;
  /** Member names for the Matches member filter. */
  members?: string[];
  /** Ready/Get apply to manual wishes and deck needs only. */
  quantities?: boolean;
  sources?: boolean;
}) {
  return <>
    {quantities ? <label className={cn(filterInlineFieldClass, "min-w-44")}>
      <span className="text-[var(--app-muted)]">Availability: </span>
      <select name="availability" defaultValue={wishlistAvailability(params) === "all" ? "" : wishlistAvailability(params)}
        className={cn(filterSelectClass, "min-w-32")}>
        <option className={filterOptionClass} value="">All</option>
        <option className={filterOptionClass} value="available">Ready in my inventory</option>
        <option className={filterOptionClass} value="missing">Still to get</option>
      </select>
    </label> : null}
    {sources ? <label className={cn(filterInlineFieldClass, "min-w-44")}>
      <span className="text-[var(--app-muted)]">Source: </span>
      <select name="source" defaultValue={params.source ?? ""} className={cn(filterSelectClass, "min-w-32")}>
        <option className={filterOptionClass} value="">Any</option>
        {WISHLIST_SOURCE_OPTIONS.map(option =>
          <option key={option.value} className={filterOptionClass} value={option.value}>{option.label}</option>)}
      </select>
    </label> : null}
    {sources ? <label className={filterInlineFieldClass}>
      <span className="text-[var(--app-muted)]">Deck</span>
      <input name="deck" defaultValue={params.deck ?? ""} placeholder="Any deck" className={inlineInput} />
    </label> : null}
    {sources ? <label className={filterInlineFieldClass}>
      <span className="text-[var(--app-muted)]">Priority</span>
      <input name="priority" defaultValue={params.priority ?? ""} placeholder="Any" className={inlineInput} />
    </label> : null}
    {members ? <label className={cn(filterInlineFieldClass, "min-w-44")}>
      <span className="text-[var(--app-muted)]">Member: </span>
      <select name="member" defaultValue={params.member ?? ""} className={cn(filterSelectClass, "min-w-32")}>
        <option className={filterOptionClass} value="">Anyone</option>
        {members.map(name => <option key={name} className={filterOptionClass} value={name}>{name}</option>)}
      </select>
    </label> : null}
    <label className={filterInlineFieldClass}>
      <span className="text-[var(--app-muted)]">Any text</span>
      <input name="q" defaultValue={params.q ?? ""} placeholder="Card, set, deck, notes" className={cn(inlineInput, "w-48")} />
    </label>
  </>;
}
