import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { MemberInputError } from "./connector-input-error";
import { deckRowStock } from "./deck-committed-printings";
import { lockWritableDeck } from "./deck-write-fence";

type Tx = Prisma.TransactionClient;
const id = z.string().min(1).max(200);
const labels = z.array(z.string().trim().min(1).max(160)).max(20);
const selection = z.array(id).max(250).refine(rows => new Set(rows).size === rows.length, "Select each card once.");
export const deckPreferences = z.object({
  goals: labels.default([]),
  targetBracket: z.number().int().min(1).max(5).nullable().default(null),
  budgetUsd: z.number().finite().nonnegative().max(1000000).nullable().default(null),
  ownedOnly: z.boolean().default(false),
  allowProxies: z.boolean().default(true),
  excludedCardIds: selection.default([]),
  excludedStrategies: labels.default([]),
  lockedRowIds: selection.default([]),
}).strict();
export const preferencesChange = z.object({
  kind: z.literal("set_deck_preferences"), deckId: id, patch: deckPreferences.partial(),
}).strict();
export const proxyChange = z.object({
  kind: z.literal("set_deck_proxy"), deckId: id, deckCardId: id, quantity: z.number().int().nonnegative().max(9999),
}).strict();
export const proxyQuery = z.object({deckId: id, afterId: id.optional(), limit: z.number().int().positive().max(100).default(50)});
type Change = z.infer<typeof preferencesChange> | z.infer<typeof proxyChange>;

async function owned(tx: Tx, ownerUserId: string, deckId: string) {
  const deck = await tx.deck.findFirst({
    where: {id: deckId, ownerUserId, commanderLeagueDeck: null, mainDeckId: null},
    select: {id: true, name: true, ownerUser: {select: {playerId: true}}},
  });
  if (!deck) throw new MemberInputError("Choose your own non-league deck.");
  return deck;
}

export async function readDeckSettings(tx: Tx, ownerUserId: string, deckId: string) {
  await owned(tx, ownerUserId, deckId);
  const record = await tx.deckOwnerSettings.findUnique({where: {ownerUserId_deckId: {ownerUserId, deckId}}});
  const settings = deckPreferences.parse(record?.preferences ?? {});
  if (settings.lockedRowIds.length) {
    const live = await tx.deckCard.findMany({where: {deckId, id: {in: settings.lockedRowIds}}, select: {id: true}});
    const ids = new Set(live.map(row => row.id));
    settings.lockedRowIds = settings.lockedRowIds.filter(row => ids.has(row));
  }
  return settings;
}

export function proxyBalance(planned: number, committed: number, recorded: number) {
  const realNeeded = Math.max(0, planned - committed);
  const proxies = Math.min(realNeeded, recorded);
  return {planned, committed, proxies, unfilled: realNeeded - proxies, realNeeded};
}

export async function readDeckProxies(tx: Tx, ownerUserId: string, deckIds: string[]) {
  const rows = await tx.deckProxyCount.findMany({
    where: {ownerUserId, deckCard: {deckId: {in: deckIds}, deck: {ownerUserId, commanderLeagueDeck: null, mainDeckId: null}}},
    select: {deckCardId: true, quantity: true, deckCard: {select: {quantity: true}}},
  });
  return new Map(rows.map(row => [row.deckCardId, Math.min(row.quantity, row.deckCard.quantity)]));
}

async function balances(tx: Tx, ownerUserId: string, deckId: string) {
  const deck = await owned(tx, ownerUserId, deckId);
  const playerId = deck.ownerUser.playerId;
  const [rows, stock, marks] = await Promise.all([
    tx.deckCard.findMany({where: {deckId}, orderBy: {id: "asc"}, select: {
      id: true, cardId: true, oracleId: true, cardName: true, quantity: true, section: true, updatedAt: true,
    }}),
    playerId ? tx.inventoryItem.findMany({
      where: {currentOwnerId: playerId, quantity: {gt: 0}, location: {deckId, kind: "DECK"}},
      select: {id: true, cardId: true, quantity: true, card: {select: {id: true, name: true, oracleId: true}}},
    }) : [],
    readDeckProxies(tx, ownerUserId, [deckId]),
  ]);
  const committed = new Map(deckRowStock(rows, stock).plans.map(row => [row.rowId, row.committed]));
  return rows.map(row => ({
    deckCardId: row.id, requestedPrinting: row.cardId, name: row.cardName, section: row.section,
    revision: row.updatedAt.toISOString(), ...proxyBalance(row.quantity, committed.get(row.id) ?? 0, marks.get(row.id) ?? 0),
  }));
}

export async function listDeckProxies(tx: Tx, ownerUserId: string, input: z.infer<typeof proxyQuery>) {
  const all = await balances(tx, ownerUserId, input.deckId);
  const offset = input.afterId ? all.findIndex(row => row.deckCardId === input.afterId) + 1 : 0;
  if (input.afterId && !offset) throw new MemberInputError("Deck changed. Restart from the first page.");
  const rows = all.slice(offset, offset + input.limit);
  return {rows, nextAfterId: offset + rows.length < all.length ? rows.at(-1)!.deckCardId : null,
    policy: "Proxies fill planned slots only. They add no Inventory, value, trade supply or League eligibility. The real-copy need remains, including for Wishlist matching."};
}

export async function describeDeckSettings(tx: Tx, actorId: string, change: Change, confirming: boolean) {
  const deck = await owned(tx, actorId, change.deckId);
  if (confirming) await lockWritableDeck(tx, deck.id, actorId);
  const current = await readDeckSettings(tx, actorId, deck.id);
  if (change.kind === "set_deck_proxy") {
    const row = (await balances(tx, actorId, deck.id)).find(item => item.deckCardId === change.deckCardId);
    if (!row || change.quantity > row.realNeeded)
      throw new MemberInputError("Choose a row and a count within its outstanding real-copy need.");
    if (!current.allowProxies && change.quantity > row.proxies)
      throw new MemberInputError("This deck excludes new proxies. Review its preferences first.");
    return {action: change.kind, deckId: deck.id, name: deck.name, before: row,
      after: proxyBalance(row.planned, row.committed, change.quantity)};
  }
  if (!Object.keys(change.patch).length) throw new MemberInputError("Specify at least one preference.");
  const next = deckPreferences.parse({...current, ...change.patch});
  const protectedRows = await tx.deckCard.findMany({
    where: {deckId: deck.id, id: {in: [...current.lockedRowIds, ...next.lockedRowIds]}},
    select: {id: true, cardName: true, cardId: true, quantity: true, section: true}, orderBy: {id: "asc"},
  });
  if (next.lockedRowIds.some(id => !protectedRows.some(row => row.id === id)))
    throw new MemberInputError("Choose rows from this deck only.");
  const excluded = await tx.card.findMany({
    where: {id: {in: next.excludedCardIds}}, select: {id: true, name: true}, orderBy: {id: "asc"},
  });
  if (excluded.length !== next.excludedCardIds.length) throw new MemberInputError("Choose existing catalog cards.");
  if (protectedRows.some(row => next.lockedRowIds.includes(row.id) && row.cardId && next.excludedCardIds.includes(row.cardId)))
    throw new MemberInputError("A protected row uses an excluded printing. Resolve the conflict explicitly.");
  return {action: change.kind, deckId: deck.id, name: deck.name, before: current, after: next, protectedRows, excluded};
}

export async function applyDeckSettings(tx: Tx, ownerUserId: string, summary: Awaited<ReturnType<typeof describeDeckSettings>>) {
  const deckId = summary.deckId;
  if (summary.action === "set_deck_proxy") {
    const deckCardId = summary.before.deckCardId;
    const quantity = summary.after.proxies;
    if (!quantity) await tx.deckProxyCount.deleteMany({where: {ownerUserId, deckCardId}});
    else await tx.deckProxyCount.upsert({where: {ownerUserId_deckCardId: {ownerUserId, deckCardId}},
      create: {ownerUserId, deckCardId, quantity}, update: {quantity}});
    return {deckId, deckCardId, ...summary.after};
  }
  await tx.deckOwnerSettings.upsert({where: {ownerUserId_deckId: {ownerUserId, deckId}},
    create: {deckId, ownerUserId, preferences: summary.after}, update: {preferences: summary.after}});
  // Private strategy text belongs only in the owner-scoped record, never in shared audit receipts.
  return {deckId, saved: true, locked: summary.after.lockedRowIds.length};
}
