import { currentGameMonth } from "./league-opening-record";
import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { normalizeCardName } from "./card-face-name";
import { type AvailableLot, type Member, type Tx, id } from "./connector-availability-stock";
import { editPlanRows, planEdit, printingSelect, type PlanRow } from "./connector-deck-plan-rows";
import { readDeckSettings } from "./connector-deck-settings";
import { MemberInputError } from "./connector-input-error";
import { analyzeManaCurve, analyzeManaProduction } from "./deck-analysis";
import { isDeckTotalSection, publicDeckWhere } from "./decks";
import { activeTradeStatuses } from "./trade-browse";

export const deckFields = {
  deckId: id,
  strategyRevision: z.string().regex(/^[0-9a-f]{64}$/).optional()
    .describe("Reject a changed list or analysis input. Separate from the editing tool's sourceRevision."),
};
export const cardSelect = {
  ...printingSelect, manaValue: true, manaCost: true, typeLine: true, oracleText: true, cardFaces: true,
  colorIdentity: true, colors: true, producedMana: true, keywords: true, layout: true, rarity: true,
  games: true, digital: true, oversized: true, legalities: true, power: true, toughness: true,
  lastSyncedAt: true, lastFetchedAt: true,
} as const satisfies Prisma.CardSelect;

export type Card = AvailableLot["card"] & Partial<Prisma.CardGetPayload<{ select: typeof cardSelect }>>;
export type Row = PlanRow & { card: Card | null };

export const played = (row: Row) => isDeckTotalSection(row.section);
export const commander = (row: Row) => row.isCommander || row.section === "COMMANDER";
export const key = (row: Row) => normalizeCardName(row.card?.name ?? row.cardName);
export const quantity = (rows: { quantity: number }[]) => rows.reduce((sum, row) => sum + row.quantity, 0);
export const digest = (input: unknown) => createHash("sha256").update(JSON.stringify(input)).digest("hex");

export function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function strings(value: unknown) {
  return Array.isArray(value) ? value.filter((s): s is string => typeof s === "string") : [];
}
const string = (s: unknown) => typeof s === "string" ? s : null;

export function faces(card: Card) {
  return Array.isArray(card.cardFaces) ? card.cardFaces.map(value => {
    const face = record(value);
    return {
      name: string(face.name) ?? "", typeLine: string(face.typeLine ?? face.type_line) ?? "",
      manaCost: string(face.manaCost ?? face.mana_cost), oracleText: string(face.oracleText ?? face.oracle_text),
      imageUris: {},
    };
  }) : [];
}

export function mana(rows: Row[]) {
  const entries = rows.filter(played).map(row => ({
    ...row, card: row.card && {
      ...row.card, scryfallId: row.card.scryfallId ?? null, imageUris: {}, imageUri: null,
      colors: strings(row.card.colors), colorIdentity: strings(row.card.colorIdentity),
      producedMana: row.card.producedMana == null ? null : strings(row.card.producedMana), cardFaces: faces(row.card),
    },
  }));
  const { buckets, ...curve } = analyzeManaCurve(entries);
  const { colors, ...production } = analyzeManaProduction(entries);
  return {
    curve: { ...curve, buckets: buckets.map(({ cards: _cards, ...bucket }) => bucket) },
    production: { ...production, colors: colors.map(({ spells: _spells, lands: _lands, ...color }) => color) },
  };
}

// Never project plan notes, private labels, proxy counts or inventory into the
// public list or its revision. Only active owners can inspect a league pool.
export async function readStrategyDeck(
  tx: Tx, user: Member, input: { deckId: string; strategyRevision?: string }, ownerOnly = false,
) {
  const deck = await tx.deck.findFirst({
    where: { id: input.deckId, mainDeckId: null, OR: [
      { ownerUserId: user.id },
      ...(!ownerOnly ? [{ ...publicDeckWhere(), commanderLeagueDeck: null }] : []),
    ] },
    select: {
      id: true, name: true, ownerUserId: true, format: true, bracket: true,
      commanderLeagueDeck: { select: {
        leagueId: true, member: { select: { userId: true, active: true, leagueId: true } },
        round: { select: { id: true, leagueId: true, monthNumber: true } },
      } },
      ...(ownerOnly ? { tradeBundles: { where: { trade: { status: { in: activeTradeStatuses } } },
        take: 1, select: { id: true } } } : {}),
      cards: { orderBy: { id: "asc" }, select: {
        id: true, cardId: true, cardName: true, oracleId: true, scryfallId: true, section: true,
        quantity: true, isCommander: true, requestedFinish: true, card: { select: cardSelect },
      } },
    },
  });
  const linked = deck?.commanderLeagueDeck;
  // A draft has no month yet, so check it against the game that is still to be played.
  const league = linked && { ...linked, round: linked.round ?? await tx.commanderLeagueRound.findUniqueOrThrow({
    where: { leagueId_monthNumber: { leagueId: linked.leagueId, monthNumber: await currentGameMonth(tx, linked.leagueId) } },
    select: { id: true, leagueId: true, monthNumber: true },
  }) };
  if (!deck || (league && (!league.member.active || league.member.userId !== user.id ||
    league.member.leagueId !== league.leagueId || league.round.leagueId !== league.leagueId)))
    throw new MemberInputError("Deck unavailable.");
  const owner = deck.ownerUserId === user.id;
  const settings = owner && !league ? await readDeckSettings(tx, user.id, deck.id) : null;
  const rows: Row[] = deck.cards.map(row => ({
    ...row, notes: null, setCode: row.card?.setCode ?? null, collectorNumber: row.card?.collectorNumber ?? null,
    ...(!owner && { requestedFinish: null, scryfallId: null, oracleId: row.card?.oracleId ?? null }),
  }));
  const strategyRevision = digest([deck.id, deck.name, deck.format, rows, owner ? deck.bracket : null, settings, league?.round]);
  if (input.strategyRevision && strategyRevision !== input.strategyRevision)
    throw new MemberInputError("The deck, catalog or goals changed. Read the strategy context again.");
  return {
    deckId: deck.id, name: deck.name, format: deck.format, strategyRevision, rows,
    bracket: owner ? deck.bracket : null, settings, league, reserved: !!deck.tradeBundles?.length,
  };
}
export type StrategyDeck = Awaited<ReturnType<typeof readStrategyDeck>>;

export function variant(rows: Row[], edits: z.infer<typeof planEdit>[], additions: Card[]): Row[] {
  const cards = new Map([...rows.flatMap(row => row.card ? [row.card] : []), ...additions].map(card => [card.id, card]));
  const printings = additions.map(card => ({ ...card, scryfallId: card.scryfallId ?? null }));
  return editPlanRows(rows, edits, printings).map(row => ({
    ...row, card: row.cardId ? cards.get(row.cardId) ?? null : null,
  }));
}
