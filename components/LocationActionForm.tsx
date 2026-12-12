"use client";

import { useActionState, type ReactNode } from "react";

export type LocationFormResult = { error: string } | { message: string };

export function LocationActionForm({ action, label, className, children }: {
  action: (data: FormData) => Promise<LocationFormResult>;
  label: string;
  className: string;
  children: ReactNode;
}) {
  const [result, submit] = useActionState(
    (_previous: LocationFormResult | null, data: FormData) => action(data),
    null,
  );
  return (
    <form action={submit} aria-label={label} className={className} onReset={event => event.preventDefault()}>
      {children}
      {result && ("error" in result
        ? <p role="alert" className="text-sm text-red-300 md:col-span-2">{result.error}</p>
        : <p role="status" className="text-sm md:col-span-2">{result.message}</p>)}
    </form>
  );
}
