"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { ManagedFormPending } from "@/components/feedback/SubmitButton";

export function AdminAccountForm({ action, children, className }: {
  action: (previous: string, data: FormData) => Promise<string>;
  children: ReactNode;
  className: string;
}) {
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  // Submit through onSubmit so the browser does not reset the form when the action resolves.
  // On a validation error the entered values stay in place; only a successful save resets.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const previous = message;
    startTransition(async () => {
      const result = await action(previous, data);
      if (result) {
        setMessage(result);
        return;
      }
      form.reset();
      setMessage("");
    });
  }

  return <ManagedFormPending.Provider value={pending}>
    <form onSubmit={handleSubmit} className={className} aria-busy={pending}>
      {children}
      {message && <p role="alert" className="text-sm text-amber-200 md:col-span-full">{message}</p>}
    </form>
  </ManagedFormPending.Provider>;
}
