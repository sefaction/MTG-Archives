import type { ReactNode } from "react";
import { leagueMonthName } from "@/lib/league-months";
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
  secondary,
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
  /** A second way to send the same fields. */
  secondary?: { action: string; label: string };
}) {
  return (
    <LeagueActionForm className="space-y-3">
      {Object.entries({ ...view, ...fields, ...(secondary ? {} : { action }) }).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {children}
      <div className="flex flex-wrap gap-2">
        <SubmitButton pendingLabel={pending} className={tones[tone]} confirmMessage={confirm}
          {...(secondary ? { name: "action", value: action } : {})}>
          {submit}
        </SubmitButton>
        {secondary && (
          <SubmitButton pendingLabel="Saving…" className={filterButtonClass} name="action" value={secondary.action}>
            {secondary.label}
          </SubmitButton>
        )}
      </div>
    </LeagueActionForm>
  );
}

export const monthName = leagueMonthName;
