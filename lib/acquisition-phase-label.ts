import type { AcquisitionPhase } from "@prisma/client";

/** What a scan batch's phase reads as on every page; the same words as Scan batches. */
const labels: Record<AcquisitionPhase, string> = {
  DRAFT: "Not started",
  CAPTURING: "Scanning",
  PAUSED: "Waiting for refill",
  STOPPING: "Finishing accepted load",
  COMPLETE: "Closed",
  CANCELLED: "Cancelled",
};

export function acquisitionPhaseLabel(phase: AcquisitionPhase | string) {
  return labels[phase as AcquisitionPhase] ?? phase.charAt(0) + phase.slice(1).toLowerCase();
}
