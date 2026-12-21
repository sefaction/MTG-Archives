import { TradeLineSide, TradeStatus, type PrismaClient } from "@prisma/client";
import { buildLocationPathMap } from "./inventory-locations";
import { pullCardRow } from "./pull-card-row";
import { pullSectionRanks } from "./storage-layout";

/** Accepted trades whose cards still have to change hands. */
export const PULLABLE_TRADE_STATUSES: TradeStatus[] = [TradeStatus.ACCEPTED_PENDING_EXCHANGE, TradeStatus.PARTIALLY_COMMITTED];

type Viewer = { id: string; playerId: string | null };

export type TradePullTrade = { id: string; partner: string; status: TradeStatus; committed: boolean; decks: string[] };

/** The viewer's own side of a trade: the copies they give. */
export function viewerSide(trade: { proposerPlayerId: string; receiverPlayerId: string }, playerId: string) {
  return trade.proposerPlayerId === playerId ? TradeLineSide.PROPOSER
    : trade.receiverPlayerId === playerId ? TradeLineSide.RECEIVER : null;
}

/** Clamp a pulled count to the line; 0 clears progress. */
export function pulledQuantity(requested: unknown, lineQuantity: number) {
  const value = Math.trunc(Number(requested));
  return Number.isFinite(value) ? Math.max(0, Math.min(lineQuantity, value)) : 0;
}

/**
 * The cards the viewer must pull for one accepted trade, or for all of them,
 * in storage order. Whole decks are listed by name: grab the deck box.
 */
export async function readTradePull(db: PrismaClient, viewer: Viewer, tradeId?: string) {
  if (!viewer.playerId) return { trades: [], rows: [] };
  const playerId = viewer.playerId;
  const trades = await db.trade.findMany({
    where: { status: { in: PULLABLE_TRADE_STATUSES }, ...(tradeId ? { id: tradeId } : {}),
      OR: [{ proposerPlayerId: playerId }, { receiverPlayerId: playerId }] },
    orderBy: [{ acceptedAt: "asc" }, { id: "asc" }],
    include: {
      proposerPlayer: { select: { displayName: true } },
      receiverPlayer: { select: { displayName: true } },
      deckBundles: { select: { side: true, snapshotJson: true, deck: { select: { name: true } } } },
      lines: {
        where: { deckBundleId: null, inventoryItemId: { not: null } },
        orderBy: { position: "asc" },
        include: { pullProgress: true, inventoryItem: { include: { card: true } } },
      },
    },
  });
  const locations = await db.inventoryLocation.findMany({ where: { ownerPlayerId: playerId } });
  const paths = buildLocationPathMap(locations);
  const sectionRank = pullSectionRanks(locations);
  const summaries: TradePullTrade[] = [];
  const rows = trades.flatMap(trade => {
    const side = viewerSide(trade, playerId)!;
    const partner = side === TradeLineSide.PROPOSER ? trade.receiverPlayer.displayName : trade.proposerPlayer.displayName;
    const committed = Boolean(side === TradeLineSide.PROPOSER ? trade.proposerCommittedAt : trade.receiverCommittedAt);
    summaries.push({ id: trade.id, partner, status: trade.status, committed,
      decks: trade.deckBundles.filter(bundle => bundle.side === side)
        .map(bundle => bundle.deck?.name ?? String((bundle.snapshotJson as { name?: unknown } | null)?.name ?? "Deck")) });
    return trade.lines.flatMap(line => {
      const item = line.inventoryItem;
      if (line.side !== side || !item) return [];
      const finish = item.foilStatus;
      const location = item.locationId ? paths.get(item.locationId) ?? "Unknown location" : "Unassigned";
      const destination = `Trade with ${partner}`;
      return [{
        id: line.id, itemId: item.id, tradeId: trade.id, name: item.card.name, quantity: line.quantity,
        printing: `${item.card.setCode.toUpperCase()} #${item.card.collectorNumber}`, finish,
        language: item.language, condition: item.condition, locationId: item.locationId ?? "unassigned", location,
        section: item.locationSection, sectionRank: sectionRank(item.locationId, item.locationSection), destination,
        pulled: Math.min(line.pullProgress?.pulledQuantity ?? 0, line.quantity),
        card: pullCardRow({ id: line.id, cardId: item.cardId, name: item.card.name, quantity: line.quantity,
          setCode: item.card.setCode, collectorNumber: item.card.collectorNumber, finish,
          card: { ...item.card, typeLine: item.card.typeLine ?? undefined, rarity: item.card.rarity ?? undefined },
          location, destination }),
      }];
    });
  });
  return { trades: summaries, rows };
}

export type TradePullRow = Awaited<ReturnType<typeof readTradePull>>["rows"][number];
