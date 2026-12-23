"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { cardViews, cardViewLabels, parseCardView, type CardView } from "@/lib/card-view";
import { cn, filterButtonClass, filterSelectedClass } from "./filterStyles";

type Defaults = { cardView: CardView | null; scanOnlyWithSpace: boolean; moveOnlyWithSpace: boolean };
const DefaultsContext = createContext<Defaults>({ cardView: null, scanOnlyWithSpace: false, moveOnlyWithSpace: false });

export function WorkflowDefaultsProvider({ value, children }: { value: Defaults; children: ReactNode }) {
  return <DefaultsContext.Provider value={value}>{children}</DefaultsContext.Provider>;
}

export function useWorkflowDefaults() {
  return useContext(DefaultsContext);
}

function subscribeCardView(notify: () => void) {
  window.addEventListener("storage", notify);
  return () => window.removeEventListener("storage", notify);
}

export function useCardView(storageKey: string) {
  const { cardView } = useWorkflowDefaults();
  const explicit = parseCardView(useSearchParams().get("viewMode"));
  const legacy = useSyncExternalStore(subscribeCardView, () => {
    if (cardView) return null;
    try { return parseCardView(localStorage.getItem(storageKey)); } catch { return null; }
  }, () => null);

  function choose(view: CardView) {
    const url = new URL(window.location.href);
    url.searchParams.set("viewMode", view);
    window.history.replaceState(null, "", url);
    if (!cardView) {
      try { localStorage.setItem(storageKey, view); } catch {}
    }
  }
  return [explicit ?? cardView ?? legacy ?? "table", choose] as const;
}

export function CardViewSwitch({ value, onChange }: { value: CardView; onChange: (view: CardView) => void }) {
  return <div role="group" aria-label="Card view" className="flex flex-wrap gap-1">
    {cardViews.map(view => <button key={view} type="button" aria-pressed={value === view}
      className={cn(filterButtonClass, "px-2 py-1", value === view && filterSelectedClass)}
      onClick={() => onChange(view)}>{cardViewLabels[view]}</button>)}
  </div>;
}
