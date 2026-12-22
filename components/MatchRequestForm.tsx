"use client";

import { useActionState } from "react";
import { requestMatchesFromMembers } from "@/app/wishlist/match-actions";
import { SubmitButton } from "./feedback/SubmitButton";

/** One button that turns Matches rows into member wishes, with the result read out in place. */
export function MatchRequestForm({ requests, label, className, confirmMessage }: {
  requests: { inventoryItemId: string; quantity: number }[];
  label: string;
  className: string;
  confirmMessage?: string;
}) {
  const [message, action] = useActionState(requestMatchesFromMembers, "");
  return <form action={action}>
    {requests.map(request => <input key={request.inventoryItemId} type="hidden" name="request"
      value={`${request.inventoryItemId}:${request.quantity}`} />)}
    <SubmitButton pendingLabel="Requesting…" className={className} confirmMessage={confirmMessage}>{label}</SubmitButton>
    {message ? <p role="status" className="px-3 py-1 text-sm text-[var(--app-muted)]">{message}</p> : null}
  </form>;
}
