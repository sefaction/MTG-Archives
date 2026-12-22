// Diagnostics live outside the persisted evidence, reuse keys and native protocol.
// One allow-listed summary per attempt, never a job id, owner, error or OCR text.
type Result = "COMPLETE" | "SUPERSEDED" | "STALE_LEASE" | "PENDING" | "FAILED" | "ERROR";
const stages = ["photo-canonical-v1", "photo-recognition-v1", "photo-visual-retrieval-v1",
  "photo-catalog-reconciliation-v1", "photo-printing-evidence-v1"] as const;
type Stage = typeof stages[number];
export const timingStage = (name: string) => stages.find(stage => stage === name);
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}
const ms = (n: number) => Math.max(0, Math.round(n));
export function attemptTiming(
  job: {stage:string; attempts:number; availableAt:Date; createdAt:Date},
  result:Result, output:unknown, times:{
    claimStart:number; claimMs:number; handlerMs:number; publishMs:number; admissionMs?:number
  },
) {
  const stage=timingStage(job.stage);
  if (!stage) return;
  const row = record(output);
  const printing = stage === "photo-printing-evidence-v1";
  const visual = stage === "photo-visual-retrieval-v1";
  const native = record(printing ? row.printingNative : visual ? row.visual :
    stage === "photo-recognition-v1" ? row.native : undefined);
  const reused = (printing || visual) && record(printing ? row.printingExecution : row.visualExecution).reused === true;
  const strategy = record(native.retrieval).strategy;
  // A recovered expired lease has no surviving timestamp for when it expired.
  // Never charge its previous processing time to the current eligible wait.
  const readyAt = Math.max(job.createdAt.getTime(),job.availableAt.getTime());
  return {
    event:"recognition-timing",stage,result,reused,attempt:job.attempts,
    admissionMs:times.admissionMs === undefined ? null : ms(times.admissionMs),
    eligibleWaitMs:job.attempts === 1 ? ms(times.claimStart-readyAt) : null,
    claimMs:ms(times.claimMs),handlerMs:ms(times.handlerMs),publishMs:ms(times.publishMs),
    nativeMs:!reused && typeof native.milliseconds === "number" ? ms(native.milliseconds) : null,
    faces:printing && Array.isArray(native.candidates) ? native.candidates.length : null,
    strategy:strategy==="EXACT_CANDIDATES" || strategy==="FULL_INDEX" || strategy==="FALLBACK_FULL_INDEX" ? strategy : null,
  };
}

export function emitTiming(value:unknown) {
  if (value && process.env.ACQUISITION_TIMINGS === "1")
    console.log(JSON.stringify(value));
}
export type TimingStage = Stage;
