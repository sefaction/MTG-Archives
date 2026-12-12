"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { LoadingSpinner } from "./LoadingSpinner";

/** Native GET forms keep normal document navigation and history with or without JavaScript. */
export function BrowseSubmitButton({ children, pendingLabel, className }: {
  children: ReactNode; pendingLabel: string; className?: string;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const form = button.current?.form;
    if (!form) return;
    const reset = () => setPending(false);
    const submitted = (event: SubmitEvent) => {
      if (!event.defaultPrevented && (!event.submitter || event.submitter === button.current)) setPending(true);
    };
    const navigation = (window as Window & { navigation?: EventTarget }).navigation;
    form.addEventListener("submit", submitted);
    window.addEventListener("pageshow", reset);
    navigation?.addEventListener("navigateerror", reset);
    return () => {
      form.removeEventListener("submit", submitted);
      window.removeEventListener("pageshow", reset);
      navigation?.removeEventListener("navigateerror", reset);
    };
  }, []);
  return <button ref={button} type="submit" aria-busy={pending} className={className}>
    {pending ? <span className="inline-flex items-center gap-2"><LoadingSpinner />{pendingLabel}</span> : children}
  </button>;
}
