import type { ReactNode } from "react";
import { LeagueActionForm } from "@/components/league/LeagueActionForm";

export type SeasonView = {
  leagueId: string;
  month: number;
  tab: string;
  player: string;
  view?: string;
};
export function SeasonForm({
  view,
  action,
  fields,
  children,
  submit,
}: {
  view: SeasonView;
  action: string;
  fields?: Record<string, string | number>;
  children?: ReactNode;
  submit: string;
}) {
  return (
    <LeagueActionForm className="space-y-3">
      {Object.entries({ ...view, ...fields, action }).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {children}
      <button className="block rounded border border-cyan-700 px-3 py-2 font-semibold">
        {submit}
      </button>
    </LeagueActionForm>
  );
}

export const monthName = (month: number) =>
  new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2027, month - 1, 15)),
  );
export const dateTime = (date: Date | null) =>
  date?.toISOString().replace("T", " ").slice(0, 16) ?? "";
export function MonthOptions() {
  return Array.from({ length: 12 }, (_, i) => (
    <option key={i} value={i + 1}>
      {monthName(i + 1)}
    </option>
  ));
}
