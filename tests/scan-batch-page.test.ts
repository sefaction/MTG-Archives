import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const scanPage = readFileSync("app/imports/scan/page.tsx", "utf8");
const capture = readFileSync("components/AcquisitionCapture.tsx", "utf8");
const actions = readFileSync("components/AcquisitionBatchActions.tsx", "utf8");
const list = readFileSync("app/imports/batches/page.tsx", "utf8");

test("a batch page is titled for its batch and leads back to Scan batches", () => {
  assert.match(scanPage, /batch \? `Batch \$\{batch\.batchNumber\}` : "Scan cards"/);
  assert.match(scanPage, /href="\/imports\/batches">Back to Scan batches</);
});

test("a batch can be cancelled or trashed from its own page, and a closed one is not offered Cancel", () => {
  assert.match(capture, /<AcquisitionBatchActions id=\{batchId\}/);
  assert.match(actions, /closed \? null : <button className=\{button\} disabled=\{busy\} onClick=\{\(\) => setConfirm\("cancel"\)\}>Cancel batch/);
  assert.match(list, /closed=\{!batch\.pending && !batch\.cancelled\}/);
});

test("Scan batches uses the shared tabs, search button and one main action", () => {
  assert.match(list, /<SectionTabs label="Batch status"/);
  assert.match(list, /<BrowseSubmitButton className=\{button\} pendingLabel="Searching…">Search<\/BrowseSubmitButton>/);
  assert.match(list, /<a className=\{primary\} href="\/imports\/scan\?input=scanner#new-scan-batch">New scanner batch<\/a>/);
});
