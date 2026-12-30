"use client";

import { cn, filterButtonClass, filterLabelClass, filterSelectClass } from "./filterStyles";
import { sortsNewestFirst } from "@/lib/inventory-sort";
import { inventorySortHref } from "./inventorySortNavigation";

export function InventorySortControl({
  path, query, field, direction, options, label = "Sort cards by", beforeNavigateAction,
}: {
  path: string;
  query: string;
  field: string;
  direction: "asc" | "desc";
  options: readonly { value: string; label: string }[];
  label?: string;
  beforeNavigateAction?: () => void;
}) {
  function navigate(nextField: string, nextDirection: "asc" | "desc") {
    beforeNavigateAction?.();
    window.location.replace(inventorySortHref(path, query, nextField, nextDirection, options.map(option => option.value)));
  }

  return (
    <>
      <label className={cn(filterLabelClass, "ml-2")}>Sort by
        <select aria-label={label} value={field} className={cn(filterSelectClass, "ml-2")}
          onChange={event => navigate(event.target.value, sortsNewestFirst(event.target.value) ? "desc" : direction)}>
          {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      <button type="button" className={filterButtonClass} aria-label="Reverse sort direction"
        onClick={() => navigate(field, direction === "asc" ? "desc" : "asc")}>
        {direction === "asc" ? "Ascending" : "Descending"}
      </button>
    </>
  );
}
