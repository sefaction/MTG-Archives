"use client";
import { useActionState, useState, type FormEvent, type ReactNode } from "react";
import { seasonAction } from "@/app/league/[leagueId]/season/actions";
import { ManagedFormPending } from "../feedback/SubmitButton";

type Result = { error?: string } | null | void;

/** Where a server action's redirect() was going, or null for any other failure. */
export function actionRedirect(error: unknown) {
  const digest = error && typeof error === "object" && "digest" in error ? String(error.digest) : "";
  const parts = digest.split(";");
  return parts[0] === "NEXT_REDIRECT" ? parts.slice(2, -2).join(";") : null;
}

function load(url?: string) {
  // Assigning the current address again, or only a new #hash, would not load the page.
  if (url && new URL(url, location.href).href.split("#")[0] !== location.href.split("#")[0]) location.assign(url);
  else location.reload();
}

/** Saves, then loads the page fresh.
 *
 * Next 15.5 can leave the in-place refresh after a server action suspended for good, which kept
 * League forms on "Saving…" after the change was saved (the Trades tab switches had the same
 * defect). A full load always shows the result. */
function useSaveAndLoad(run: (form: FormData) => Promise<Result>) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const { submitter } = event.nativeEvent as SubmitEvent;
    const form = new FormData(event.currentTarget);
    // The pressed button can carry its own field, such as "Save list for later".
    if (submitter instanceof HTMLButtonElement && submitter.name) form.set(submitter.name, submitter.value);
    setPending(true);
    setError("");
    try {
      const result = await run(form);
      if (!result?.error) return load();
      setError(result.error);
    } catch (failure) {
      const url = actionRedirect(failure);
      if (url) return load(url);
      setError("The connection was interrupted. Refresh to see whether the change was saved.");
    }
    setPending(false);
  }
  return { error, pending, onSubmit };
}

function Frame({ save, action, className, children }: {
  save: ReturnType<typeof useSaveAndLoad>;
  /** Used only when the form is sent before the page is interactive. */
  action: (form: FormData) => void | Promise<void>;
  className?: string;
  children: ReactNode;
}) {
  return (
    <ManagedFormPending.Provider value={save.pending}>
      <form action={action} onSubmit={save.onSubmit} aria-busy={save.pending} className={className}>
        {children}
        {save.error && (
          <p role="alert" className="rounded border border-red-700 p-2">
            {save.error}
          </p>
        )}
      </form>
    </ManagedFormPending.Provider>
  );
}

export function LeagueActionForm({ children, className }: { children: ReactNode; className?: string }) {
  const [, submit] = useActionState(seasonAction, null);
  return <Frame save={useSaveAndLoad((form) => seasonAction(null, form))} action={submit} className={className}>{children}</Frame>;
}

/** For League actions that finish with a redirect. */
export function LeaguePageForm({ action, children, className }: {
  action: (form: FormData) => void | Promise<void>;
  children: ReactNode;
  className?: string;
}) {
  return <Frame save={useSaveAndLoad(async (form) => { await action(form); })} action={action} className={className}>{children}</Frame>;
}
