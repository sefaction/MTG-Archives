import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { claimAcquisitionJobs, completeAcquisitionJob, failAcquisitionJob } from "../lib/acquisition-jobs";
import type { FairnessRun } from "./verify-acquisition-owner-fairness";

// Reuse the disposable fairness fixture. Keep the session setting on a private
// connection so neither the database defaults nor other workers are affected.
export async function verifyAcquisitionJobTimeZones(current: FairnessRun, reviewed: FairnessRun) {
  const url = new URL(process.env.DATABASE_URL!);
  url.searchParams.set("connection_limit", "1");
  const db = new PrismaClient({ datasourceUrl: url.href });
  const input = (run: FairnessRun, stage: string) => ({
    runId: run.id, candidateId: run.candidateId, candidateRevision: run.revision,
    artifactId: run.artifactId, stage, versionKey: randomUUID(), input: {},
  });
  try {
    for (const zone of ["UTC", "America/Chicago", "Asia/Tokyo"]) {
      await db.$queryRaw`SELECT set_config('TimeZone', ${zone}, false)`;
      // The Chicago clock repeats 01:00 when daylight saving ends.
      for (const instant of ["2026-11-01T06:59:59.999Z", "2026-11-01T07:00:00.000Z"]) {
        const now = new Date(instant);
        const later = new Date(now.getTime() + 60000);
        const stage = randomUUID();
        const claim = (at: Date) => claimAcquisitionJobs(db, { workerId: "zone", stages: [stage], limit: 2 }, at);
        const jobs = db.acquisitionProcessingJob;
        const running = (run: FairnessRun, leaseExpiresAt: Date) => jobs.create({ data: {
          ...input(run, stage), status: "RUNNING", attempts: 1, availableAt: new Date(0),
          leaseExpiresAt, leaseToken: randomUUID(),
        } });
        // Two false positives would fill the run's entire shortlist.
        const live = [await running(current, later), await running(current, later)];
        const ready = await jobs.create({ data: { ...input(current, stage), availableAt: now } });
        const future = await jobs.create({ data: { ...input(current, stage), availableAt: later } });
        const protectedJob = await running(reviewed, later);
        const stale = await running(reviewed, now);
        const read = (id: string) => jobs.findUniqueOrThrow({ where: { id } });
        const claimed = await claim(now);
        assert.deepEqual(claimed.map(j => j.id), [ready.id], `${zone} at ${instant}`);
        assert.deepEqual(claimed[0].leaseExpiresAt, later);
        const turn = await db.acquisitionProcessingTurn.findFirstOrThrow({ where: { runId: current.id, stage } });
        assert.deepEqual(turn.lastClaimedAt, now);
        assert.equal((await read(stale.id)).status, "SUPERSEDED");
        assert.equal(await failAcquisitionJob(db, claimed[0], now), true);
        assert.deepEqual(await claim(new Date(now.getTime() + 999)), []);
        const expired = await running(current, now);
        const retried = await claim(new Date(now.getTime() + 1000));
        assert.deepEqual(new Set(retried.map(j => j.id)), new Set([expired.id, ready.id]));
        assert(retried.every(j => j.attempts === 2 && j.leaseToken !== expired.leaseToken));
        for (const job of [...live, protectedJob, future]) assert.deepEqual(await read(job.id), job);
      }

      // Publication uses the real database clock after taking the session lock.
      const stage = randomUUID();
      const options = { workerId: "publish", stages: [stage] };
      const availableAt = new Date();
      await db.acquisitionProcessingJob.create({ data: { ...input(current, stage), availableAt } });
      const [original] = await claimAcquisitionJobs(db, options);
      assert(original);
      await db.acquisitionProcessingJob.update({ where: { id: original.id },
        data: { leaseExpiresAt: new Date(Date.now() - 1000) } });
      // The caller may have started before the lease expired while waiting for the lock.
      assert.equal(await completeAcquisitionJob(db, original, {}, new Date(0)), "STALE_LEASE");
      const [recovered] = await claimAcquisitionJobs(db, options);
      assert.equal(recovered.id, original.id);
      assert.notEqual(recovered.leaseToken, original.leaseToken);
      assert.equal(await completeAcquisitionJob(db, original, {}), "STALE_LEASE");
      assert.equal(await completeAcquisitionJob(db, recovered, { fixture: true }), "COMPLETE");
      const [session] = await db.$queryRaw<{ zone: string }[]>`SELECT current_setting('TimeZone') AS zone`;
      assert.equal(session.zone, zone);
    }
    console.log("PASS: acquisition claims, retries, retirement and publication in UTC, Chicago and Tokyo");
  } finally {
    await db.$disconnect();
  }
}
