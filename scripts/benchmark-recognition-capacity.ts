// Local-only scheduling sensitivity check. Uses real PostgreSQL claims, fair
// turns and publications. Delays model service times, never native inference.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { PrismaClient } from "@prisma/client";
import { runAcquisitionJobsOnce, type ClaimedAcquisitionJob } from "../lib/acquisition-jobs";
import { verifyAcquisitionOwnerFairness, type FairnessRun } from "./verify-acquisition-owner-fairness";

const url = new URL(process.env.DATABASE_URL ?? "http://invalid");
if (!["postgresql:", "postgres:"].includes(url.protocol) || url.hostname !== "127.0.0.1" || url.pathname !== "/recognition_capacity_1386" ||
    process.env.MTG_LOCAL_QUEUE_REPLAY !== "1") {
  throw new Error("A dedicated local recognition_capacity_1386 database and explicit opt-in are required");
}
const db = new PrismaClient({log:[{level:"query",emit:"event"}]});
let queries = 0;
db.$on("query", () => queries++);

function stats(values:number[]) {
  const sorted = [...values].sort((a,b) => a-b);
  const at = (p:number) => Math.round(sorted[Math.ceil(sorted.length*p)-1]);
  return {n:values.length, median:at(.5), p95:at(.95)};
}

async function burst(runs:FairnessRun[], owners:string[], allocation:number[], serviceMs:number[]) {
  const id = randomUUID();
  const stages = ["ocr","visual","catalog","printing"].map(name => id + "-" + name);
  const finished = new Set<string>();
  const first = new Map<number,number>();
  const byRun = new Map(runs.map(r => [r.id,r]));
  const durations = stages.map(() => [] as number[]);
  const reads:number[] = [];
  const work = (r:FairnessRun, stage:number, versionKey:string) => ({
    stage:stages[stage], runId:r.id, artifactId:r.artifactId, candidateId:r.candidateId,
    candidateRevision:r.revision, versionKey, input:{},
  });
  // Seventy items spread over the busy owner's forty runs and ten for each peer.
  const queue = runs.slice(0,40);
  const jobs = Array.from({length:100},(_,i) =>
    work(i < 70 ? queue[i%40] : runs[40+Math.floor((i-70)/10)], 0, randomUUID()));
  queries = 0;
  await db.acquisitionProcessingJob.createMany({data:jobs});
  const start = performance.now();
  const nodeStart = process.cpuUsage();
  let stopped = false;
  async function worker(index:number, replica:number) {
    const stage = stages[index];
    while (!stopped && finished.size < jobs.length) {
      if (performance.now()-start > 90000) throw new Error("Replay deadline exceeded");
      const claimed:ClaimedAcquisitionJob[] = [];
      const result = await runAcquisitionJobsOnce(db,{[stage]:async(job) => {
        claimed.push(job);
        await delay(serviceMs[index]);
        return {fixture:true};
      }}, "replay-"+index+"-"+replica);
      if (!result.claimed) {
        await delay(30);
        continue;
      }
      assert.equal(result.complete,1);
      const [job] = claimed;
      const run = byRun.get(job.runId)!;
      const elapsed = performance.now()-start;
      durations[index].push(elapsed);
      if (index === stages.length-1) {
        assert(!finished.has(job.versionKey));
        finished.add(job.versionKey);
        if (!first.has(run.owner)) first.set(run.owner,elapsed);
      } else {
        await db.acquisitionProcessingJob.create({data:work(run,index+1,job.versionKey)});
      }
    }
  }
  async function concurrentReads() {
    while (!stopped && finished.size < jobs.length) {
      const tick = performance.now();
      await db.acquisitionSession.count({where:{ownerPlayerId:{in:owners}}});
      reads.push(performance.now()-tick);
      await delay(200);
    }
  }
  const tasks = [concurrentReads(), ...allocation.flatMap((n,i) =>
    Array.from({length:n}, (_,r) => worker(i,r)))];
  try {
    await Promise.all(tasks);
  } finally {
    stopped = true;
    await Promise.allSettled(tasks);
  }
  const queryCount = queries;
  const nodeCPU = process.cpuUsage(nodeStart);
  const makespan = Math.max(...durations[3]);
  assert.equal(finished.size,100);
  assert.equal(first.size,4);
  for (const stage of durations) assert.equal(stage.length,100);
  assert.equal(await db.acquisitionProcessingJob.count({where:{
    stage:{in:stages}, status:"COMPLETE",attempts:1,
  }}),400);
  console.log(JSON.stringify({allocation,serviceMs,queryCount,
    nodeCpuMs:Math.round((nodeCPU.user+nodeCPU.system)/1000), firstOwnerMs:stats([...first.values()]),
    completionMs:durations.map(stats), firstMs:Math.round(Math.min(...durations[3])),
    drainMs:Math.round(makespan), concurrentReadMs:stats(reads)}));
}

async function main() {
  assert.equal(await db.acquisitionProcessingJob.count(),0,"Use a fresh disposable database");
  await verifyAcquisitionOwnerFairness(db,async(runs,owners) => {
    // 1/100 wall-time proxies from #1386. Catalog timing includes orchestration.
    // The second scenario asks what happens if both image steps halve in cost.
    for (const service of [[110,88,158,191],[110,44,158,96]]) {
      for (const allocation of [[6,1,1,1],[5,2,1,1],[5,1,1,2],[5,1,2,1]]) {
        await burst(runs,owners,allocation,service);
      }
    }
  });
  assert.equal(await db.acquisitionProcessingJob.count(),0);
}

main().catch(error => {console.error(error);process.exitCode=1;}).finally(()=>db.$disconnect());
