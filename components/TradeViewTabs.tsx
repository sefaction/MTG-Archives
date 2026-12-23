import Link from "next/link";
import type { ReactNode } from "react";
import { cn, filterButtonClass } from "./filterStyles";

type SectionTab = { value: string; label: string; href: string; count?: number };

/**
 * The one section tab strip, styled like Inventory's sections in
 * ArchiveNavigation: outlined buttons, the current one filled with the accent.
 */
export function SectionTabs({ label, active, options, fullPage = false, children }: {
  label: string; active: string; options: SectionTab[];
  /** Load each tab as a whole page (Trades: see TradeViewNav). */
  fullPage?: boolean;
  children?: ReactNode;
}) {
  const TabLink = fullPage ? "a" : Link;
  return (
    <nav className="archive-section-tabs flex flex-wrap gap-2" aria-label={label}>
      {options.map((option) => (
        <TabLink key={option.value || "all"} href={option.href}
          aria-current={active === option.value ? "page" : undefined}
          className={cn(filterButtonClass, active === option.value && "border-[var(--app-accent)] bg-[var(--app-accent-soft)] font-semibold")}>
          {option.label}
          {typeof option.count === "number" ? ` (${option.count.toLocaleString()})` : ""}
        </TabLink>
      ))}
      {children}
    </nav>
  );
}

export function TradeViewTabs({ active, options, fullPage = false }: {
  active: string; fullPage?: boolean; options: SectionTab[];
}) {
  return <SectionTabs label="Trade view" active={active} options={options} fullPage={fullPage} />;
}
