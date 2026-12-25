/** League trades keep their own record, but read with the same words as other trades. */
export type LeagueTradeState = "proposed" | "accepted" | "half" | "completed" | "declined" | "cancelled" | "reversed";

export const leagueTradeLabels: Record<LeagueTradeState, string> = {
  proposed: "Proposed",
  accepted: "Accepted, waiting for the exchange",
  half: "Exchange half confirmed",
  completed: "Completed",
  declined: "Declined",
  cancelled: "Cancelled",
  reversed: "Reversed",
};
export const finishedLeagueStates = ["completed", "declined", "cancelled", "reversed"] as const;

export function leagueTradeState(trade: {
  acceptedAt: Date | null;
  proposerConfirmedAt: Date | null;
  receiverConfirmedAt: Date | null;
  cancelledAt: Date | null;
  cancelledByUserId: string | null;
}, receiverUserId?: string): LeagueTradeState {
  const both = Boolean(trade.proposerConfirmedAt && trade.receiverConfirmedAt);
  if (trade.cancelledAt)
    return both ? "reversed" : !trade.acceptedAt && trade.cancelledByUserId === receiverUserId ? "declined" : "cancelled";
  if (both) return "completed";
  if (!trade.acceptedAt) return "proposed";
  return trade.proposerConfirmedAt || trade.receiverConfirmedAt ? "half" : "accepted";
}

export const leagueTradeSorts = [
  { value: "proposedAt", label: "Date proposed" },
  { value: "month", label: "League month" },
  { value: "status", label: "Status" },
  { value: "proposer", label: "Proposer" },
  { value: "receiver", label: "Receiver" },
] as const;

export type LeagueHistoryParams = {
  historyQ?: string;
  historyStatus?: string;
  historyMonth?: string;
  sort?: string;
  sortDir?: string;
};

export function readLeagueHistory(params: LeagueHistoryParams) {
  const month = Number(params.historyMonth);
  return {
    query: (params.historyQ ?? "").trim().slice(0, 200),
    status: finishedLeagueStates.find((state) => state === params.historyStatus) ?? "",
    month: Number.isInteger(month) && month >= 1 && month <= 12 ? month : 0,
    sort: leagueTradeSorts.find((option) => option.value === params.sort)?.value ?? "proposedAt",
    sortDir: params.sortDir === "asc" ? ("asc" as const) : ("desc" as const),
  };
}

/** Filters and sorts finished trades. A season has few enough trades to do this in memory. */
export function browseLeagueHistory<T extends {
  month: number; proposedAt: Date; state: LeagueTradeState; proposerName: string; receiverName: string; cardNames: string[];
}>(trades: T[], params: LeagueHistoryParams) {
  const { query, status, month, sort, sortDir } = readLeagueHistory(params);
  const text = query.toLowerCase();
  const key = (trade: T): string | number =>
    sort === "month" ? trade.month
      : sort === "status" ? leagueTradeLabels[trade.state]
        : sort === "proposer" ? trade.proposerName
          : sort === "receiver" ? trade.receiverName : trade.proposedAt.getTime();
  return trades
    .filter((trade) => (!status || trade.state === status) && (!month || trade.month === month) &&
      (!text || [trade.proposerName, trade.receiverName, ...trade.cardNames].some((value) => value.toLowerCase().includes(text))))
    .sort((a, b) => {
      const left = key(a), right = key(b);
      const order = typeof left === "number" ? left - Number(right) : left.localeCompare(String(right));
      return (sortDir === "asc" ? order : -order) || b.proposedAt.getTime() - a.proposedAt.getTime();
    });
}
