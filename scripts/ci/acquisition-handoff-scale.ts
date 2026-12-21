import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { PrismaClient, type Prisma } from "@prisma/client";
import { createHandoffPoll } from "../../lib/acquisition-handoff-poll";
import { enqueueReadyRecognition, acquisitionRecognitionVersion, retireReplacedRecognition, RECOGNITION_STAGE } from "../../lib/acquisition-recognition-worker";
import { enqueueFailedIdentifierFallback, enqueueReadyVisual } from "../../lib/acquisition-visual-worker";
import { enqueueReadyPrinting } from "../../lib/acquisition-printing-worker";
import { enqueueCatalogReconciliation } from "../../lib/acquisition-catalog-reconciliation";
import { CATALOG_RESOLVER_VERSION } from "../../lib/acquisition-catalog-status";
import { PRINTING_POLICY_VERSION } from "../../lib/acquisition-printing";
import { claimAcquisitionJobs } from "../../lib/acquisition-jobs";

const url = new URL(process.env.DATABASE_URL!);
assert.equal(url.hostname, "127.0.0.1");
assert.equal(url.pathname, "/handoff_scale");
assert.equal(process.env.GITHUB_ACTIONS, "true");
const db = new PrismaClient({ log: [{ emit: "event", level: "query" }] });
let queries = 0;
db.$on("query", e => { if (e.query.includes("WITH ready AS")) queries++; });
const model = "a".repeat(64), catalog = "b".repeat(64);
const version = acquisitionRecognitionVersion(catalog, model);
const cpu = () => Number(execFileSync("docker", ["exec", "handoff-db", "cat", "/sys/fs/cgroup/cpu.stat"],
  { encoding: "utf8" }).match(/usage_usec (\d+)/)![1]) / 1000;
const ocr = () => enqueueReadyRecognition(db, catalog, model);
const workers = [ocr, ocr, ocr, async () => await enqueueFailedIdentifierFallback(db, model) + await enqueueReadyVisual(db, model),
  () => enqueueCatalogReconciliation(db, new Date(), true), () => enqueueReadyPrinting(db, model)];

async function seed() {
  assert.equal(await db.acquisitionRun.count(), 0);
  for (const id of ["pending", "reviewed"]) {
    await db.player.create({ data: { id, name: id, displayName: id } });
    await db.user.create({ data: { id, username: id, playerId: id, displayName: id, passwordHash: "fixture" } });
    await db.acquisitionSession.create({ data: { id, createdByUserId: id, ownerPlayerId: id, requestKey: id,
      requestPayload: id, section: "", phase: "COMPLETE", placement: {}, policy: {},
      run: { create: { id, sourceRunId: id, providerId: "fixture", enforcement: "LOGICAL_ALLOCATION", controls: [] } } } });
    await db.$executeRaw`INSERT INTO "AcquisitionArtifact" (id,"runId","sourceId",digest)
      SELECT ${id}||n, ${id}, n::text, ${model} FROM generate_series(1,20000) n`;
    await db.$executeRaw`INSERT INTO "AcquisitionCandidate" (id,"runId","physicalId","identityKind","acquisitionOrder","spatialOrder",provisional,revision,review)
      SELECT ${id}||n,${id},n::text,'NATIVE',n,0,false,1,CASE WHEN ${id}::text='reviewed' THEN '{}'::jsonb END
      FROM generate_series(1,20000) n`;
  }
  await db.$executeRaw`INSERT INTO "AcquisitionProcessingJob" (id,"runId","artifactId","candidateId","candidateRevision",stage,"versionKey",input,status,"updatedAt")
    SELECT stage||c.id, c."runId", c.id, c.id, 1, stage, ${version}, jsonb_build_object('model', ${model}::text,
      'recognitionJobId','photo-recognition-v1'||c.id,'catalogJobId','photo-catalog-reconciliation-v1'||c.id,
      'visualJobId','photo-visual-retrieval-v1'||c.id,'resolverVersion',${CATALOG_RESOLVER_VERSION}::text,
      'policy',${PRINTING_POLICY_VERSION}::text), 'COMPLETE',now()
    FROM "AcquisitionCandidate" c CROSS JOIN unnest(ARRAY['photo-canonical-v1','photo-recognition-v1',
      'photo-visual-retrieval-v1','photo-catalog-reconciliation-v1','photo-printing-evidence-v1']) stage`;
  await db.$executeRaw`ANALYZE "AcquisitionProcessingJob"`;
  await db.$executeRaw`ANALYZE "AcquisitionCandidate"`;
  assert.equal(await db.acquisitionProcessingJob.count(), 200000);
}

async function compare(gated: boolean) {
  const pollers = workers.map(() => createHandoffPoll(db));
  const tick = (i: number) => gated ? pollers[i](version, workers[i], i < 3 ? () => retireReplacedRecognition(db, version) : undefined) : workers[i]();
  for (let i = 0; i < workers.length; i++) assert.equal(await tick(i), 0);
  const start = cpu(), reads: number[] = [];
  queries = 0;
  for (let n = 0; n < 4; n++) {
    const work = workers.map((_, i) => tick(i));
    const before = performance.now();
    const batch = await db.acquisitionCandidate.findMany({ where: { runId: "pending" }, orderBy: { acquisitionOrder: "asc" }, take: 50 });
    reads.push(Math.round(performance.now() - before));
    assert.equal(batch.length, 50);
    assert.ok((await Promise.all(work)).every(n => n === 0));
  }
  const result = { gated, queries, databaseCpuMs: Math.round(cpu() - start), batchReadMs: reads };
  console.log("Idle comparison", JSON.stringify(result));
  const photoId = randomUUID(), runId = "pending";
  const slot = await db.acquisitionCaptureSlot.create({ data: { runId, position: 1, generation: 1, requestKey: photoId } });
  await db.acquisitionPhoto.create({ data: { id: photoId, runId, slotId: slot.id, uploadKey: photoId,
    generation: 1, digest: model, ready: true, readyAt: new Date(), bytes: 100, width: 10, height: 10, mediaType: "image/png" } });
  const where = { id: "photo-canonical-v1pending1" };
  const original = await db.acquisitionProcessingJob.findUniqueOrThrow({ where });
  await db.acquisitionProcessingJob.update({ where, data: { input: { photoId, digest: model } } });
  const previous = await db.acquisitionProcessingJob.findUniqueOrThrow({ where: { id: RECOGNITION_STAGE + "pending1" } });
  await db.acquisitionProcessingJob.delete({ where: { id: previous.id } });
  const before = performance.now();
  assert.equal(await tick(0), 1);
  const [claimed] = await claimAcquisitionJobs(db, { workerId: "fixture", stages: [RECOGNITION_STAGE] });
  assert.equal(claimed.candidateId, "pending1");
  console.log("Next poll to claim ms", gated, Math.round(performance.now() - before));
  await db.acquisitionProcessingJob.delete({ where: { id: claimed.id } });
  await db.acquisitionProcessingJob.create({ data: { ...previous, input: previous.input as Prisma.InputJsonObject, output: undefined } });
  await db.acquisitionProcessingJob.update({ where, data: { input: original.input as Prisma.InputJsonObject } });
  await db.acquisitionPhoto.delete({ where: { id: photoId } });
  await db.acquisitionCaptureSlot.delete({ where: { id: slot.id } });
  return result;
}

async function main() {
  await seed();
  const before = await compare(false), after = await compare(true);
  assert.ok(before.queries >= 24 && after.queries < before.queries / 2);
  assert.equal(await db.acquisitionProcessingJob.count(), 200000);
}
main().finally(() => db.$disconnect()).catch(error => { console.error(error); process.exitCode = 1; });
