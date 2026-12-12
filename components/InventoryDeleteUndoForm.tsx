"use client";

import { useActionState, useEffect, useState } from "react";
import { SubmitButton } from "./feedback/SubmitButton";
import { filterButtonClass } from "./filterStyles";

type Receipt = { token: string; cardName: string; quantity: number; remainingMs: number };

export function InventoryDeleteUndoForm({ receipt, action }: {
  receipt: Receipt | null; action: (previous: string, form: FormData) => Promise<string>;
}) {
  const [message, submit] = useActionState(action, "");
  const [expired, setExpired] = useState("");
  useEffect(() => {
    if (!receipt) return;
    const timer = window.setTimeout(() => setExpired(receipt.token), receipt.remainingMs);
    return () => window.clearTimeout(timer);
  }, [receipt]);
  return <>
    {message && <p role="status">{message}</p>}
    {receipt && expired !== receipt.token && <form action={submit}>
      <input type="hidden" name="token" value={receipt.token} />
      <SubmitButton pendingLabel="Restoring..." className={filterButtonClass}>
        Undo deletion of {receipt.quantity} ? {receipt.cardName}
      </SubmitButton>
    </form>}
  </>;
}
