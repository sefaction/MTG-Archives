import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync("components/DeckListEditor.tsx", "utf8");
const copies = readFileSync("components/DeckMyCopies.tsx", "utf8");
const drawer = readFileSync("components/DeckCardDrawer.tsx", "utf8");
const deckPage = readFileSync("app/decks/[deckId]/page.tsx", "utf8");

test("individual and bulk copies show their place, section and finish", () => {
  assert.match(deckPage, /locationSection: true/);
  assert.match(deckPage, /foilStatus: true/);
  assert.match(deckPage, /locationSection: item\.locationSection/);
  assert.match(deckPage, /foilStatus: item\.foilStatus/);
  assert.match(source, /source: deckCommitSourceLabel\(option\)/);
  assert.match(copies, /\[copy\.locationName, copy\.locationSection\?\.trim\(\)\]/);
  assert.match(copies, /finishes\[copy\.foilStatus\]/);
});

test("My copies puts in and takes out through the checked server action", () => {
  assert.match(copies, /movePhysicalDeckCopy\(direction, fd\)/);
  for (const field of ["deckId", "deckCardId", "inventoryItemId", "sourceRevision", "quantity"])
    assert.match(copies, new RegExp(`fd\\.set\\("${field}"`));
  assert.match(copies, /move\("pull", fd/);
  assert.match(copies, /move\("return", fd/);
});

test("My copies is only offered to someone who keeps copies in this deck, and explains itself when empty", () => {
  assert.match(source, /canEdit && moveRow && <DeckMoveWorkspace/);
  assert.match(source, /showCopies=\{showPrivateInventory\}/);
  assert.match(deckPage, /showPrivateInventory=\{canEdit && inventoryCommitmentEnabled\}/);
  assert.match(drawer, /if \(showCopies\) tabs\.push\(\["copies", "My copies"\]\)/);
  assert.match(copies, /The deck already has/);
  assert.match(copies, /You have no free copies\./);
  assert.match(copies, /No real copies are in the deck yet\./);
});

test("basic lands count as covered but can still be put in", () => {
  assert.match(copies, /row\.isBasicLand && inDeck < row\.quantity\) return "Basic land"/);
  assert.match(source, /Boolean\(row\.isBasicLand\)[\s\S]*row\.commitmentMissing <= 0/);
  assert.match(copies, /const needed = Math\.max\(0, row\.commitmentMissing\)/);
});

test("deck health cards distinguish effective coverage from physical inventory", () => {
  assert.match(deckPage, /editorRows\.filter\(row => isDeckTotalSection\(row\.section\)\)/);
  assert.match(deckPage, /summarizeEffectiveDeckCoverage\(countedRows\)/);
  assert.match(deckPage, /label="Your copies in the deck"/);
  assert.match(deckPage, /basic lands assumed/);
  assert.match(deckPage, /coverageTotals\.physicallyCommitted/);
  assert.match(deckPage, /coverageTotals\.assumedBasicLandCommitted/);
});

test("copies to put in list the exact printing first and name other printings", () => {
  assert.match(copies, /function sortedCommitOptions/);
  assert.match(copies, /a\.matchType === "exact" \? -1 : 1/);
  assert.match(copies, /a\.locationName\.localeCompare\(b\.locationName\)/);
  assert.match(copies, /a\.collectorNumber\.localeCompare\(b\.collectorNumber\)/);
  assert.match(copies, /copy\.matchType === "other" \? " · other printing" : ""/);
});

test("putting copies in never offers more than that place has or the deck still needs", () => {
  assert.match(copies, /const most = Math\.min\(copy\.quantity, needed\)/);
  assert.match(copies, /max=\{most\}/);
  assert.match(copies, /count < 1 \|\| count > most/);
});

test("taking copies out asks where they go and is capped at what is in the deck", () => {
  assert.match(copies, /max=\{copy\.quantity\}/);
  assert.match(copies, /name="sourceRevision" value=\{copy\.revision\}/);
  assert.match(copies, /<DeckStorageDestination locations=\{returnLocations\}/);
  assert.match(copies, /Take out of deck/);
  // Removing a card that has copies in the deck goes through the form that places them.
  assert.match(drawer, /showCopies && \(left < row\.committedQuantity \|\| proxies\)/);
  assert.match(copies, /<form action=\{removeDeckCard\}/);
});

test("deck bulk tools include selected committed inventory return workflow", () => {
  assert.match(source, /function returnSelectedCommitted/);
  assert.match(source, /\/api\/decks\/\$\{deckId\}\/return-committed/);
  assert.match(source, /actionControls\?: ReactNode/);
  assert.match(
    source,
    /<DeckWorkspaceDialog workspace\s+title="Selection & printing tools"/,
  );
  assert.match(source, /Take selected copies out/);
  assert.match(source, /destinationLocationId: returnDestinationId/);
  assert.match(
    source,
    /\$\{result\.skippedRows\} selected cards had none in the deck/,
  );
});

test("deck list rows stay compact and delegate details to a responsive drawer", () => {
  assert.match(source, /<DeckCardDrawer/);
  assert.match(drawer, /<CardDrawer target=\{\{ name: row\.cardName, cardId: row\.card\?\.id \}\} onClose=\{close\}/);
  assert.match(drawer, /useFormDiscardGuard\(forms,/);
  const dialog = readFileSync("components/DeckWorkspaceDialog.tsx", "utf8");
  assert.match(dialog, /<dialog/);
  assert.match(dialog, /showModal\(\)/);
  assert.match(dialog, /w-full max-w-2xl/);
  assert.match(source, /<th className="px-2 py-1\.5">Qty<\/th>/);
  assert.match(source, /<th className="px-2 py-1\.5">Mana<\/th>/);
  assert.match(source, /<th className="px-2 py-1\.5">Type<\/th>/);
  assert.match(source, /<th className="px-2 py-1\.5">Owned<\/th>/);
  assert.match(source, /<th className="px-2 py-1\.5">In deck<\/th>/);
  assert.match(source, /<th className="px-2 py-1\.5">Price<\/th>/);
  assert.match(source, /function ownedStatusBadge/);
  assert.match(source, /<th className="px-2 py-1\.5">Section<\/th>/);
  const textRow = source.slice(
    source.indexOf("function TextDeckRow"),
    source.indexOf("function VisualDeckView"),
  );
  assert.doesNotMatch(textRow, /Use owned printing/);
  assert.doesNotMatch(textRow, /Use cheapest printing/);
});

test("deck builder resolves explicit and account views and retains compact multi-column rendering", () => {
  assert.match(source, /mode\.value === browseParams\.get\("deckView"\)/);
  assert.match(source, /wanted === "spoiler" \? "grid" : wanted/);
  assert.match(source, /function CompactDeckView/);
  assert.match(source, /sm:columns-2/);
  assert.match(source, /2xl:columns-3/);
  assert.match(source, /label: "Compact text"/);
  assert.match(source, /label: "Detailed table"/);
});

test("the card drawer keeps one task per tab, with count and section always on top", () => {
  assert.match(drawer, /role="tablist"/);
  for (const label of ["Card", "My copies", "Printing", "Notes and tags"]) assert.ok(drawer.includes(`"${label}"`), label);
  assert.ok(drawer.indexOf("<DeckRowStepper") < drawer.indexOf('role="tablist"'));
  assert.match(copies, /export function commitmentBadge/);
  assert.match(source, /function isFullyCommitted/);
  assert.match(source, /function listStatusBadges/);
  assert.match(source, /function listOwnershipBadge/);
  assert.match(copies, /Ready to put in/);
});

test("moving between sections checks the entry has not changed, and physical moves live in My copies", () => {
  const workspace = source.slice(source.indexOf("function DeckMoveWorkspace"), source.indexOf("function OptimizationPreview"));
  assert.match(workspace, /DeckWorkspaceDialog workspace/);
  assert.match(workspace, /destinationLocationSection: fd.get/);
  assert.match(workspace, /expectedSection: row.section/);
  assert.doesNotMatch(workspace, /movePhysicalDeckCopy/);
  assert.match(copies, /<AddRealCopyToDeck/);
  assert.match(drawer, /<DeckPrintingTab/);
});
