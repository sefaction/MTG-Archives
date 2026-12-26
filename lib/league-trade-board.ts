import { prisma } from "./prisma";
import { leagueTradeState } from "./league-trade-status";

type Viewer = { id: string; role: string; user: { playerId: string | null } };

/** Every League trade the viewer can see and the open wishes they can act on. */
export async function readLeagueTradeBoard({ leagueId, me, organizer }: {
  leagueId: string;
  me: Viewer;
  organizer: boolean;
}) {
  const copy = { include: { inventoryItem: { include: { card: true } } } };
  const player = { select: { userId: true, user: { select: { displayName: true } } } };
  const [found, held] = await Promise.all([
    prisma.leagueSeasonTrade.findMany({
      where: {
        leagueId,
        ...(me.role === "ADMIN" || organizer ? {} : { OR: [{ proposerId: me.id }, { receiverId: me.id }] }),
      },
      include: { offeredCopy: copy, requestedCopy: copy, proposer: player, receiver: player },
      orderBy: [{ proposedAt: "desc" }, { id: "asc" }],
    }),
    prisma.leagueOpeningCopy.findMany({
      where: { leagueId, inventoryItem: { quantity: 1, location: { active: true } } },
      orderBy: { id: "asc" },
      select: { id: true, inventoryItem: { select: { currentOwnerId: true, card: { select: { name: true } } } } },
    }),
  ]);
  const trades = found.map((trade) => ({
    ...trade,
    state: leagueTradeState(trade, trade.receiver.userId),
    proposerName: trade.proposer.user.displayName,
    receiverName: trade.receiver.user.displayName,
    cardNames: [trade.offeredCopy.inventoryItem.card.name, trade.requestedCopy.inventoryItem.card.name],
  }));
  /** Card name to the copies each player holds. */
  const holders = new Map<string, { copyId: string; playerId: string }[]>();
  for (const row of held) {
    const key = row.inventoryItem.card.name.toLowerCase();
    holders.set(key, [...(holders.get(key) ?? []), { copyId: row.id, playerId: row.inventoryItem.currentOwnerId }]);
  }
  const mine = [...holders].filter(([, copies]) => copies.some((c) => c.playerId === me.user.playerId)).map(([name]) => name);
  const wanted = await prisma.leagueSeasonWish.findMany({
    where: { leagueId, fulfilledAt: null, OR: [{ memberId: me.id }, { nameKey: { in: mine } }] },
    orderBy: { cardName: "asc" },
  });
  const finished = (trade: (typeof trades)[number]) =>
    Boolean(trade.cancelledAt || (trade.proposerConfirmedAt && trade.receiverConfirmedAt));
  return {
    trades,
    wanted,
    holders,
    active: trades.filter((trade) => !finished(trade)),
    history: trades.filter(finished),
  };
}
export type LeagueTradeBoard = Awaited<ReturnType<typeof readLeagueTradeBoard>>;
