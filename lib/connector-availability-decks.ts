import { z } from "zod";
import { normalizeCardName } from "./card-face-name";
import { deckRowStock } from "./deck-committed-printings";
import { MemberInputError } from "./connector-input-error";
import { comparePullLocation, comparePullSection } from "./storage-layout";
import { activeTradeStatuses } from "./trade-browse";
import { groupLots, totals } from "./connector-availability-search";
import {
  cardIdentity, describeLot, id, page, paging, readAvailability, recentFields, recentlyAcquired,
  type AvailableLot, type Member, type Tx,
} from "./connector-availability-stock";

const deckFields = {
  deckId: id.optional(), folderId: id.optional(), leagueId: id.optional(),
  includeMaybeboard: z.boolean().optional(),
};
const scope = z.object(deckFields);
type DeckScope = z.infer<typeof scope>;
export const proxyReplacementsInput = z.object({
  ...paging, ...recentFields, deckId: deckFields.deckId, folderId: deckFields.folderId,
  priorityDeckIds: z.array(id).max(100).optional().describe("Allocate scarce copies to these decks first, in this order."),
  exactOnly: z.boolean().default(false),
}).strict();
export const unusedCardsInput = z.object({ ...paging, ...deckFields, spareOnly: z.boolean().default(false) }).strict();
export const crossDeckDemandInput = z.object({ ...paging, ...deckFields, releaseDeckId: id.optional() }).strict();

export type ReadProxies = (tx: Tx, ownerUserId: string, deckIds: string[]) => Promise<Map<string, number>>;

export async function readDeckDemand(tx: Tx, user: Member, options: DeckScope, readProxies: ReadProxies) {
  const lots = await readAvailability(tx, user, { leagueId: options.leagueId });
  const decks = await tx.deck.findMany({
    where: {
      ownerUserId: user.id, mainDeckId: null,
      commanderLeagueDeck: options.leagueId
        ? { leagueId: options.leagueId, member: { userId: user.id, active: true } } : null,
    },
    orderBy: { id: "asc" },
    select: {
      id: true, name: true, folderId: true,
      tradeBundles: { where: { trade: { status: { in: activeTradeStatuses } } }, take: 1, select: { id: true } },
      cards: {
        orderBy: [{ section: "asc" }, { id: "asc" }],
        select: { id: true, quantity: true, cardName: true, section: true, cardId: true, requestedFinish: true,
          oracleId: true, card: { select: { oracleId: true } } },
      },
    },
  });
  const selected = decks.filter(deck => (!options.deckId || deck.id === options.deckId) &&
    (!options.folderId || options.folderId === deck.folderId));
  if ((options.deckId || options.folderId) && !selected.length)
    throw new MemberInputError("Choose one of your own decks or folders in this pool.");
  const proxies = options.leagueId ? new Map<string, number>() : await readProxies(tx, user.id, decks.map(deck => deck.id));
  const committed = new Map<string, AvailableLot[]>();
  const identities = new Map<string, Set<string>>();
  for (const lot of lots) {
    const name = normalizeCardName(lot.card.name);
    const found = identities.get(name) ?? new Set<string>();
    found.add(lot.identity);
    identities.set(name, found);
    if (!lot.deckId) continue;
    const list = committed.get(lot.deckId) ?? [];
    list.push(lot);
    committed.set(lot.deckId, list);
  }
  const releasable = new Map<string, number>();
  const allNeeds = decks.flatMap(deck => {
    const cards = deck.cards.map(row => ({ ...row, oracleId: row.oracleId || row.card?.oracleId || null }));
    const { lots: assignments, plans } = deckRowStock(cards, committed.get(deck.id) ?? []);
    const counts = new Map(plans.map(plan => [plan.rowId, plan.committed]));
    const locked = deck.tradeBundles.length > 0;
    if (!locked && !options.leagueId) {
      for (const row of assignments.values()) for (const [lot, quantity] of row)
        releasable.set(lot, quantity + (releasable.get(lot) ?? 0));
    }
    return cards.filter(row => options.includeMaybeboard || row.section !== "MAYBEBOARD").map(row => {
      const physical = counts.get(row.id) ?? 0;
      // Legacy unresolved rows can still match a unique inventory name. Do
      // not guess between different Oracle identities with the same name.
      const byName = identities.get(normalizeCardName(row.cardName));
      const identity = !row.oracleId && byName?.size === 1
        ? [...byName][0] : cardIdentity(row.oracleId, row.cardName);
      const missing = Math.max(0, row.quantity - physical);
      const proxyCount = Math.min(missing, Math.max(0, proxies.get(row.id) ?? 0));
      return {
        deckId: deck.id, deckName: deck.name, deckCardId: row.id, cardId: row.cardId, name: row.cardName,
        identity, quantity: row.quantity, section: row.section,
        ...(row.requestedFinish ? {requestedFinish: row.requestedFinish} : {}),
        committed: physical, missing, proxies: proxyCount, unfilled: missing - proxyCount, locked,
      };
    });
  });
  const deckIds = new Set(selected.map(deck => deck.id));
  const needs = allNeeds.filter(need => deckIds.has(need.deckId));
  return { lots, needs, allNeeds, releasable, deckIds, decks };
}

export type DeckNeed = Awaited<ReturnType<typeof readDeckDemand>>["needs"][number];

function sum<T>(rows: T[], field: (row: T) => number) {
  return rows.reduce((total, row) => total + field(row), 0);
}

function requestedCopy(need: DeckNeed, lot: AvailableLot) {
  return lot.cardId === need.cardId && (!need.requestedFinish || lot.finish === need.requestedFinish);
}

// Give every row a chance at its requested printing before using substitutes.
// Explicit deck priority takes precedence over printing preferences.
export function planReplacements(needs: DeckNeed[], lots: AvailableLot[], priority: string[], exactOnly: boolean) {
  const rank = new Map(priority.map((id, index) => [id, index]));
  const groups = groupLots(lots);
  const left = new Map(lots.map(lot => [lot.id, lot.usable]));
  const plans = needs.filter(need => need.proxies > 0).map(need => ({
    need, remaining: need.proxies, picks: [] as { lot: AvailableLot; quantity: number; exact: boolean }[],
    priority: rank.get(need.deckId) ?? priority.length,
  })).sort((a, b) => a.priority - b.priority || a.need.deckId.localeCompare(b.need.deckId) ||
    a.need.deckCardId.localeCompare(b.need.deckCardId));
  for (const level of new Set(plans.map(plan => plan.priority))) {
    const tier = plans.filter(plan => plan.priority === level && !plan.need.locked);
    for (const exact of exactOnly ? [true] : [true, false]) for (const plan of tier) {
      for (const lot of groups.get(plan.need.identity) ?? []) {
        if (!plan.remaining) break;
        if (exact !== requestedCopy(plan.need, lot)) continue;
        const available = left.get(lot.id) ?? 0;
        const quantity = Math.min(available, plan.remaining);
        if (!quantity) continue;
        plan.picks.push({ lot, quantity, exact });
        plan.remaining -= quantity;
        left.set(lot.id, available - quantity);
      }
    }
  }
  return plans.map(({ need, remaining, picks }) => {
    const matching = groups.get(need.identity) ?? [];
    const eligible = matching.filter(lot => !exactOnly || requestedCopy(need, lot));
    const counts = totals(eligible);
    const allocated = need.proxies - remaining;
    const blocked = !remaining ? null : need.locked ? "Deck reserved for trade" :
      counts.usable > allocated ? "Competing proxy request" :
      counts.committed ? "Committed elsewhere" : counts.reserved ? "Reserved for trade" :
      exactOnly && matching.some(lot => lot.usable && lot.cardId === need.cardId) ? "Requested finish unavailable" :
      exactOnly && matching.some(lot => lot.usable) ? "Only alternate printings available" :
      counts.restricted ? "Restricted storage" : "Unavailable in this pool";
    return { ...need, allocated, remaining, blocked, picks };
  });
}

export async function findProxyReplacements(
  tx: Tx, user: Member, input: z.infer<typeof proxyReplacementsInput>, readProxies: ReadProxies,
) {
  const { needs, lots, deckIds } = await readDeckDemand(tx, user, input, readProxies);
  const priority = input.priorityDeckIds ?? [];
  if (priority.some(id => !deckIds.has(id)) || new Set(priority).size !== priority.length)
    throw new MemberInputError("Choose each priority deck once from the selected decks.");
  const eligible = await recentlyAcquired(tx, user, lots, input);
  const plans = planReplacements(needs, eligible, priority, input.exactOnly);
  const decks = new Map<string, { deckId: string; deckName: string; proxies: number; replaceable: number; remaining: number }>();
  for (const plan of plans) {
    const deck = decks.get(plan.deckId) ?? { deckId: plan.deckId, deckName: plan.deckName, proxies: 0, replaceable: 0, remaining: 0 };
    deck.proxies += plan.proxies;
    deck.replaceable += plan.allocated;
    deck.remaining += plan.remaining;
    decks.set(plan.deckId, deck);
  }
  const result = page(plans, input);
  const route = result.rows.flatMap(row => row.picks.map(({ lot, quantity, exact }) => ({
    ...describeLot(lot), sectionRank: lot.sectionRank, deckId: row.deckId, deckCardId: row.deckCardId,
    quantity, match: exact ? "exact" : "alternate",
  }))).sort((a, b) => comparePullLocation({ ...a, locationId: a.locationId ?? undefined },
    { ...b, locationId: b.locationId ?? undefined }) || comparePullSection(a, b) || a.inventoryItemId.localeCompare(b.inventoryItemId));
  return {
    ...result, rows: result.rows.map(({ picks, ...row }) => row), route, decks: [...decks.values()],
    policy: "Route covers this page. Deck totals cover all pages. No reservations or edits. Recheck and confirm physical replacements separately.",
  };
}

function demandGroups(rows: DeckNeed[]) {
  const groups = new Map<string, DeckNeed[]>();
  for (const row of rows) {
    const list = groups.get(row.identity) ?? [];
    list.push(row);
    groups.set(row.identity, list);
  }
  return groups;
}

// Reserve the requested printings first. Among other copies, consume the
// least expensive known stock first so value ranking describes actual lots.
export function spareStock(lots: AvailableLot[], needs: DeckNeed[]) {
  const ordered = [...lots].sort((a, b) =>
    (a.quote?.currency === "USD" ? a.quote.amount : Infinity) -
    (b.quote?.currency === "USD" ? b.quote.amount : Infinity) || a.id.localeCompare(b.id));
  const left = new Map(ordered.map(lot => [lot.id, lot.usable]));
  const missing = new Map(needs.map(need => [need.deckCardId, need.missing]));
  for (const exact of [true, false]) for (const need of needs) {
    for (const lot of ordered) {
      const remaining = missing.get(need.deckCardId)!;
      if (!remaining) break;
      if (exact && lot.cardId !== need.cardId) continue;
      const count = Math.min(remaining, left.get(lot.id)!);
      left.set(lot.id, left.get(lot.id)! - count);
      missing.set(need.deckCardId, remaining - count);
    }
  }
  const stacks = ordered.map(lot => {
    const spare = left.get(lot.id)!;
    const known = lot.quote?.currency === "USD" && lot.quote.observedAt;
    return {
      ...describeLot(lot), ...totals([lot]), spare, planned: lot.usable - spare,
      spareValueCents: known ? Math.round(lot.quote!.amount * 100) * spare : null,
    };
  });
  const counts = totals(lots);
  const planned = sum(stacks, stack => stack.planned);
  return {
    ...counts, unused: counts.usable, planned, spare: counts.usable - planned,
    knownSpareValueUsd: sum(stacks, stack => stack.spareValueCents ?? 0) / 100,
    unpricedSpare: sum(stacks, stack => stack.spareValueCents === null ? stack.spare : 0),
    stacks: stacks.slice(0, 20), omittedStacks: Math.max(0, stacks.length - 20),
  };
}

export async function findUnusedCards(
  tx: Tx, user: Member, input: z.infer<typeof unusedCardsInput>, readProxies: ReadProxies,
) {
  const { lots, needs, allNeeds } = await readDeckDemand(tx, user, input, readProxies);
  const selected = demandGroups(needs);
  const demand = demandGroups(allNeeds);
  const rows = [...groupLots(lots)].flatMap(([identity, items]) => {
    if ((input.deckId || input.folderId) && !selected.has(identity)) return [];
    const stock = spareStock(items, demand.get(identity) ?? []);
    if (input.spareOnly && !stock.spare) return [];
    return [{ identity, name: items[0].card.name, ...stock }];
  }).sort((a, b) => b.knownSpareValueUsd - a.knownSpareValueUsd || b.spare - a.spare || a.identity.localeCompare(b.identity));
  return {
    ...page(rows, input),
    knownSpareValueUsd: sum(rows, row => Math.round(row.knownSpareValueUsd * 100)) / 100,
    unpricedSpare: sum(rows, row => row.unpricedSpare),
    policy: "Unused means free before plans. Spare subtracts all deck needs in the pool, even when filtering by deck or folder. Only dated USD quotes contribute value.",
  };
}

export async function getCrossDeckDemand(
  tx: Tx, user: Member, input: z.infer<typeof crossDeckDemandInput>, readProxies: ReadProxies,
) {
  const { lots, needs, allNeeds, releasable, decks } = await readDeckDemand(tx, user, input, readProxies);
  const release = input.releaseDeckId && decks.find(deck => deck.id === input.releaseDeckId);
  if (input.releaseDeckId && (!release || input.leagueId || release.tradeBundles.length))
    throw new MemberInputError("Select an ordinary deck you own that is not reserved for trade.");
  const inventory = groupLots(lots);
  const demand = demandGroups(allNeeds);
  const selected = demandGroups(needs);
  const rows = [...selected].map(([identity, rows]) => {
    const items = inventory.get(identity) ?? [];
    const all = demand.get(identity)!;
    const counts = totals(items);
    const missing = sum(all, row => row.missing);
    const shortage = Math.max(0, missing - counts.usable);
    const released = release ? sum(items, item => item.deckId === release.id && item.active
      ? Math.max(0, (releasable.get(item.id) ?? 0) - item.reservedInDeck) : 0) : 0;
    const remaining = release ? all.filter(row => row.deckId !== release.id) : all;
    const afterMissing = sum(remaining, row => row.missing);
    const afterShortage = Math.max(0, afterMissing - counts.usable - released);
    const printings = [...groupLots(items, true)].map(([cardId, lots]) => ({
      cardId, setCode: lots[0].card.setCode, collectorNumber: lots[0].card.collectorNumber, ...totals(lots),
    }));
    return {
      identity, name: rows[0].name, ...counts, missing, shortage,
      proxies: sum(all, row => row.proxies), unfilled: sum(all, row => row.unfilled),
      planned: sum(all, row => row.quantity), otherDeckDemand: missing - sum(rows, row => row.missing),
      needs: rows, printings,
      simulation: release ? { released, remainingDemand: afterMissing, supply: counts.usable + released,
        shortage: afterShortage, helped: Math.max(0, afterMissing - counts.usable) - afterShortage,
        competingDecks: remaining.filter(row => row.missing > 0).map(row => row.deckId) } : null,
    };
  }).sort((a, b) => b.shortage - a.shortage || b.proxies - a.proxies || a.identity.localeCompare(b.identity));
  return {
    ...page(rows, input), shortage: sum(rows, row => row.shortage),
    simulation: release ? { releaseDeckId: release.id, released: sum(rows, row => row.simulation!.released),
      shortage: sum(rows, row => row.simulation!.shortage) } : null,
    policy: "A proxy remains real-card demand once. Totals include competing decks in the same pool. Simulated releases change no deck, stock or wish.",
  };
}
