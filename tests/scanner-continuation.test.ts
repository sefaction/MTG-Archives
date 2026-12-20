import assert from "node:assert/strict";
import test from "node:test";
import { currentScannerContinuation, type ScannerContinuation } from "../lib/scanner-continuation";
import { newScanBatchDefaults, type AcquisitionDefaults } from "../lib/acquisition-review";
import type { StorageLocation } from "../lib/storage-sections";

const previous: ScannerContinuation = { ownerPlayerId: "owner", locationId: "box", section: "A", defaults: { finish: "NONFOIL", condition: "NM" },
  scanner: { agentId: "fixture", deviceId: "fixture", loadedCount: null, operatorLoadedSimplexFronts: true,
    settings: { dpi: 600, widthInches: 2.6, heightInches: 3.6, horizontalPlacement: "Start", duplex: false,
      color: "RGB", autoCrop: false, deskew: false, removeBlank: false } } };
const location: StorageLocation = { id: "box", name: "Current", sections: [{ name: "A", capacity: 72, quantity: 71 }] };

test("continuation is a preference against current locations, not a capacity snapshot", () => {
  assert.equal(currentScannerContinuation(previous, [location]).setup, previous);
  assert.equal(currentScannerContinuation(previous, []).setup, null);
  assert.equal("target" in previous, false);
});
test("removed section needs a new choice without losing scanner/default preferences", () => {
  const result = currentScannerContinuation(previous, [{ ...location, sections: [] }]);
  assert.equal(result.setup?.section, ""); assert.equal(result.setup?.scanner, previous.scanner);
  assert.equal(result.setup?.defaults, previous.defaults); assert.match(result.message, /section is unavailable/);
});

test("fixed-count preferences keep the chosen limit without copying target or readiness", () => {
  const fixed = {...previous, batchLimit: 15};
  const current = currentScannerContinuation(fixed, [location]);
  assert.equal(current.setup?.section, "A"); assert.equal(current.setup?.batchLimit, 15);
  assert.match(current.message, /15-card limit/);
  assert.equal("target" in current.setup!, false);
  assert.equal(current.setup?.scanner.loadedCount, null);
  assert.equal(currentScannerContinuation(fixed, []).setup, null);
  const removed = currentScannerContinuation(fixed, [{...location, sections: []}]);
  assert.equal(removed.setup?.section, ""); assert.equal(removed.setup?.batchLimit, 15);
});

test("every new batch starts non-foil and preserves the other choices from the previous batch", () => {
  for (const finish of ["FOIL", "ETCHED", "UNKNOWN", "NONFOIL"] as const) {
    const previous: AcquisitionDefaults = { finish, condition: "LP", language: "fr", openerPlayerId: "opener" };
    assert.deepEqual(newScanBatchDefaults(previous), { ...previous, finish: "NONFOIL" });
    assert.equal(previous.finish, finish);
  }
  assert.equal(newScanBatchDefaults().finish, "NONFOIL");
});
