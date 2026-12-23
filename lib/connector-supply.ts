import { z } from "zod";
import { page, paging, type Member, type Tx } from "./connector-availability-stock";
import { MemberInputError } from "./connector-input-error";
import { cents, deckIds, options, purchaseRows, readSupply, type Purchase } from "./connector-supply-source";
export { findTradeOpportunities, tradeOpportunitiesInput } from "./connector-supply-trades";

const scope = { ...options, deckIds, budgetUsd: z.number().finite().nonnegative().max(1_000_000).multipleOf(0.01).optional() };
export const purchasePrioritiesInput = z.object({ ...scope, limit: z.number().int().min(1).max(100).default(5) }).strict();
export const acquisitionCostInput = z.object({ ...scope, ...paging }).strict();

type Cost = Pick<Purchase, "deckId" | "deckCardId" | "name" | "priority" | "quantity" | "unitUsd" | "proxies">;
type Deck = { deckId: string; name: string; budgetUsd: number | null };
const quantity = (rows: Cost[]) => rows.reduce((sum, row) => sum + row.quantity, 0);

export function costs(rows: Cost[], budgetUsd: number | null) {
  const total = rows.reduce((sum, row) => sum + (row.unitUsd === null ? 0 : cents(row.unitUsd) * row.quantity), 0);
  if (!Number.isSafeInteger(total)) throw new MemberInputError("Choose fewer decks for this estimate.");
  const unknown = quantity(rows.filter(row => row.unitUsd === null));
  return { quantity: quantity(rows), unknown, knownCostUsd: total / 100, completeCostUsd: unknown ? null : total / 100,
    budgetUsd, knownOverBudgetUsd: budgetUsd === null ? null : Math.max(0, total - cents(budgetUsd)) / 100 };
}

// With a fixed per-row quote, the cheapest first copy per deck maximizes the
// number of distinct decks helped. Then spend any balance on the cheapest
// remaining copies. A purchase has exactly one beneficiary in either scenario.
export function proposePurchases<T extends Cost>(rows: T[], decks: Deck[], budgetUsd: number | null,
  limit: number, spread: boolean) {
  const open = rows.filter(row => row.unitUsd !== null).map(row => ({ row, left: row.quantity, price: cents(row.unitUsd!) }));
  const remaining = new Map(decks.map(deck => [deck.deckId, quantity(rows.filter(row => row.deckId === deck.deckId))]));
  const budgets = new Map(decks.map(deck => [deck.deckId, deck.budgetUsd === null ? Infinity : cents(deck.budgetUsd)]));
  const helped = new Set<string>();
  const cap = budgetUsd === null ? Infinity : cents(budgetUsd);
  let spent = 0, shortage = quantity(rows);
  const proposals = [];
  for (let i = 0; i < limit; i++) {
    const choices = open.filter(c => c.left && spent + c.price <= cap && c.price <= budgets.get(c.row.deckId)!);
    choices.sort((a, b) => (spread ? Number(helped.has(a.row.deckId)) - Number(helped.has(b.row.deckId)) : 0) ||
      a.price - b.price || a.row.priority - b.row.priority || a.row.deckCardId.localeCompare(b.row.deckCardId));
    const next = choices[0];
    if (!next) break;
    const { row, price } = next;
    const firstForDeck = !helped.has(row.deckId);
    helped.add(row.deckId);
    budgets.set(row.deckId, budgets.get(row.deckId)! - price);
    remaining.set(row.deckId, remaining.get(row.deckId)! - 1);
    spent += price;
    next.left--;
    proposals.push({ ...row, quantity: 1, firstForDeck, replacesProxy: next.left < row.proxies,
      remainingForRow: next.left, remainingForDeck: remaining.get(row.deckId), remainingOverall: --shortage,
      spentUsd: spent / 100, budgetLeftUsd: budgetUsd === null ? null : (cap - spent) / 100 });
  }
  return { proposals, decksHelped: helped.size, spentUsd: spent / 100, remaining: shortage };
}

async function analyze(tx: Tx, user: Member, input: z.infer<typeof purchasePrioritiesInput>) {
  const supply = await readSupply(tx, user, input);
  const rows = await purchaseRows(tx, supply, input.maxPriceAgeDays);
  const budget = input.budgetUsd ?? null;
  const totals = {
    currency: "USD", preferredProvider: supply.preferred ?? "scryfall", maxPriceAgeDays: input.maxPriceAgeDays,
    combined: costs(rows, budget),
    decks: supply.decks.map(deck => {
      const needs = supply.rows.filter(row => row.deckId === deck.deckId);
      return { deckId: deck.deckId, name: deck.name,
        allocatedFromStock: needs.reduce((sum, row) => sum + row.missing - row.remaining, 0),
        proxyShortage: needs.reduce((sum, row) => sum + row.proxyShortage, 0),
        ...costs(rows.filter(row => row.deckId === deck.deckId), deck.budgetUsd) };
    }),
    assumptions: "Personal decks in the supplied priority order, excluding maybeboards. Each usable copy is assigned once. Shortages include proxy replacements. Choose the lowest fresh supported USD quote per remaining copy, excluding shipping and tax. Unquoted or blocked copies remain outstanding.",
    wishlistStep: "Review selected printings with list_manual_wishes. Only on request, use set_manual_wish with the reviewed total desired quantity. No orders or wishlist changes were made.",
  };
  return { totals, rows, decks: supply.decks, budget };
}

export async function getDeckAcquisitionCost(tx: Tx, user: Member, input: z.infer<typeof acquisitionCostInput>) {
  const { totals, rows } = await analyze(tx, user, input);
  return { ...totals, ...page(rows, input) };
}

export async function findPurchasePriorities(tx: Tx, user: Member, input: z.infer<typeof purchasePrioritiesInput>) {
  const { totals, rows, decks, budget } = await analyze(tx, user, input);
  const unknown = rows.filter(row => row.unitUsd === null);
  return {
    ...totals, unknownRows: unknown.length, unknownExamples: unknown.slice(0, input.limit),
    comparison: "Compare these alternatives separately. Cheapest buys the most fresh-priced copies for the budget. Maximum coverage helps as many distinct decks as possible first. Each step fills one outstanding physical slot.",
    cheapest: proposePurchases(rows, decks, budget, input.limit, false),
    maximumCoverage: proposePurchases(rows, decks, budget, input.limit, true),
  };
}
