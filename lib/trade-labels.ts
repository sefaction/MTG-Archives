import type { TradeStatus } from "@prisma/client";

// What people read for a trade's status and its timeline events. The stored
// codes stay internal; anything shown on a page goes through these labels.

const statusLabels: Record<TradeStatus, string> = {
  PENDING: "Pending",
  PROPOSED: "Proposed",
  ACCEPTED_PENDING_EXCHANGE: "Accepted, waiting for the exchange",
  PARTIALLY_COMMITTED: "Exchange half confirmed",
  COMPLETED: "Completed",
  DECLINED: "Declined",
  CANCELLED: "Cancelled",
  CANCELED: "Cancelled",
};

export function tradeStatusLabel(status: TradeStatus) {
  return statusLabels[status] ?? status;
}

const eventLabels: Record<string, string> = {
  proposed: "Proposed",
  counter_proposed: "Counter offer sent",
  countered: "Replaced by a counter offer",
  accepted: "Accepted",
  declined: "Declined",
  cancelled: "Withdrawn",
  admin_cancelled: "Cancelled by an admin",
  proposer_confirmed_physical_exchange: "Proposer confirmed the exchange",
  receiver_confirmed_physical_exchange: "Receiver confirmed the exchange",
  completed: "Completed",
  admin_force_complete: "Completed by an admin",
  loose_destination_unavailable: "Receiving location unavailable",
  loose_destination_replaced: "Receiving location changed",
};

/** An unknown code reads as plain words rather than an underscore code. */
export function tradeEventLabel(eventType: string) {
  if (eventLabels[eventType]) return eventLabels[eventType];
  const words = eventType.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
