"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { leagueMonthName } from "@/lib/league-months";
import { cn, filterButtonClass, filterSelectClass } from "../filterStyles";

/** One month control for every monthly League page: previous, choose, next. */
export function LeagueMonthPicker({ month, base, label = "Month" }: {
  month: number;
  /** The page address with every filter except the month. */
  base: string;
  label?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const href = (value: number) => `${base}${base.includes("?") ? "&" : "?"}month=${value}`;
  const step = (value: number, text: string) => value >= 1 && value <= 12 && (
    <a className={cn(filterButtonClass, "min-h-10")} href={href(value)} aria-label={`${text}: ${leagueMonthName(value)}`}>
      {text === "Previous month" ? "‹" : "›"}
    </a>
  );
  return (
    <div className="flex flex-wrap items-center gap-2" aria-busy={pending}>
      <label className="flex items-center gap-2 text-sm font-medium">
        {label}
        <select className={cn(filterSelectClass, "min-h-10")} value={month} disabled={pending}
          onChange={(event) => { const next = Number(event.target.value); start(() => router.push(href(next))); }}>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((value) => (
            <option key={value} value={value}>{leagueMonthName(value)}</option>
          ))}
        </select>
      </label>
      {step(month - 1, "Previous month")}
      {step(month + 1, "Next month")}
      {pending && <span role="status" className="text-sm">Loading…</span>}
    </div>
  );
}
