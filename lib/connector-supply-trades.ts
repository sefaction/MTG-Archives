import { z } from "zod";
import { cardIdentity, id, page, paging, playablePaper, type Member, type Tx } from "./connector-availability-stock";
import { accepts, deckIds, options, priceFor, printingSelect, readSupply } from "./connector-supply-source";
import { buildPublicInventoryWhere } from "./public-collection";
import { publicWishlistCategories } from "./public-wishlist";
import { readWishlistMatches } from "./wishlist-matches";
import { bulkReservations } from "./inventory-reservations";
import { readActiveTransfers } from "./trade-wishlist-context";
import { ordinaryTradeStock } from "./trade-inventory";

export const tradeOpportunitiesInput = z.object({
  ...options, ...paging, deckIds: deckIds.optional(), partnerPlayerId: id.optional(), includeValues: z.boolean().default(true),
}).strict();

export async function findTradeOpportunities(tx: Tx, user: Member, input: z.infer<typeof tradeOpportunitiesInput>) {
  const supply = await readSupply(tx, user, input);
  const scope = { partnerPlayerId: input.partnerPlayerId };
  const want = await readWishlistMatches(tx, user.id, "want", scope);
  const have = await readWishlistMatches(tx, user.id, "have", scope);
  const transfers = await readActiveTransfers(tx, user.playerId);
  const unmet = supply.rows.filter(row => row.remaining && !row.blocked);
  const incomingMatches = new Map(want.map(match => [match.trade?.inventoryItemId, match]));
  // A grouped match only supplies a representative stack. It may have
  // already gone to a deck. Match the actual spare stacks and preserve the
  // site's English-only requirement for set completion.
  const setLabel = publicWishlistCategories.find(c => c.value === "sets")!.label;
  const outgoing = new Map<string, typeof have>();
  for (const match of have) {
    if (!match.trade?.memberPlayerId) continue;
    const key = match.trade.cardId + "/" + match.finish;
    const list = outgoing.get(key) ?? [];
    list.push(match);
    outgoing.set(key, list);
  }
  const spareIds = supply.lots.filter(lot => (supply.spare.get(lot.id) ?? 0) > 0 &&
    outgoing.has(lot.cardId + "/" + lot.finish.toLowerCase())).map(lot => lot.id);
  const oracleIds = [...new Set(unmet.flatMap(row => !row.exact && row.identity.startsWith("oracle:") ? [row.identity.slice(7)] : []))];
  // Supplement my permitted wishlist with my actual proxy and finish-specific
  // shortages. No query for a trading partner's private deck or settings.
  const items = await tx.inventoryItem.findMany({
    where: {
      ...ordinaryTradeStock, quantity: { gt: 0 },
      AND: [
        { OR: [{ locationId: null }, { location: { active: true, kind: "NORMAL", deckId: null } }] },
        { OR: [
          { currentOwnerId: user.playerId!, id: { in: spareIds } },
          { currentOwnerId: { not: user.playerId!, equals: input.partnerPlayerId },
            currentOwner: { active: true }, AND: [buildPublicInventoryWhere({})],
            OR: [
              { id: { in: want.flatMap(m => m.trade ? [m.trade.inventoryItemId] : []) } },
              { cardId: { in: unmet.flatMap(row => row.cardId ? [row.cardId] : []) } },
              { card: { oracleId: { in: oracleIds } } },
            ] },
        ] },
      ],
    },
    orderBy: { id: "asc" },
    select: {
      id: true, currentOwnerId: true, cardId: true, quantity: true, foilStatus: true, language: true, condition: true,
      location: { select: { ownerPlayerId: true } }, card: { select: printingSelect },
      currentOwner: { select: { displayName: true, users: { where: { isActive: true }, orderBy: { createdAt: "asc" },
        select: { publicDisplayName: true, publicInventoryHidePricing: true } } } },
    },
  });
  const held = await bulkReservations(tx, items.map(item => item.id));
  const available = new Map(items.filter(item => playablePaper(item.card) &&
    (!item.location || item.location.ownerPlayerId === item.currentOwnerId)).map(item => [item.id, item]));
  type Item = typeof items[number];
  const now = Date.now();
  function suggestion(item: Item, recipient: string, supplier: string, reasons: { label: string; quantity: number }[],
    available: number, proxyCopies = 0) {
    // Several visible reasons can be satisfied by the same physical copy.
    const need = Math.max(0, ...reasons.map(reason => reason.quantity));
    const active = transfers.filter(t => t.recipient === recipient && t.giver === supplier && t.cardId === item.cardId);
    const offered = active.reduce((sum, t) => sum + (t.status === "PROPOSED" ? t.quantity : 0), 0);
    const accepted = active.reduce((sum, t) => sum + (t.status === "PROPOSED" ? 0 : t.quantity), 0);
    const quantity = Math.min(999, available, item.quantity - (held.get(item.id) ?? 0), need - accepted - offered);
    if (quantity < 1) return null;
    const hidePrice = supplier !== user.playerId && item.currentOwner.users.some(u => u.publicInventoryHidePricing);
    const price = input.includeValues && !hidePrice
      ? priceFor(item.card, item.foilStatus, supply.preferred, input.maxPriceAgeDays, now) : null;
    const estimatedUsd = price?.status === "current" && price.quote ? Math.round(price.quote.amount * 100) * quantity / 100 : null;
    return {
      cardId: item.cardId, name: item.card.name, setCode: item.card.setCode, collectorNumber: item.card.collectorNumber,
      finish: item.foilStatus, condition: item.condition, language: item.language, inventoryItemId: item.id,
      reasons, quantity, replacesProxies: Math.min(proxyCopies, quantity),
      need, offered, accepted, remainingIfAllComplete: need - offered - accepted - quantity, price, estimatedUsd,
    };
  }
  type Suggestion = NonNullable<ReturnType<typeof suggestion>>;
  type Pair = { partnerPlayerId: string; partner: string; receive: Suggestion[]; give: Suggestion[] };
  const pairs = new Map<string, Pair>();
  function partner(id: string, label: string) {
    const p: Pair = pairs.get(id) ?? { partnerPlayerId: id, partner: label, receive: [], give: [] };
    pairs.set(id, p);
    return p;
  }
  const deckLabel = publicWishlistCategories.find(c => c.value === "decks")!.label;
  for (const item of available.values()) {
    if (item.currentOwnerId === user.playerId || (input.finish && input.finish !== item.foilStatus)) continue;
    const matching = incomingMatches.get(item.id);
    const reasons = (matching?.reasons ?? []).filter(reason => reason.label !== deckLabel);
    const identity = cardIdentity(item.card.oracleId, item.card.name);
    const rows = unmet.filter(row => row.identity === identity && accepts(row, item.cardId, item.foilStatus));
    if (rows.length) reasons.push({ label: deckLabel, quantity: rows.reduce((sum, row) => sum + row.remaining, 0) });
    const incoming = suggestion(item, user.playerId!, item.currentOwnerId, reasons, item.quantity,
      rows.reduce((sum, row) => sum + row.proxyShortage, 0));
    if (incoming) partner(item.currentOwnerId, item.currentOwner.users[0]?.publicDisplayName ||
      item.currentOwner.displayName).receive.push(incoming);
  }
  for (const item of available.values()) {
    if (item.currentOwnerId !== user.playerId) continue;
    for (const match of outgoing.get(item.cardId + "/" + item.foilStatus.toLowerCase()) ?? []) {
      const partnerId = match.trade!.memberPlayerId!;
      const reasons = match.reasons.filter(r => r.label !== setLabel || item.language.toLowerCase() === "en");
      const line = suggestion(item, partnerId, item.currentOwnerId, reasons,
        Math.min(match.available, supply.spare.get(item.id) ?? 0));
      if (line) partner(partnerId, match.member).give.push(line);
    }
  }
  const rank = (a: Suggestion, b: Suggestion) => b.replacesProxies - a.replacesProxies || b.quantity - a.quantity ||
    a.inventoryItemId.localeCompare(b.inventoryItemId);
  const proposals = [...pairs.values()].map(pair => {
    const offers = pair.give.sort(rank);
    const distinct = (a: Suggestion, b: Suggestion) => a.cardId !== b.cardId || a.finish !== b.finish;
    const receive = pair.receive.sort(rank).find(incoming => offers.some(out => distinct(out, incoming))) ??
      pair.receive[0] ?? null;
    const give = offers.find(out => !receive || distinct(out, receive)) ?? null;
    const mutual = Boolean(receive && give);
    const differenceUsd = receive?.estimatedUsd != null && give?.estimatedUsd != null
      ? Math.round(100 * Math.abs(receive.estimatedUsd - give.estimatedUsd)) / 100 : null;
    const line = (item: Suggestion) => ({ inventoryItemId: item.inventoryItemId, quantity: item.quantity });
    const preview = receive && give ? { kind: "propose_trade" as const, receiverPlayerId: pair.partnerPlayerId,
      offeredLines: [line(give)], requestedLines: [line(receive)] } : null;
    return { partner: pair.partner, partnerPlayerId: pair.partnerPlayerId, mutual, receive, give, differenceUsd, preview };
  }).sort((a, b) => Number(b.mutual) - Number(a.mutual) ||
    (b.receive?.replacesProxies ?? 0) - (a.receive?.replacesProxies ?? 0) ||
    ((b.give?.quantity ?? 0) + (b.receive?.quantity ?? 0)) - ((a.give?.quantity ?? 0) + (a.receive?.quantity ?? 0)) ||
    (a.differenceUsd ?? Infinity) - (b.differenceUsd ?? Infinity) || a.partnerPlayerId.localeCompare(b.partnerPlayerId));
  return {
    ...page(proposals, input),
    currentTransfers: transfers.filter(t => !input.partnerPlayerId || t.giver === input.partnerPlayerId || t.recipient === input.partnerPlayerId)
      .map(({ tradeId, cardId, quantity, status }) => ({ tradeId, cardId, quantity, status })),
    assumptions: "One option per partner. Alternatives may use the same copies. Match shared wishes and direct requests only. Pending and accepted quantities with the same partner are compared by printing. Verify their finish. No contact, consent or reservation is implied.",
    nextStep: "Only on request, pass a chosen preview as change to preview_member_change for a fresh stock check. Display the exact terms and wait for explicit confirmation before confirm_member_change.",
  };
}
