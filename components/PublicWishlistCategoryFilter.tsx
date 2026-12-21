"use client";

import Link from "next/link";
import { cn } from "./filterStyles";

/** Category tabs for a public Wishlist, styled like the owner's reason tabs. */
export function PublicWishlistCategoryFilter({ actionPath, query, category, categories }: {
  actionPath: string; query: string; category: string;
  categories: Array<{ value: string; label: string; count: number }>;
}) {
  const unavailable = Boolean(category && category !== "all" && !categories.some(option => option.value === category));
  const href = (value: string) => {
    const params = new URLSearchParams(query);
    params.delete("page");
    if (value) params.set("category", value); else params.delete("category");
    const search = params.toString();
    return search ? `${actionPath}?${search}` : actionPath;
  };
  const tabs = [{ value: "", label: "All shared wishes", count: categories.reduce((sum, option) => sum + option.count, 0) }, ...categories];
  const current = category === "all" ? "" : category;
  return <nav aria-label="Wishlist category" className="flex flex-wrap gap-2 rounded-lg border border-zinc-800 bg-zinc-950/40 p-1">
    {tabs.map(option => <Link key={option.value || "all"} href={href(option.value)} aria-current={current === option.value ? "page" : undefined}
      className={cn("rounded-md px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-900 hover:text-zinc-100",
        current === option.value && "bg-sky-950/60 font-semibold text-sky-100")}>
      {option.label} ({option.count.toLocaleString()})
    </Link>)}
    {unavailable ? <span role="status" className="px-3 py-2 text-sm text-amber-300">That category is not shared.</span> : null}
  </nav>;
}
