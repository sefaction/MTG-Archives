"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { cardViews, cardViewLabels, parseCardView, type CardView } from "@/lib/card-view";
import { cn, filterButtonClass } from "./filterStyles";

type Defaults = { cardView: CardView | null; scanOnlyWithSpace: boolean; moveOnlyWithSpace: boolean };
const DefaultsContext = createContext<Defaults>({ cardView: null, scanOnlyWithSpace: false, moveOnlyWithSpace: false });

export function WorkflowDefaultsProvider({ value, children }: { value: Defaults; children: ReactNode }) {
  return <DefaultsContext.Provider value={value}>{children}</DefaultsContext.Provider>;
}

export function useWorkflowDefaults() {
  return useContext(DefaultsContext);
}

export function useCardView(storageKey: string) {
  const { cardView } = useWorkflowDefaults();
  const explicit = parseCardView(useSearchParams().get("viewMode"));
  const [legacy, setLegacy] = useState<CardView | null>(null);
  useEffect(() => {
    if (cardView) return;
    try { setLegacy(parseCardView(localStorage.getItem(storageKey))); } catch {}
  }, [cardView, storageKey]);

  function choose(view: CardView) {
    const url = new URL(window.location.href);
    url.searchParams.set("viewMode", view);
    window.history.replaceState(null, "", url);
    if (!cardView) {
      setLegacy(view);
      try { localStorage.setItem(storageKey, view); } catch {}
    }
  }
  return [explicit ?? cardView ?? legacy ?? "table", choose] as const;
}

export function CardViewSwitch({ value, onChange }: { value: CardView; onChange: (view: CardView) => void }) {
  return <div role="group" aria-label="Card view" className="flex flex-wrap gap-1">
    {cardViews.map(view => <button key={view} type="button" aria-pressed={value === view}
      className={cn(filterButtonClass, "px-2 py-1", value === view && "!bg-[var(--app-accent-soft)]")}
      onClick={() => onChange(view)}>{cardViewLabels[view]}</button>)}
  </div>;
}
