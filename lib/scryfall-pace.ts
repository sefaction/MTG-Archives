import type { PrismaClient } from "@prisma/client";

// https://scryfall.com/docs/api/rate-limits: these four at 2 a second, everything else at 10 a second.
const SEARCHES = /^\/?cards\/(?:search|named|random|collection)(?:[/?]|$)/;
// A little more than the limit, because requests do not all take the same time to arrive.
const SEARCH_INTERVAL_MS = 550;
const OTHER_INTERVAL_MS = 110;
const DATABASE_WAIT_MS = 2_000;
const DATABASE_RETRY_MS = 60_000;
const LONGEST_QUEUE_MS = 10 * 60_000;
const LONGEST_PAUSE_MS = 24 * 60 * 60_000;

export type Turn = { waitMs: number; pausedMs: number };
type Schedule = { nextRequestAt: number; nextSearchAt: number; pausedUntil: number; databaseAfter: number };

// Next.js can load this file more than once in a process.
const shared = globalThis as typeof globalThis & { mtgScryfallPace?: Schedule };
const schedule = () => shared.mtgScryfallPace ??= { nextRequestAt: 0, nextSearchAt: 0, pausedUntil: 0, databaseAfter: 0 };

/** Settings can slow Scryfall requests down, never speed them past its limits. */
export function scryfallIntervals(path: string, configuredMs: number, official: boolean) {
  const search = SEARCHES.test(path);
  return { search, betweenMs: official ? Math.max(configuredMs, OTHER_INTERVAL_MS) : configuredMs,
    betweenSearchesMs: official ? Math.max(configuredMs, SEARCH_INTERVAL_MS) : configuredMs };
}
type Intervals = ReturnType<typeof scryfallIntervals>;

function takeLocalTurn({ search, betweenMs, betweenSearchesMs }: Intervals, now = Date.now()): Turn {
  const next = schedule();
  const start = Math.max(now, next.nextRequestAt, next.pausedUntil, search ? next.nextSearchAt : 0);
  next.nextRequestAt = start + betweenMs;
  if (search) next.nextSearchAt = start + betweenSearchesMs;
  return { waitMs: start - now, pausedMs: Math.max(0, next.pausedUntil - now) };
}

/** Reserve the next free moment in the one schedule that the website and every worker share. */
export async function takeSharedTurn(db: PrismaClient, { search, betweenMs, betweenSearchesMs }: Intervals): Promise<Turn> {
  const [turn] = await db.$queryRaw<{ waitMs: number; pausedMs: number }[]>`
    WITH clock AS (SELECT floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint AS now)
    INSERT INTO "ScryfallPace" AS pace ("id", "nextRequestAt", "nextSearchAt")
    SELECT 1, now + ${betweenMs}::int, CASE WHEN ${search} THEN now + ${betweenSearchesMs}::int ELSE 0 END FROM clock
    ON CONFLICT ("id") DO UPDATE SET
      "nextRequestAt" = GREATEST((SELECT now FROM clock), pace."nextRequestAt", pace."pausedUntil",
        CASE WHEN ${search} THEN pace."nextSearchAt" ELSE 0 END) + ${betweenMs}::int,
      "nextSearchAt" = CASE WHEN ${search} THEN GREATEST((SELECT now FROM clock), pace."nextRequestAt",
        pace."pausedUntil", pace."nextSearchAt") + ${betweenSearchesMs}::int ELSE pace."nextSearchAt" END
    RETURNING GREATEST(0, "nextRequestAt" - ${betweenMs}::int - floor(extract(epoch FROM clock_timestamp()) * 1000))::float8 AS "waitMs",
      GREATEST(0, "pausedUntil" - floor(extract(epoch FROM clock_timestamp()) * 1000))::float8 AS "pausedMs"`;
  if (turn.waitMs - turn.pausedMs > LONGEST_QUEUE_MS) {
    // Only a database clock that moved back can do this.
    await db.$executeRaw`UPDATE "ScryfallPace" SET "nextRequestAt" = 0, "nextSearchAt" = 0 WHERE "id" = 1`;
    return { waitMs: 0, pausedMs: turn.pausedMs };
  }
  return turn;
}

export async function pauseShared(db: PrismaClient, ms: number) {
  await db.$executeRaw`
    INSERT INTO "ScryfallPace" AS pace ("id", "pausedUntil")
    VALUES (1, floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint + ${Math.ceil(ms)}::int)
    ON CONFLICT ("id") DO UPDATE SET "pausedUntil" = GREATEST(pace."pausedUntil", EXCLUDED."pausedUntil")`;
}

/** Without the database each process still keeps to the limits by itself. */
async function withDatabase<T>(work: (db: PrismaClient) => Promise<T>): Promise<T | null> {
  const local = schedule();
  if (!process.env.DATABASE_URL || Date.now() < local.databaseAfter) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const { prisma } = await import("./prisma");
    return await Promise.race([work(prisma), new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("timeout")), DATABASE_WAIT_MS);
    })]);
  } catch {
    local.databaseAfter = Date.now() + DATABASE_RETRY_MS;
    console.warn("[scryfall] shared pacing is unavailable; this process is pacing itself");
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function takeScryfallTurn(intervals: Intervals, official: boolean): Promise<Turn> {
  const together = official ? await withDatabase((db) => takeSharedTurn(db, intervals)) : null;
  const own = takeLocalTurn(intervals);
  return { waitMs: Math.max(own.waitMs, together?.waitMs ?? 0), pausedMs: Math.max(own.pausedMs, together?.pausedMs ?? 0) };
}

/** Scryfall asked us to slow down, so everything stops asking, not only the request it answered. */
export async function pauseScryfall(ms: number, official: boolean) {
  const pause = Math.min(ms, LONGEST_PAUSE_MS), local = schedule();
  local.pausedUntil = Math.max(local.pausedUntil, Date.now() + pause);
  if (official && pause > 0) await withDatabase((db) => pauseShared(db, pause));
}

export const scryfallPausedMs = () => Math.max(0, schedule().pausedUntil - Date.now());

export function resetScryfallPaceForTests() {
  delete shared.mtgScryfallPace;
}
