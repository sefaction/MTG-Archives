import type { PrismaClient } from "@prisma/client";

// One poller per worker loop. No work is claimed here. Keep checking
// durable jobs, lease expiry, retries and auto-confirm on every iteration.
export function createHandoffPoll(db: PrismaClient, now = () => performance.now()) {
  let idle: { signal: string; version: string; until: number } | undefined;
  return async (version: string, admit: () => Promise<number>, onIdle?: () => Promise<unknown>) => {
    // Use a standalone statement so a successful probe releases its lock
    // before the eligibility read. Never skip while a writer holds it.
    const [{ signal }] = await db.$queryRaw<{ signal: string | null }[]>`
      SELECT CASE WHEN pg_try_advisory_xact_lock(1347, 1)
        THEN pg_sequence_last_value('acquisition_handoff_signal'::regclass)::text END AS signal`;
    if (idle && signal === idle.signal && version === idle.version && now() < idle.until) {
      await onIdle?.();
      return 0;
    }
    idle = undefined;
    const added = await admit();
    // Periodic rescans cover time-based catalog refreshes and any source
    // that could not be admitted. A new worker always starts with a scan.
    if (added === 0 && signal) idle = { signal, version, until: now() + 30_000 };
    return added;
  };
}
