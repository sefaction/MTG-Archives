"use client";

import { SectionTabs } from "./TradeViewTabs";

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
  return <SectionTabs label="Wishlist category" active={current}
    options={tabs.map(option => ({ value: option.value, label: option.label, href: href(option.value), count: option.count }))}>
    {unavailable ? <span role="status" className="px-3 py-2 text-sm text-amber-300">That category is not shared.</span> : null}
  </SectionTabs>;
}
