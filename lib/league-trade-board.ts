import { prisma } from "./prisma";

type Viewer = { id: string; role: string; user: { playerId: string | null } };

/** One month's trades and open wishes, split the way the Trades tabs show them. */
export async function readLeagueTradeBoard({
  leagueId,
  month,
  me,
  organizer,
}: {
  leagueId: string;
  month: number;
  me: Viewer;
  organizer: boolean;
}) {
  const [trades, heldNames] = await Promise.all([
    prisma.leagueSeasonTrade.findMany({
      where: {
        leagueId,
        month,
        ...(me.role === "ADMIN" || organizer
          ? {}
          : { OR: [{ proposerId: me.id }, { receiverId: me.id }] }),
      },
      include: {
        offeredCopy: { include: { inventoryItem: { include: { card: true } } } },
        requestedCopy: { include: { inventoryItem: { include: { card: true } } } },
      },
      orderBy: [{ proposedAt: "desc" }, { id: "asc" }],
    }),
    prisma.inventoryItem.findMany({
      where: {
        currentOwnerId: me.user.playerId ?? "",
        quantity: { gt: 0 },
        location: { active: true, commanderLeagueLinks: { some: { leagueId } } },
      },
      distinct: ["cardId"],
      select: { card: { select: { name: true } } },
    }),
  ]);
  const wanted = await prisma.leagueSeasonWish.findMany({
    where: {
      leagueId,
      fulfilledAt: null,
      OR: [
        { memberId: me.id },
        {
          nameKey: {
            in: [...new Set(heldNames.map((c) => c.card.name.toLowerCase()))],
          },
        },
      ],
    },
    orderBy: { cardName: "asc" },
  });
  const terminal = (t: (typeof trades)[number]) =>
    Boolean(t.cancelledAt || (t.proposerConfirmedAt && t.receiverConfirmedAt));
  return {
    trades,
    wanted,
    active: trades.filter((t) => !terminal(t)),
    history: trades.filter(terminal),
  };
}
export type LeagueTradeBoard = Awaited<ReturnType<typeof readLeagueTradeBoard>>;
