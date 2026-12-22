import { PrismaClient } from "@prisma/client";
import { createHandoffPoll } from "../lib/acquisition-handoff-poll";
import { randomUUID } from "node:crypto";
import { setTimeout } from "node:timers/promises";
import { z } from "zod";
import { runAcquisitionNativeProcess } from "../lib/acquisition-native-process";
import { AcquisitionNativeStream } from "../lib/acquisition-native-stream";
import { runAcquisitionJobsOnce } from "../lib/acquisition-jobs";
import { enqueueReadyPrinting, observeAcquisitionPrinting } from "../lib/acquisition-printing-worker";
import { PRINTING_STAGE } from "../lib/acquisition-printing";
import { AcquisitionNativeGeneration } from "../lib/acquisition-native-generation";
import { observeNativeFailure } from "../lib/acquisition-native-failure";

import { performance } from "node:perf_hooks";
import { printingWorkerFailure, type PrintingWorkerPhase } from "../lib/acquisition-printing-stop-diagnostics";

const db = new PrismaClient();
const program = "/app/tools/acquisition-runtime/printing_worker.py";
const observeFailure = observeNativeFailure("printing");
const generation = new AcquisitionNativeGeneration(
  async () => z.object({digest: z.string().regex(/^[a-f0-9]{64}$/),
    manifest: z.string().regex(/^(index|manifest-[a-f0-9]{64})\.json$/)}).parse(
    await runAcquisitionNativeProcess("python", [program, "--describe"], Buffer.alloc(0), AbortSignal.timeout(30000), observeFailure)),
  descriptor => new AcquisitionNativeStream("python", [program, "--stream", "--manifest", descriptor.manifest], 10 * 1024 * 1024 + 65536, observeFailure),
  (event, descriptor) => console.log(JSON.stringify({event: `printing-generation-${event}`, model: descriptor?.digest})),
);
const startedAt = performance.now();
let phase: PrintingWorkerPhase = "PRIVILEGES", phaseStartedAt = startedAt;
function enterPhase(next: PrintingWorkerPhase) { phase = next; phaseStartedAt = performance.now(); }
function reportFailure(error: unknown) {
  const now = performance.now();
  console.error(JSON.stringify(printingWorkerFailure(phase,error,now-startedAt,now-phaseStartedAt)));
  process.exitCode = 1;
}
let stopped = false;
process.on("SIGTERM", ()=>{stopped = true;});
process.on("SIGINT", ()=>{stopped = true;});
async function main() {
  if (process.platform !== "linux" || process.getuid?.() !== 0)
    throw new Error("Use the isolated Linux printing runtime with privilege separation");
  const workerId = `printing-${randomUUID()}`;
  const poll = createHandoffPoll(db);
  do {
    enterPhase("REFRESH_GENERATION");
    await generation.refresh();
    if (!generation.current) {
      enterPhase("WAIT_GENERATION");
      if (process.argv.includes("--once")) throw new Error("Verified generation unavailable");
      await setTimeout(1000); continue;
    }
    const {descriptor, native} = generation.current;
    enterPhase("ADMISSION");
    const admissionStart = process.env?.ACQUISITION_TIMINGS === "1" ? performance.now() : undefined;
    await poll(descriptor.digest, () => enqueueReadyPrinting(db, descriptor.digest));
    let inferenceRequests = 0, reuseHits = 0;
    enterPhase("PROCESSING");
    const result = await runAcquisitionJobsOnce(db, {
      [PRINTING_STAGE]: async (job, signal) => {
        const output = await observeAcquisitionPrinting(db, job, signal, descriptor.digest, {
          request: async (frame, currentSignal) => {
            inferenceRequests++;
            const raw = await native.request(frame, currentSignal);
            // Schema parsing strips these optional counters before persistence.
            const timing = (raw as {referenceTiming?:Record<string, unknown>} | null)?.referenceTiming;
            if (process.env.ACQUISITION_TIMINGS === "1" && timing) {
              const keys = ["memoryHits","prepared","computed","loadMs","computeMs"];
              const metrics = Object.fromEntries(keys.flatMap(key => {
                const value = timing[key];
                return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? [[key, value]] : [];
              }));
              console.log(JSON.stringify({event:"printing-features", ...metrics}));
            }
            return raw;
          },
        });
        if ((output.printingExecution as {reused: boolean}).reused) reuseHits++;
        return output;
      },
    }, workerId, {...(admissionStart === undefined ? {} : {admissionMs: performance.now() - admissionStart}), timeoutMs: 120000, leaseMs: 180000});
    if (result.claimed) console.log(JSON.stringify({event: "printing-stage", ...result, inferenceRequests, reuseHits}));
    if (!stopped && !process.argv.includes("--once")) {
      enterPhase("IDLE_WAIT");
      await setTimeout(result.claimed ? 100 : 1000);
    }
  } while (!stopped && !process.argv.includes("--once"));
}
main().catch(reportFailure).finally(async ()=>{
  enterPhase("SHUTDOWN_NATIVE");
  try { await generation.shutdown(); } catch (error) { reportFailure(error); }
  enterPhase("SHUTDOWN_DATABASE");
  try { await db.$disconnect(); } catch (error) { reportFailure(error); }
});
