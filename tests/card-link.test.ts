import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import type { Card } from "@prisma/client";
import { cardDrawerRow } from "../lib/card-drawer-row";

// Brian's rule (#1437): clicking a card anywhere opens the same card drawer.

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : /\.tsx$/.test(name) ? [path] : [];
  });
}

test("only the shared drawer and request dialogs open the drawer frame directly", () => {
  // CardLink/CardDrawer wrap Inventory's drawer; card requests are request lists, not card details.
  const allowed = new Set(["components/CardLink.tsx", "components/InventoryBrowser.tsx", "components/CardRequestList.tsx"]);
  const direct = [...sources("components"), ...sources("app")]
    .map(path => path.replaceAll("\\", "/"))
    .filter(path => !allowed.has(path) && /<CardDetailDrawer\b/.test(readFileSync(path, "utf8")));
  assert.deepEqual(direct, [], "use CardLink or CardDrawer so every card opens the same drawer");
});

test("the card link opens Inventory's drawer with the page's own details", () => {
  const link = readFileSync("components/CardLink.tsx", "utf8");
  assert.match(link, /import\("\.\/InventoryBrowser"\)\.then\(module => module\.InventoryCardDetails\)/);
  // The page's own tools sit outside the loading switch, so they keep their state.
  assert.match(link, /\{below \? <div className="mt-4 space-y-4 text-sm">\{below\}<\/div> : null\}\n  <\/CardDetailDrawer>/);
  assert.match(link, /fetch\("\/api\/cards\/drawer\?"/);
  const inventory = readFileSync("components/InventoryBrowser.tsx", "utf8");
  assert.match(inventory, /\{context \?\? \(row\.catalog \? null : <InventoryDetailPanel/);
  assert.match(inventory, /return bare \? content : \(/);
});

test("a catalog card becomes a drawer row without a stack of its own", () => {
  const card = {
    id: "card-1", name: "Lightning Bolt", setCode: "lea", setName: "Alpha", collectorNumber: "161", rarity: "common",
    manaCost: "{R}", typeLine: "Instant", oracleText: "Lightning Bolt deals 3 damage to any target.",
    colorIdentity: ["R"], colors: ["R"], keywords: [], cardFaces: null, allParts: null, layout: "normal", manaValue: 1,
    prices: { usd: "450.00", usd_foil: null }, imageUris: { normal: "https://example.test/bolt.jpg" }, imageUri: null,
    legalities: { commander: "legal" }, power: null, toughness: null, loyalty: null, defense: null, artist: "Christopher Rush",
    releasedAt: new Date("1993-08-05T00:00:00Z"), scryfallUri: "https://scryfall.test/bolt",
  } as unknown as Card;
  const row = cardDrawerRow(card, { finish: "NONFOIL" });
  assert.equal(row.catalog, true);
  assert.equal(row.quantity, 0);
  assert.equal(row.displayMode, "exact");
  assert.equal(row.setCode, "LEA");
  assert.equal(row.imageUri, "https://example.test/bolt.jpg");
  assert.equal(row.oracleText, card.oracleText);
  assert.equal(row.legalities?.commander, "legal");
  assert.equal(row.releasedAt, "1993-08-05");
  assert.equal(cardDrawerRow(card, { grouped: true }).displayMode, "grouped");
});

test("cards on trade, scan, deck, wishlist and dashboard surfaces open the drawer", () => {
  for (const [path, pattern] of [
    ["components/TradeBuilder.tsx", /<CardLink \{\.\.\.cardTarget\(item\)\} \/>/],
    ["components/TradeDeskMatches.tsx", /<CardLink name=\{row\.item\.cardName\}/],
    ["components/TradePullList.tsx", /<CardLink name=\{row\.name\} cardId=\{row\.cardId\} \/>/],
    ["components/TradeCardPreview.tsx", /<CardDrawer\b/],
    ["components/AcquisitionCapture.tsx", /reviewMode === "advanced" \|\| !photo \|\| photo\.purgedAt/],
    ["components/AcquisitionReviewControls.tsx", /<CardLink name=\{selected\.name\} cardId=\{selected\.id\} \/>/],
    ["components/AcquisitionBulkReview.tsx", /<CardLink name=\{printing\.name\}/],
    ["components/BulkCleanup.tsx", /<CardLink name=\{row\.name\} cardId=\{row\.cardId\} \/>/],
    ["components/AcquisitionCommitControls.tsx", /<CardLink name=\{c\.name\}/],
    ["components/PairedScanReview.tsx", /<CardLink name=\{chosen\.name\} cardId=\{chosen\.cardId\} \/>/],
    ["components/WishCategoryTable.tsx", /<CardDrawer row=\{row\}/],
    ["components/WishlistTable.tsx", /<CardDrawer target=/],
    ["components/DeckListEditor.tsx", /<CardDrawer target=/],
    ["components/CardHunt.tsx", /<CardLink name=\{line\.request\.name\}/],
    ["components/CollectorView.tsx", /<CardLink \{\.\.\.\{/],
    ["app/dashboard/page.tsx", /<CardLink name=\{item\.card\.name\} cardId=\{item\.cardId\} \/>/],
  ] as const) assert.match(readFileSync(path, "utf8"), pattern, path);
});
