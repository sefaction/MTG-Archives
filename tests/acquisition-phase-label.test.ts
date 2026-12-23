import assert from "node:assert/strict";
import test from "node:test";
import { acquisitionPhaseLabel } from "../lib/acquisition-phase-label";
import { acquisitionBatchSegments } from "../lib/acquisition-batch-state";

test("scan batches use one set of words for phases and card states", () => {
  assert.equal(acquisitionPhaseLabel("CAPTURING"), "Scanning");
  assert.equal(acquisitionPhaseLabel("COMPLETE"), "Closed");
  // The batch list bar uses the batch view's chip names.
  assert.deepEqual(acquisitionBatchSegments(5, { queued: 1, evaluated: 1, confirmed: 1, inventory: 1, ignored: 1 }).map(stage => stage.label),
    ["Checking", "To review", "Ready to add", "Added", "Ignored"]);
});
