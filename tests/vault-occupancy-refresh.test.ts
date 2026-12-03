import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const page = readFileSync("app/inventory/page.tsx", "utf8");
const browser = readFileSync("components/InventoryBrowser.tsx", "utf8");

test("bulk moves return and apply fresh source and destination occupancy", () => {
  const refresh = page.slice(page.indexOf("const refreshedLocations ="), page.indexOf("...result,", page.indexOf("const refreshedLocations =")));
  assert.match(refresh, /scannerCapacityDestinations\(prisma, await getStorageLocations\(/);
  assert.match(refresh, /location\.id === destinationLocationId/);
  assert.match(refresh, /location\.id === sourceLocationIdRaw/);
  assert.match(page, /refreshedLocations,/);
  assert.match(browser, /refreshedLocations\?: StorageLocation\[\]/);
  assert.match(browser, /setLiveStorageLocations\(\(current\) =>/);
  assert.match(browser, /refreshed\.get\(location\.id\) \?\? location/);
});
