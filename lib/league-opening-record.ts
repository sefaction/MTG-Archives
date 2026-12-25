import type { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";

type Tx = Prisma.TransactionClient;
type Reader = Tx | PrismaClient;
const manualEntry = z.object({
  cardId: z.string().min(1),
  quantity: z.number().int().min(1).max(999),
  finish: z.enum(["NONFOIL", "FOIL", "ETCHED"]),
});
export const openingEntriesSchema = z.array(manualEntry);
const draftSchema = z.object({
  /** A hand-typed list the player saved but has not added yet. */
  entries: openingEntriesSchema.default([]),
  /** Every card added by scanning, as it was recorded at the time. */
  scanCards: z.array(z.object({ photoId: z.string() }).passthrough()).default([]),
  /** Every hand-typed list that was added, as it was recorded at the time. */
  added: openingEntriesSchema.default([]),
  /** Scan batches whose cards go to this opening. */
  batches: z.array(z.string()).default([]),
});
export type OpeningDraft = z.infer<typeof draftSchema>;
export const readOpeningDraft = (value: unknown): OpeningDraft => draftSchema.parse(value ?? {});
export const openingJson = (value: OpeningDraft): Prisma.InputJsonValue => JSON.parse(JSON.stringify(value));

/** Packs for a game are normally opened right after the previous month's game. */
export const openedInMonth = (gameMonth: number) => Math.max(1, gameMonth - 1);

/** The month whose game still has to be finished: new packs are for that game. */
export async function currentGameMonth(tx: Reader, leagueId: string) {
  const rounds = await tx.commanderLeagueRound.findMany({
    where: { leagueId },
    orderBy: { monthNumber: "asc" },
    select: { monthNumber: true, _count: { select: { games: { where: { status: "COMPLETED" } } } } },
  });
  return (rounds.find((round) => round._count.games < 2) ?? rounds.at(-1))?.monthNumber ?? 1;
}

/** The opening a scan batch was assigned to, if any. */
export function openingForBatch(tx: Reader, memberId: string, sessionId: string) {
  return tx.leagueOpening.findFirst({
    where: {
      memberId,
      OR: [{ scanSessionId: sessionId }, { draft: { path: ["batches"], array_contains: [sessionId] } }],
    },
  });
}

/** Months whose game this player has already finished. */
export async function lockedForPlayers(tx: Reader, leagueId: string, memberId: string) {
  const games = await tx.commanderLeagueGame.findMany({
    where: { leagueId, status: "COMPLETED", participants: { some: { memberId } } },
    select: { round: { select: { monthNumber: true } } },
  });
  return games.map((game) => game.round.monthNumber);
}

/** Players add cards until that month's game is finalized. Later, only the organizer can. */
export async function requireOpenOpening(tx: Tx, leagueId: string, memberId: string, gameMonth: number, organizer: boolean) {
  if (organizer) return;
  if ((await lockedForPlayers(tx, leagueId, memberId)).includes(gameMonth)) throw new Error("That month's game is finished. Ask the League organizer to add cards to it.");
}

/**
 * Finds the season that owns a storage location and locks it, so scans and
 * hand-typed cards for one opening are saved one at a time. Returns null for
 * ordinary storage, which scans exactly as before.
 */
export async function lockSeasonForLocation(tx: Tx, locationId: string) {
  const found = await tx.commanderLeagueLocation.findFirst({
    where: { locationId, league: { seasonLocationTypeId: { not: null } }, location: { active: true } },
    select: { leagueId: true, location: { select: { ownerPlayerId: true, type: true } },
      league: { select: { createdByUserId: true, seasonLocationType: { select: { name: true } } } } },
  });
  if (!found || found.location.type !== found.league.seasonLocationType?.name) return null;
  await tx.$queryRaw`SELECT id FROM "CommanderLeague" WHERE id = ${found.leagueId} FOR UPDATE`;
  const member = await tx.commanderLeagueMember.findFirst({
    where: { leagueId: found.leagueId, active: true, user: { playerId: found.location.ownerPlayerId } },
    select: { id: true },
  });
  if (!member) throw new Error("This League storage belongs to someone who is no longer in the League.");
  return { leagueId: found.leagueId, memberId: member.id, organizerUserId: found.league.createdByUserId };
}
export type LockedSeason = NonNullable<Awaited<ReturnType<typeof lockSeasonForLocation>>>;

/** Records freshly scanned cards against the player's packs for the month. */
export async function recordOpeningScan(
  tx: Tx,
  season: LockedSeason,
  input: { sessionId: string; userId: string; inventoryItemIds: string[]; cards: { photoId: string }[] },
) {
  const { leagueId, memberId } = season;
  const linked = await openingForBatch(tx, memberId, input.sessionId);
  const gameMonth = linked?.gameMonth ?? (await currentGameMonth(tx, leagueId));
  await requireOpenOpening(tx, leagueId, memberId, gameMonth, input.userId === season.organizerUserId);
  const where = { leagueId_memberId_gameMonth: { leagueId, memberId, gameMonth } };
  const previous = linked ?? (await tx.leagueOpening.findUnique({ where }));
  const draft = readOpeningDraft(previous?.draft);
  // An old saved draft copied the scan list before anything was added.
  if (!previous?.submittedAt) draft.scanCards = [];
  draft.scanCards.push(...input.cards);
  if (!draft.batches.includes(input.sessionId)) draft.batches.push(input.sessionId);
  const now = new Date();
  const opening = await tx.leagueOpening.upsert({
    where,
    create: {
      leagueId, memberId, gameMonth, openingMonth: openedInMonth(gameMonth), createdByUserId: input.userId,
      draft: openingJson(draft), scanSessionId: input.sessionId, revision: 1, submittedAt: now, submittedByUserId: input.userId,
    },
    update: {
      draft: openingJson(draft),
      revision: { increment: 1 },
      scanSessionId: previous?.scanSessionId ?? input.sessionId,
      submittedAt: previous?.submittedAt ?? now,
      submittedByUserId: previous?.submittedByUserId ?? input.userId,
    },
  });
  const stock = await tx.inventoryItem.findMany({
    where: { id: { in: input.inventoryItemIds } }, select: { id: true, cardId: true },
  });
  await tx.leagueOpeningCopy.createMany({
    data: stock.map((item) => ({ leagueId, openingId: opening.id, inventoryItemId: item.id, originalCardId: item.cardId })),
  });
}
