import { type Prisma, TradeStatus } from "@prisma/client";
import { listPage, listPageSize } from "./list-browse";

export const activeTradeStatuses: TradeStatus[] = [
  TradeStatus.PROPOSED,
  TradeStatus.ACCEPTED_PENDING_EXCHANGE,
  TradeStatus.PARTIALLY_COMMITTED,
];
export const terminalTradeStatuses: TradeStatus[] = [
  TradeStatus.COMPLETED,
  TradeStatus.DECLINED,
  TradeStatus.CANCELLED,
  TradeStatus.CANCELED,
];
export type TradeBrowseParams = {
  view?: string;
  historyQ?: string;
  historyStatus?: string;
  sort?: string;
  sortDir?: string;
  page?: string;
  pageSize?: string;
  counterTradeId?: string;
};

export function tradeVisibilityWhere(
  admin: boolean,
  playerId: string | null,
): Prisma.TradeWhereInput {
  return admin
    ? {}
    : playerId
      ? { OR: [{ proposerPlayerId: playerId }, { receiverPlayerId: playerId }] }
      : { id: { in: [] } };
}
export function readTradeHistory(params: TradeBrowseParams, defaultSize = 25) {
  const selected = terminalTradeStatuses.find(
    (status) => status === params.historyStatus,
  );
  const status =
    selected === TradeStatus.CANCELED ? TradeStatus.CANCELLED : selected;
  return {
    query: (typeof params.historyQ === "string" ? params.historyQ : "")
      .trim()
      .slice(0, 200),
    status,
    page: listPage(params.page),
    pageSize: listPageSize(params.pageSize, defaultSize),
  };
}
export function tradeHistoryWhere(
  visibility: Prisma.TradeWhereInput,
  params: TradeBrowseParams,
): Prisma.TradeWhereInput {
  const { query, status } = readTradeHistory(params);
  return {
    AND: [
      visibility,
      {
        status:
          status === TradeStatus.CANCELLED
            ? { in: [TradeStatus.CANCELLED, TradeStatus.CANCELED] }
            : status || { in: terminalTradeStatuses },
      },
      ...(query
        ? [
            {
              OR: [
                { id: { contains: query, mode: "insensitive" as const } },
                { message: { contains: query, mode: "insensitive" as const } },
                {
                  proposerPlayer: {
                    displayName: {
                      contains: query,
                      mode: "insensitive" as const,
                    },
                  },
                },
                {
                  receiverPlayer: {
                    displayName: {
                      contains: query,
                      mode: "insensitive" as const,
                    },
                  },
                },
              ],
            },
          ]
        : []),
    ],
  };
}
export function tradeViewWhere(
  visibility: Prisma.TradeWhereInput,
  params: TradeBrowseParams,
): Prisma.TradeWhereInput {
  if (params.view === "history") return tradeHistoryWhere(visibility, params);
  if (params.view === "active")
    return { AND: [visibility, { status: { in: activeTradeStatuses } }] };
  // Desk and Wishlist render no trade history. Preserve an explicitly requested
  // authorized counter source; the page still validates receiver/partner/state.
  const counterId =
    typeof params.counterTradeId === "string" &&
    params.counterTradeId.length <= 200
      ? params.counterTradeId
      : "";
  return { AND: [visibility, { id: counterId || { in: [] } }] };
}
export function tradeStatusTotal(
  rows: { status: TradeStatus; _count: { _all: number } }[],
  statuses: readonly TradeStatus[],
) {
  return rows.reduce(
    (sum, row) => sum + (statuses.includes(row.status) ? row._count._all : 0),
    0,
  );
}

export const tradeHistorySortOptions = [
  { value: "proposedAt", label: "Date proposed" },
  { value: "status", label: "Status" },
  { value: "proposer", label: "Proposer" },
  { value: "receiver", label: "Receiver" },
] as const;

export const tradeWishlistSortOptions = [
  { value: "updatedAt", label: "Last updated" },
  { value: "cardName", label: "Card name" },
  { value: "quantity", label: "Quantity" },
  { value: "setCode", label: "Set" },
] as const;

export function tradeSort<T extends string>(
  params: TradeBrowseParams,
  options: readonly { value: T }[],
) {
  const field = options.find(option => option.value === params.sort)?.value;
  return {
    sort: field ?? options[0].value,
    sortDir: field && params.sortDir === "asc" ? "asc" as const : "desc" as const,
  };
}

export function tradeHistoryOrderBy(params: TradeBrowseParams): Prisma.TradeOrderByWithRelationInput[] {
  const { sort, sortDir } = tradeSort(params, tradeHistorySortOptions);
  const recent = [{ proposedAt: "desc" }, { id: "desc" }] as const;
  switch (sort) {
    case "proposer": return [{ proposerPlayer: { displayName: sortDir } }, ...recent];
    case "receiver": return [{ receiverPlayer: { displayName: sortDir } }, ...recent];
    case "status": return [{ status: sortDir }, ...recent];
    default: return [{ proposedAt: sortDir }, { id: sortDir }];
  }
}

export function tradeWishlistOrderBy(params: TradeBrowseParams): Prisma.TradeWishlistItemOrderByWithRelationInput[] {
  const { sort, sortDir } = tradeSort(params, tradeWishlistSortOptions);
  switch (sort) {
    case "cardName": return [{ card: { name: sortDir } }, { id: "asc" }];
    case "setCode": return [{ card: { setCode: sortDir } }, { card: { name: "asc" } }, { id: "asc" }];
    case "quantity": return [{ quantity: sortDir }, { id: "asc" }];
    default: return [{ updatedAt: sortDir }, { id: "asc" }];
  }
}
