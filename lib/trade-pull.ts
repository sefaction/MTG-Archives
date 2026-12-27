import { InventoryLocationKind, TradeLineSide, TradeStatus, type Prisma, type PrismaClient } from "@prisma/client";
import { buildLocationPathMap } from "./inventory-locations";
import { pullCardRow } from "./pull-card-row";
import { pullSectionRanks } from "./storage-layout";
import { loadPutBackPlaces, putBackReasonText, recommendPutBack, reservePutBack, type Place } from "./trade-put-back";

/** Accepted trades whose cards still have to change hands. */
export const PULLABLE_TRADE_STATUSES: TradeStatus[] = [TradeStatus.ACCEPTED_PENDING_EXCHANGE, TradeStatus.PARTIALLY_COMMITTED];
/** Trades that ended without an exchange: copies pulled for them go back. */
export const ENDED_TRADE_STATUSES: TradeStatus[] = [TradeStatus.DECLINED, TradeStatus.CANCELLED, TradeStatus.CANCELED];

type Viewer = { id: string; playerId: string | null };

export type TradePullTrade = { id: string; partner: string; status: TradeStatus; committed: boolean; decks: string[] };

/** The viewer's own side of a trade: the copies they give. */
export function viewerSide(trade: { proposerPlayerId: string; receiverPlayerId: string }, playerId: string) {
  return trade.proposerPlayerId === playerId ? TradeLineSide.PROPOSER
    : trade.receiverPlayerId === playerId ? TradeLineSide.RECEIVER : null;
}


// Compute the full plan before paging so earlier rows consume capacity on
// every page. Stable item and line order also keeps the site and ChatGPT in sync.
export async function readTradeHolding(db: Prisma.TransactionClient, playerId: string, planReturns = true) {
  const locations = await db.inventoryLocation.findMany({ where: { ownerPlayerId: playerId } });
  const outgoing = locations.filter(location => location.kind === InventoryLocationKind.TRADE_OUTGOING).map(location => location.id);
  const heldItems = outgoing.length ? await db.inventoryItem.findMany({ where: { currentOwnerId: playerId, quantity: { gt: 0 }, locationId: { in: outgoing } },
    orderBy: { id: "asc" },
    include: { card: { select: { name: true, setCode: true, collectorNumber: true } },
      tradeLines: { where: { deckBundleId: null }, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      include: { pullProgress: true, trade: { select: { id: true, status: true, proposerPlayerId: true, receiverPlayerId: true,
        proposerPlayer: { select: { displayName: true } }, receiverPlayer: { select: { displayName: true } } } } } } } }) : [];
  const heldIds = new Set(heldItems.map(item => item.id));
  const paths = buildLocationPathMap(locations);
  // Held copies whose trade ended without an exchange: they need putting back.
  // Each gets a recommended spot; earlier rows' copies count against later rows' room.
  const endedLines = !planReturns ? [] : heldItems.flatMap(item => {
    const line = item.tradeLines.find(candidate => ENDED_TRADE_STATUSES.includes(candidate.trade.status)
      && viewerSide(candidate.trade, playerId) === candidate.side);
    if (!line || item.tradeLines.some(candidate => PULLABLE_TRADE_STATUSES.includes(candidate.trade.status))) return [];
    return [{ item, line }];
  });
  const places: Map<string, Place> = endedLines.length ? await loadPutBackPlaces(db, playerId) : new Map();
  const ended = endedLines.map(({ item, line }) => {
    const partner = line.side === TradeLineSide.PROPOSER ? line.trade.receiverPlayer.displayName : line.trade.proposerPlayer.displayName;
    const originId = line.pullProgress?.originLocationId;
    const origin = originId ? [paths.get(originId) ?? "Unknown location", line.pullProgress?.originSection].filter(Boolean).join(" / ") : "Unassigned";
    const spot = recommendPutBack(places, { locationId: originId ?? null, section: line.pullProgress?.originSection ?? null }, item.quantity);
    reservePutBack(places, spot, item.quantity);
    return { id: line.id, cardId: item.cardId, name: item.card.name, quantity: item.quantity, partner, origin, spot, why: putBackReasonText(spot),
      printing: `${item.card.setCode.toUpperCase()} #${item.card.collectorNumber}` };
  });
  return { locations, heldIds, paths, ended, places };
}

/**
 * The cards the viewer must pull for one accepted trade, or for all of them,
 * in storage order. Whole decks are listed by name: grab the deck box.
 * A pulled line's copies sit in Trade outgoing (#1401); the row keeps its
 * original spot so the list does not reshuffle. `ended` lists copies still
 * held for trades that were declined or cancelled, to put back.
 */
export async function readTradePull(db: PrismaClient, viewer: Viewer, tradeId?: string) {
  if (!viewer.playerId) return { trades: [], rows: [], ended: [], putBackLocations: [] };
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
  const { locations, heldIds, paths, ended, places } = await readTradeHolding(db, playerId, !tradeId);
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
      const held = heldIds.has(item.id);
      const spot = held ? { locationId: line.pullProgress?.originLocationId ?? null, section: line.pullProgress?.originSection ?? null }
        : { locationId: item.locationId, section: item.locationSection };
      const location = spot.locationId ? paths.get(spot.locationId) ?? "Unknown location" : "Unassigned";
      const destination = held ? `In Trade outgoing for ${partner}` : `Trade with ${partner}`;
      return [{
        id: line.id, itemId: item.id, tradeId: trade.id, name: item.card.name, quantity: line.quantity,
        printing: `${item.card.setCode.toUpperCase()} #${item.card.collectorNumber}`, finish,
        language: item.language, condition: item.condition, locationId: spot.locationId ?? "unassigned", location,
        section: spot.section, sectionRank: sectionRank(spot.locationId, spot.section), destination,
        pulled: held ? line.quantity : 0,
        card: pullCardRow({ id: line.id, cardId: item.cardId, name: item.card.name, quantity: line.quantity,
          setCode: item.card.setCode, collectorNumber: item.card.collectorNumber, finish,
          card: { ...item.card, typeLine: item.card.typeLine ?? undefined, rarity: item.card.rarity ?? undefined },
          location, destination }),
      }];
    });
  });
  // Places a member may choose instead: legal ordinary locations, in storage order.
  const putBackLocations = [...places.values()].filter(place => place.legal)
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))
    .map(place => ({ id: place.id, label: place.label, sections: place.sections.map(section => section.name) }));
  return { trades: summaries, rows, ended, putBackLocations };
}

export type TradePullEnded = Awaited<ReturnType<typeof readTradePull>>["ended"][number];

export type TradePullRow = Awaited<ReturnType<typeof readTradePull>>["rows"][number];
export type TradePutBackLocation = Awaited<ReturnType<typeof readTradePull>>["putBackLocations"][number];
