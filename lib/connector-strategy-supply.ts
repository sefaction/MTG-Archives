import { z } from "zod";
import { type AvailableLot, type Member, type Tx, id } from "./connector-availability-stock";
import { MemberInputError } from "./connector-input-error";
import { type Card, type Row, cardSelect } from "./connector-strategy-data";
import { selectInventoryCardPrice } from "./inventory-price";
import { readWishlistMatches } from "./wishlist-matches";

export const supplyFields = {
  mode: z.enum(["owned", "budget", "trade", "functional", "upgrade"]).default("functional"),
  budgetUsd: z.number().finite().nonnegative().max(1_000_000).optional(),
  includeUnowned: z.boolean().default(false).describe("Allow unowned catalog suggestions from candidateCardIds only."),
  candidateCardIds: z.array(id).min(1).max(100).optional()
    .describe("Limit the search to these catalog printing IDs."),
};
const schema = z.object(supplyFields);
export type Option = {
  card: Card;
  source: "owned" | "trade" | "catalog";
  usable: number;
  finish: string;
  quote: AvailableLot["quote"];
  location?: string;
  section?: string | null;
  member?: string;
  inventoryPath?: string;
};

export function usd(option: Option) {
  return option.quote?.currency === "USD" ? option.quote.amount : Infinity;
}

// One source per printing. Suggestions consume one copy. Never combine prices
// or available counts from different finishes, lots or trade partners.
export async function choices(
  tx: Tx, user: Member, lots: AvailableLot[], input: z.infer<typeof schema>, ownedOnly: boolean,
) {
  const selected = input.candidateCardIds && new Set(input.candidateCardIds);
  const options = new Map<string, Option>();
  const add = (option: Option) => {
    const current = options.get(option.card.id);
    if (!current || usd(option) < usd(current) || (usd(option) === usd(current) && option.usable > current.usable))
      options.set(option.card.id, option);
  };
  if (input.mode !== "trade") {
    for (const lot of lots) if (lot.usable && (!selected || selected.has(lot.cardId))) {
      add({ card: lot.card, source: "owned", usable: lot.usable, location: lot.location, section: lot.section,
        quote: lot.quote, finish: lot.finish });
    }
  }
  if (ownedOnly || input.mode === "owned" || input.mode !== "trade" && !input.includeUnowned) return [...options.values()];
  const matches = input.mode === "trade" ? await readWishlistMatches(tx, user.id, "want") : [];
  const ids = input.mode === "trade" ? [...new Set(matches.flatMap(row =>
    row.trade && (!selected || selected.has(row.trade.cardId)) ? [row.trade.cardId] : []))] :
    [...(selected ?? [])].filter(id => !options.has(id));
  if (!ids.length) return [...options.values()];
  const owner = await tx.user.findUnique({ where: { id: user.id, isActive: true }, select: { preferredPriceProvider: true } });
  if (!owner) throw new MemberInputError("Account unavailable.");
  const provider = owner.preferredPriceProvider;
  const trades = new Map<string, typeof matches>();
  for (const match of matches) {
    if (!match.trade) continue;
    const group = trades.get(match.trade.cardId) ?? [];
    group.push(match);
    trades.set(match.trade.cardId, group);
  }
  for (let offset = 0; offset < ids.length; offset += 1000) {
    const cards = await tx.card.findMany({
      where: { id: { in: ids.slice(offset, offset + 1000) } }, orderBy: { id: "asc" },
      select: { ...cardSelect, prices: true, priceLastFetchedAt: true },
    });
    for (const { prices, priceLastFetchedAt, ...card } of cards) {
      function quote(finish: string) {
        const price = selectInventoryCardPrice(prices, finish, provider);
        if (!price || price.amount < 0) return null;
        const date = price.observedDate.getTime() > 0 ? price.observedDate : price.source === "scryfall" ? priceLastFetchedAt : null;
        return { amount: price.amount, currency: price.currency, provider: price.provider, observedAt: date?.toISOString() ?? null };
      }
      if (input.mode === "trade") {
        for (const match of trades.get(card.id) ?? []) {
          const finish = match.finish.toUpperCase();
          add({ card, finish, quote: quote(finish), source: "trade", usable: match.available,
            member: match.member, inventoryPath: match.inventoryPath });
        }
      } else add({ card, finish: "NONFOIL", quote: quote("NONFOIL"), source: "catalog", usable: 0 });
    }
  }
  return [...options.values()];
}

// The saved deck-plan budget covers all planned rows at their requested
// finish. A per-call cap can independently limit just the additions.
export async function planBudget(tx: Tx, rows: Row[], cap: number | null) {
  if (cap === null) return null;
  const ids = [...new Set(rows.flatMap(row => row.cardId ? [row.cardId] : []))];
  const prices = new Map<string, unknown>();
  for (let start = 0; start < ids.length; start += 1000) {
    const cards = await tx.card.findMany({
      where: { id: { in: ids.slice(start, start + 1000) } }, select: { id: true, prices: true },
    });
    for (const card of cards) prices.set(card.id, card.prices);
  }
  const units = new Map<string, number>();
  let known = 0, unknown = 0;
  for (const row of rows) {
    const price = selectInventoryCardPrice(prices.get(row.cardId ?? ""), row.requestedFinish);
    if (price?.currency === "USD" && price.amount >= 0) {
      units.set(row.id, price.amount);
      known += price.amount * row.quantity;
    } else unknown += row.quantity;
  }
  return {
    cap, knownUsd: Math.round(known * 1e6) / 1e6, unknownCopies: unknown,
    permits(row: Row, price: number) {
      const remainingUnknown = unknown - Number(!units.has(row.id));
      return !remainingUnknown && Math.round((known - (units.get(row.id) ?? 0) + price) * 1e6) <= cap * 1e6;
    },
  };
}
