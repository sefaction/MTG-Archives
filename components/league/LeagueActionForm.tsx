"use client";
import { useActionState, type ReactNode } from "react";
import { seasonAction } from "@/app/league/[leagueId]/season/actions";

export function LeagueActionForm({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const [result, submit, pending] = useActionState(seasonAction, null);
  return (
    <form action={submit} aria-busy={pending} className={className}>
      {children}
      {result?.error && (
        <p role="alert" className="rounded border border-red-700 p-2">
          {result.error}
        </p>
      )}
      {result?.message && <p role="status">{result.message}</p>}
    </form>
  );
}
