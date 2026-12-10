import Link from "next/link";
import { cn } from "./filterStyles";

export function TradeViewTabs({
  active,
  options,
  fullPage = false,
}: {
  active: string;
  fullPage?: boolean;
  options: { value: string; label: string; href: string; count?: number }[];
}) {
  const TabLink = fullPage ? "a" : Link;
  return (
    <nav
      className="flex flex-wrap gap-2 rounded-lg border border-zinc-800 bg-zinc-950/40 p-1"
      aria-label="Trade view"
    >
      {options.map((option) => (
        <TabLink
          key={option.value}
          href={option.href}
          aria-current={active === option.value ? "page" : undefined}
          className={cn(
            "rounded-md px-3 py-2 text-sm text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100",
            active === option.value && "bg-sky-950/60 text-sky-100",
          )}
        >
          {option.label}
          {typeof option.count === "number" ? ` (${option.count})` : ""}
        </TabLink>
      ))}
    </nav>
  );
}
