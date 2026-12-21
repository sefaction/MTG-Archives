import { setTimeout as delay } from "node:timers/promises";

export async function runNotificationLoop(tick: () => Promise<void>, intervalMs: number, once: boolean) {
  const shutdown = new AbortController();
  const stop = () => shutdown.abort();
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
  try {
    while (!shutdown.signal.aborted) {
      // Never abort a claimed delivery. Finish its attempt record before exit.
      await tick();
      if (once || shutdown.signal.aborted) break;
      try {
        await delay(intervalMs, undefined, { signal: shutdown.signal });
      } catch (error) {
        if (!shutdown.signal.aborted) throw error;
      }
    }
  } finally {
    process.off("SIGTERM", stop);
    process.off("SIGINT", stop);
  }
}
