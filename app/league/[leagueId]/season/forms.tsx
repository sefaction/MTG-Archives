import type { ReactNode } from "react";
import { LeagueActionForm } from "@/components/league/LeagueActionForm";
import { SubmitButton } from "@/components/feedback/SubmitButton";
import {
  filterButtonClass,
  filterDangerButtonClass,
  filterPrimaryButtonClass,
} from "@/components/filterStyles";

const tones = {
  plain: filterButtonClass,
  primary: filterPrimaryButtonClass,
  danger: filterDangerButtonClass,
};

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
  pending = "Saving…",
  tone = "plain",
  confirm,
}: {
  view: SeasonView;
  action: string;
  fields?: Record<string, string | number>;
  children?: ReactNode;
  submit: string;
  pending?: string;
  /** `primary` marks the one next step on the page. */
  tone?: keyof typeof tones;
  /** Asked before the change is sent; use it when the change is hard to undo. */
  confirm?: string;
}) {
  return (
    <LeagueActionForm className="space-y-3">
      {Object.entries({ ...view, ...fields, action }).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {children}
      <SubmitButton pendingLabel={pending} className={tones[tone]} confirmMessage={confirm}>
        {submit}
      </SubmitButton>
    </LeagueActionForm>
  );
}

export const monthName = (month: number) =>
  new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2027, month - 1, 15)),
  );
export function MonthOptions() {
  return Array.from({ length: 12 }, (_, i) => (
    <option key={i} value={i + 1}>
      {monthName(i + 1)}
    </option>
  ));
}
