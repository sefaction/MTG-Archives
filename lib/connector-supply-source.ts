import type { FoilStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { readDeckDemand, type DeckNeed } from "./connector-availability";
import { id, playablePaper, type Member, type Tx } from "./connector-availability-stock";
import { readDeckProxies, readDeckSettings } from "./connector-deck-settings";
import { MemberInputError } from "./connector-input-error";
import { selectInventoryCardPrice } from "./inventory-price";

const finishes = ["NONFOIL", "FOIL", "ETCHED"] as const;
export const deckIds = z.array(id).min(1).max(50).refine(ids => new Set(ids).size === ids.length, "Select each deck once.");
export const options = {
  exactOnly: z.boolean().default(false),
  finish: z.enum(finishes).optional(),
  maxPriceAgeDays: z.number().int().min(1).max(365).default(30),
};
type Options = z.infer<z.ZodObject<typeof options>> & { deckIds?: string[] };

export const printingSelect = {
  id: true, name: true, oracleId: true, lang: true, setCode: true, collectorNumber: true, layout: true,
  typeLine: true, games: true, digital: true, oversized: true, finishes: true, foil: true, nonfoil: true,
  prices: true, priceLastFetchedAt: true,
} as const;
type Printing = Prisma.CardGetPayload<{ select: typeof printingSelect }>;
type Settings = Awaited<ReturnType<typeof readDeckSettings>>;
export const cents = (value: number) => Math.round(value * 100);

export function priceFor(card: Pick<Printing, "prices" | "priceLastFetchedAt">, finish: FoilStatus,
  preferred: string | null, days: number, now: number) {
  const price = selectInventoryCardPrice(card.prices, finish, preferred);
  if (!price || price.amount < 0 || !Number.isSafeInteger(cents(price.amount))) return { status: "missing" as const, quote: null };
  const observed = price.source === "scryfall" ? card.priceLastFetchedAt : price.observedDate;
  const timestamp = observed?.getTime() ?? 0;
  const dated = Number.isFinite(timestamp) && timestamp > 0 && timestamp <= now;
  const status = !dated ? "undated" : now - timestamp > days * 86_400_000 ? "stale" :
    price.currency !== "USD" ? "other_currency" : "current";
  return { status, quote: { provider: price.provider, source: price.source, currency: price.currency,
    amount: price.amount, observedAt: dated ? new Date(timestamp).toISOString() : null } };
}

function availableFinish(card: Printing, finish: FoilStatus) {
  if (Array.isArray(card.finishes) && card.finishes.length) return card.finishes.includes(finish.toLowerCase());
  if (finish === "NONFOIL") return card.nonfoil !== false;
  if (finish === "FOIL") return card.foil !== false;
  return true;
}

type Row = DeckNeed & {
  priority: number; finish: FoilStatus | null; exact: boolean; excluded: Set<string>;
  remaining: number; proxyShortage: number; blocked: string | null;
};
export function accepts(row: Pick<Row, "finish" | "exact" | "excluded" | "cardId">, cardId: string, finish: FoilStatus) {
  return (!row.finish || row.finish === finish) && (!row.exact || cardId === row.cardId) && !row.excluded.has(cardId);
}

export async function readSupply(tx: Tx, user: Member, input: Options) {
  // readDeckDemand reconciles committed copies and calls readAvailability for
  // the owner's non-season pool. Its usable count already deducts reservations.
  const { decks, needs, lots } = await readDeckDemand(tx, user, {}, readDeckProxies);
  const records = new Map(decks.map(deck => [deck.id, deck]));
  const chosen = input.deckIds ?? decks.map(deck => deck.id);
  if (chosen.some(id => !records.has(id))) throw new MemberInputError("Choose your own personal decks.");
  const preferred = (await tx.user.findUniqueOrThrow({ where: { id: user.id },
    select: { preferredPriceProvider: true } })).preferredPriceProvider;
  const settings = new Map<string, Settings>();
  for (const id of chosen) settings.set(id, await readDeckSettings(tx, user.id, id));
  const requests = await tx.deckCard.findMany({ where: { deck: { ownerUserId: user.id, commanderLeagueDeck: null, mainDeckId: null },
    requestedFinish: { not: null } }, select: { id: true, requestedFinish: true } });
  const finishById = new Map(requests.map(r => [r.id, r.requestedFinish]));
  const rank = new Map(chosen.map((id, i) => [id, i]));
  const rows: Row[] = needs.filter(need => need.missing > 0).map(need => {
    const prefs = settings.get(need.deckId);
    const requested = finishById.get(need.deckCardId);
    const conflict = prefs && requested && input.finish && requested !== input.finish;
    return {
      ...need, priority: rank.get(need.deckId) ?? chosen.length,
      finish: requested ?? (prefs ? input.finish : undefined) ?? null,
      exact: Boolean((prefs && input.exactOnly) || prefs?.lockedRowIds.includes(need.deckCardId) || !need.identity.startsWith("oracle:")),
      excluded: new Set(prefs?.excludedCardIds), remaining: need.missing, proxyShortage: need.proxies,
      blocked: need.locked ? "Deck reserved for trade" : conflict ? "Requested finishes conflict" :
        prefs?.ownedOnly ? "Owned copies only" : null,
    };
  });
  rows.sort((a, b) => a.priority - b.priority || Number(b.exact) - Number(a.exact) ||
    Number(!!b.finish) - Number(!!a.finish) || a.deckCardId.localeCompare(b.deckCardId));
  const spare = new Map(lots.map(lot => [lot.id, lot.usable]));
  const byIdentity = new Map<string, typeof lots>();
  for (const lot of lots) {
    if (!lot.usable) continue;
    const group = byIdentity.get(lot.identity) ?? [];
    group.push(lot);
    byIdentity.set(lot.identity, group);
  }
  // Spend each owned copy once. Protect other deck needs from being offered
  // in a trade after distributing stock to the selected decks in priority order.
  for (const row of rows) {
    if (row.locked) continue;
    const candidates = byIdentity.get(row.identity) ?? [];
    for (const exact of [true, false]) for (const lot of candidates) {
      if (!row.remaining) break;
      if ((lot.cardId === row.cardId) !== exact || !accepts(row, lot.cardId, lot.finish)) continue;
      const available = spare.get(lot.id) ?? 0;
      const take = Math.min(row.remaining, available);
      spare.set(lot.id, available - take);
      row.remaining -= take;
      row.proxyShortage = Math.min(row.remaining, row.proxies);
    }
  }
  return { rows: rows.filter(row => settings.has(row.deckId)), spare, preferred, lots,
    decks: chosen.map(id => ({ deckId: id, name: records.get(id)!.name, budgetUsd: settings.get(id)!.budgetUsd })) };
}
export type Supply = Awaited<ReturnType<typeof readSupply>>;

export async function purchaseRows(tx: Tx, supply: Supply, days: number) {
  const pending = supply.rows.filter(row => row.remaining > 0);
  const oracles = [...new Set(pending.flatMap(row => row.identity.startsWith("oracle:") && !row.exact ? [row.identity.slice(7)] : []))];
  const ids = [...new Set(pending.flatMap(row => row.cardId ? [row.cardId] : []))];
  const catalog = await tx.card.findMany({
    where: { OR: [{ id: { in: ids } }, { oracleId: { in: oracles } }] },
    select: printingSelect, orderBy: { id: "asc" },
  });
  const byId = new Map<string, Printing>(), byOracle = new Map<string, Printing[]>();
  for (const card of catalog) {
    if (!playablePaper(card)) continue;
    byId.set(card.id, card);
    if (card.oracleId) {
      const group = byOracle.get(card.oracleId) ?? [];
      group.push(card);
      byOracle.set(card.oracleId, group);
    }
  }
  const now = Date.now();
  return pending.map(row => {
    const original = row.cardId ? byId.get(row.cardId) : null;
    const choices = row.exact ? (original ? [original] : []) : byOracle.get(row.identity.slice(7)) ?? [];
    const options = choices.flatMap(card => finishes.flatMap(finish => {
      if (!accepts(row, card.id, finish) || !availableFinish(card, finish)) return [];
      const price = priceFor(card, finish, supply.preferred, days, now);
      return [{ cardId: card.id, setCode: card.setCode, collectorNumber: card.collectorNumber, language: card.lang,
        finish, ...price, unitUsd: price.status === "current" && price.quote ? cents(price.quote.amount) / 100 : null }];
    }));
    options.sort((a, b) => Number(a.unitUsd === null) - Number(b.unitUsd === null) ||
      (a.unitUsd ?? 0) - (b.unitUsd ?? 0) || Number(!a.quote) - Number(!b.quote) ||
      Number(b.cardId === row.cardId) - Number(a.cardId === row.cardId));
    const choice = row.blocked ? null : options[0] ?? null;
    return {
      deckId: row.deckId, deckCardId: row.deckCardId, priority: row.priority, name: row.name,
      requestedCardId: row.cardId, requestedFinish: row.finish, exactOnly: row.exact,
      quantity: row.remaining, proxies: row.proxyShortage, ownedAllocated: row.missing - row.remaining,
      choice, blocked: row.blocked ?? (choice ? null : "No eligible catalog printing and finish"),
      unitUsd: choice?.unitUsd ?? null,
    };
  });
}
export type Purchase = Awaited<ReturnType<typeof purchaseRows>>[number];
