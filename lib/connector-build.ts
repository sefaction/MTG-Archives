import type { DeckFormat } from "@prisma/client";
import { z } from "zod";
import { normalizeCardName } from "./card-face-name";
import { type ReadProxies, planReplacements, readDeckDemand } from "./connector-availability-decks";
import {
  type AvailableLot, type Member, type Tx, describeLot, id, page, paging, recentFields, recentlyAcquired,
} from "./connector-availability-stock";
import type { readDeckSettings } from "./connector-deck-settings";
import { MemberInputError } from "./connector-input-error";
import { type Row, cardSelect, commander, faces, key, played } from "./connector-strategy-data";
import { colorCheck, commandColors, legality } from "./connector-strategy-format";
import { classify, evidenceFor, theme } from "./connector-strategy-roles";

export { buildFromPoolInput, planDeckFromPool } from "./connector-build-pool";

export const recentUpgradesInput = z.object({
  ...paging, ...recentFields, theme: theme.optional(),
  deckId: id.optional(), folderId: id.optional(),
}).strict();
type Input = z.infer<typeof recentUpgradesInput>;
type Settings = Awaited<ReturnType<typeof readDeckSettings>>;

function terms(lot: AvailableLot) {
  return [lot.card, ...faces(lot.card)].map(side => [side.name, side.typeLine, side.oracleText].join(" ")).join(" ").toLowerCase();
}

function candidateProfile(
  rows: Row[], settings: Settings, protectedIds: Set<string>, target?: string,
) {
  const term = target ?? settings.goals[0];
  const included = rows.filter(played);
  const stats = classify(included, term);
  const counts = new Map<string, number>();
  for (const row of stats) for (const hit of row.roles) counts.set(hit.role, (counts.get(hit.role) ?? 0) + row.quantity);
  const byId = new Map(included.map(row => [row.id, row]));
  const cuts = stats.filter(row => {
    const original = byId.get(row.rowId)!;
    return !commander(original) && original.card && !/\bland\b/i.test(original.card.typeLine) &&
      !settings.lockedRowIds.includes(row.rowId) && !protectedIds.has(row.rowId) &&
      !row.roles.some(hit => hit.role === "synergy");
  }).sort((a, b) => a.roles.length - b.roles.length || (b.manaValue ?? 0) - (a.manaValue ?? 0) || a.rowId.localeCompare(b.rowId));
  return { term, counts, cuts, settings, colors: commandColors(included), names: new Set(included.map(key)) };
}

function evaluate(lot: AvailableLot, deck: { id: string; name: string; format: DeckFormat }, profile: ReturnType<typeof candidateProfile>) {
  const { term, counts, settings, colors, names } = profile;
  if (names.has(normalizeCardName(lot.card.name)) || settings.excludedCardIds.includes(lot.cardId) ||
    /\bland\b/i.test(lot.card.typeLine.split("//")[0])) return null;
  if (deck.format !== "CASUAL" && deck.format !== "OTHER" && legality(lot.card, deck.format) !== "legal") return null;
  if (deck.format === "COMMANDER" && !colorCheck(lot.card, colors)) return null;
  const matches = terms(lot);
  if (settings.excludedStrategies.some(exclusion => matches.includes(exclusion.toLowerCase()))) return null;
  const hits = evidenceFor(lot.card, term);
  const additions = [...hits.values()].filter(hit => hit.role === "synergy" || (counts.get(hit.role) ?? 0) < 8);
  if (!additions.length) return null;
  const cut = profile.cuts.find(row => row.roles.every(hit => hits.has(hit.role) || (counts.get(hit.role) ?? 0) > 1));
  if (!cut) return null;
  const newRoles = additions.filter(hit => !cut.roles.some(prior => prior.role === hit.role));
  if (!newRoles.length) return null;
  const score = newRoles.reduce((value, hit) => value + (hit.role === "synergy" ? 12 :
    Math.max(1, 8 - (counts.get(hit.role) ?? 0))) * (hit.conditional ? 0.5 : 1), 0);
  return {
    deckId: deck.id, deckName: deck.name, score, theme: term, targetBracket: settings.targetBracket,
    proposedCut: { deckCardId: cut.rowId, name: cut.name, quantity: 1 },
    adds: newRoles.map(hit => ({ ...hit, currentCopies: counts.get(hit.role) ?? 0 })),
    loses: cut.roles.filter(hit => !hits.has(hit.role)).map(hit => hit.role),
  };
}

export async function findRecentUpgrades(
  tx: Tx, user: Member, input: Input, readProxies: ReadProxies, readSettings: typeof readDeckSettings,
) {
  if (!input.acquiredSince && !input.importBatchId && !input.scanBatchNumber)
    throw new MemberInputError("Provide an acquisition timestamp, scan batch number or import ID.");
  const { lots, needs, deckIds } = await readDeckDemand(tx, user, input, readProxies);
  const free = lots.filter(lot => lot.usable > 0);
  const recent = await recentlyAcquired(tx, user, free, input);
  const decks = await tx.deck.findMany({
    where: { id: { in: [...deckIds] }, ownerUserId: user.id, commanderLeagueDeck: null, mainDeckId: null },
    orderBy: { id: "asc" }, select: {
      id: true, name: true, format: true,
      cards: { select: {
        id: true, cardName: true, cardId: true, quantity: true, oracleId: true, section: true,
        requestedFinish: true, scryfallId: true, isCommander: true, card: { select: cardSelect },
      } },
    },
  });
  const protectedIds = new Set(needs.filter(row => row.committed || row.proxies).map(row => row.deckCardId));
  const locked = new Set(needs.filter(row => row.locked).map(row => row.deckId));
  const profiles: { deck: typeof decks[number]; profile: ReturnType<typeof candidateProfile> }[] = [];
  for (const deck of decks) {
    if (locked.has(deck.id)) continue;
    const settings = await readSettings(tx, user.id, deck.id);
    const rows = deck.cards.map(card => ({ ...card, setCode: card.card?.setCode ?? null,
      collectorNumber: card.card?.collectorNumber ?? null, notes: null }));
    profiles.push({ deck, profile: candidateProfile(rows, settings, protectedIds, input.theme) });
  }
  const plans = planReplacements(needs, recent, [], false);
  const replacements = new Map<string, { deckId: string; deckName: string; deckCardId: string; exact: boolean; quantity: number }[]>();
  for (const plan of plans) for (const pick of plan.picks) {
    const list = replacements.get(pick.lot.id) ?? [];
    list.push({ deckId: plan.deckId, deckName: plan.deckName, deckCardId: plan.deckCardId, exact: pick.exact, quantity: pick.quantity });
    replacements.set(pick.lot.id, list);
  }
  const rows = recent.flatMap(lot => {
    const proxies = replacements.get(lot.id) ?? [];
    const proposed = proxies.reduce((total, pick) => total + pick.quantity, 0);
    const upgrades = profiles.flatMap(({ deck, profile }) => evaluate(lot, deck, profile) ?? [])
      .sort((a, b) => b.score - a.score || a.deckId.localeCompare(b.deckId));
    if (!proxies.length && !upgrades.length) return [];
    return [{
      ...describeLot(lot), usable: lot.usable, proxyReplacements: proxies,
      competingNeeds: needs.filter(need => need.identity === lot.identity && need.missing)
        .map(need => ({ deckId: need.deckId, deckName: need.deckName, missing: need.missing, proxies: need.proxies })),
      unallocatedAfterProxies: lot.usable - proposed, upgrades: upgrades.slice(0, 10), upgradeCount: upgrades.length,
      nextStep: proposed ? "Check the proxy pull route. Confirm a physical replacement separately." :
        "Compare the cut against the current deck before previewing a list edit.",
    }];
  }).sort((a, b) => Number(b.proxyReplacements.some(p => p.exact)) - Number(a.proxyReplacements.some(p => p.exact)) ||
    Number(!!b.proxyReplacements.length) - Number(!!a.proxyReplacements.length) ||
    (b.upgrades[0]?.score ?? 0) - (a.upgrades[0]?.score ?? 0) || a.inventoryItemId.localeCompare(b.inventoryItemId));
  return {
    ...page(rows, input), matchedReceiptStacks: recent.length, otherFreeStacks: free.length - recent.length,
    recentStacksWithoutReceipt: input.acquiredSince && !input.scanBatchNumber && !input.importBatchId
      ? free.filter(lot => lot.createdAt >= new Date(input.acquiredSince!)).length - recent.length : null,
    policy: "Only attributable new stock counts. Split, merged or undated lots may lack evidence. Recheck availability after changes. Upgrade choices are alternatives, never additional allocations. Scores favor theme matches and roles below eight copies, halving conditional effects. Review bracket fit separately.",
  };
}
