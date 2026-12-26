"use client";

import { useEffect, useState } from "react";

/** The result of the last list edit. It floats, so the cards never move under the pointer. */
export function DeckEditToast({ message, error, onPutBack }: { message: string; error: string; onPutBack?: () => void }) {
  const text = error || message;
  const [closed, setClosed] = useState("");
  useEffect(() => {
    if (!message || error) return;
    const timer = window.setTimeout(() => setClosed(message), 8000);
    return () => window.clearTimeout(timer);
  }, [message, error, onPutBack]);
  const visible = text && closed !== text;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4" data-deck-toast>
      <div className={visible ? "pointer-events-auto flex max-w-lg items-center gap-3 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-2 text-sm shadow-xl" : "sr-only"}>
        <p role="status">{error ? "" : message}</p>
        <p role="alert" className="text-red-300 empty:hidden">{error}</p>
        {visible && onPutBack && !error && <button type="button" className="min-h-8 underline" onClick={onPutBack}>Put it back</button>}
        {visible && error && <button type="button" className="min-h-8 underline" onClick={() => setClosed(error)}>Close</button>}
      </div>
    </div>
  );
}
