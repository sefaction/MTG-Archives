import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const schema = readFileSync("prisma/schema.prisma", "utf8");
const migration = readFileSync(
  "prisma/migrations/20260814120000_commander_league_subapp/migration.sql",
  "utf8",
);
const deckMigration = readFileSync(
  "prisma/migrations/20260814160000_commander_league_decks/migration.sql",
  "utf8",
);
const deckMonthMigration = readFileSync(
  "prisma/migrations/20260814190000_commander_league_deck_month/migration.sql",
  "utf8",
);
const sharedDeckMigration = readFileSync(
  "prisma/migrations/20260814220000_commander_league_shared_decks/migration.sql",
  "utf8",
);
const actions = readFileSync("app/league/actions.ts", "utf8");
const gameService = readFileSync("lib/league-game.ts", "utf8");
const archiveDeckActions = readFileSync("app/decks/actions.ts", "utf8");
const dashboard = readFileSync("app/league/[leagueId]/page.tsx", "utf8");
const deckLibrary = readFileSync(
  "app/league/[leagueId]/decks/page.tsx",
  "utf8",
);
const leagueNav = readFileSync("lib/league-menu.ts", "utf8");
const leagueStats = readFileSync(
  "app/league/[leagueId]/stats/page.tsx",
  "utf8",
);
const leagueDeckRoute = readFileSync(
  "app/league/[leagueId]/decks/[deckId]/page.tsx",
  "utf8",
);
const archiveDeckBuilder = readFileSync("app/decks/[deckId]/page.tsx", "utf8");
const deckListEditor = readFileSync("components/DeckListEditor.tsx", "utf8");
const deckCardPicker = readFileSync("components/DeckCardPicker.tsx", "utf8");
const deckImportPanel = readFileSync("components/DeckImportPanel.tsx", "utf8");
const leagueCardSearch = readFileSync(
  "app/api/league/card-search/route.ts",
  "utf8",
);
const leagueInventoryScope = readFileSync(
  "lib/commander-league-inventory.ts",
  "utf8",
);
const deckImportResolver = readFileSync(
  "app/api/decks/import/resolve/route.ts",
  "utf8",
);
const deckIndex = readFileSync("app/decks/page.tsx", "utf8");
const archiveDashboard = readFileSync("app/dashboard/page.tsx", "utf8");

test("commander league uses an isolated modern domain model", () => {
  for (const model of [
    "CommanderLeague",
    "CommanderLeagueMember",
    "CommanderLeagueRound",
    "CommanderLeagueGame",
    "CommanderLeagueGameParticipant",
    "CommanderLeagueDeckSubmission",
    "CommanderLeagueDeckSnapshotCard",
    "CommanderLeagueLocation",
  ]) {
    assert.match(schema, new RegExp(`model ${model}\\b`));
    assert.match(migration, new RegExp(`CREATE TABLE "${model}"`));
  }
  assert.doesNotMatch(actions, /prisma\.(league|season|round|pointEvent)\b/);
});

test("game entry freezes decks without inventory commitment", () => {
  assert.match(gameService, /deckSubmission:\s*\{/);
  assert.match(gameService, /cards:\s*\{/);
  assert.match(actions, /recordLeagueGame\(tx, user\.id/);
  assert.doesNotMatch(actions + gameService, /moveInventory|commitDeck|InventoryAudit/);
  assert.match(dashboard, /immutable (?:game )?snapshot/i);
});

test("league numeric bounds explicitly reject NaN and fractional values", () => {
  assert.match(actions, /!Number\.isInteger\(year\)/);
  assert.match(actions, /!Number\.isInteger\(participantCount\)/);
  assert.match(gameService, /!Number\.isInteger\(position\)/);
});

test("successful game entry clears stale validation query feedback", () => {
  const gameAction = actions.slice(
    actions.indexOf("export async function createLeagueGame"),
  );
  assert.match(
    gameAction,
    /revalidatePath\(`\/league\/\$\{leagueId\}`\);\s*redirect\(`\/league\/\$\{leagueId\}\?view=history`\);/,
  );
});

test("league metadata is isolated while deck contents use the Archive deck domain", () => {
  assert.match(schema, /model CommanderLeagueDeck\b/);
  assert.doesNotMatch(schema, /model CommanderLeagueDeckCard\b/);
  assert.match(deckMigration, /CREATE TABLE "CommanderLeagueDeck"/);
  assert.match(deckMigration, /CREATE TABLE "CommanderLeagueDeckCard"/);
  assert.match(actions, /tx\.commanderLeagueDeck\.create/);
  assert.match(actions, /tx\.deck\.create/);
  assert.match(actions, /archiveDeckId: archiveDeck\.id/);
  assert.match(gameService, /sourceLeagueDeckId: deck\.id/);
  assert.match(gameService, /deck\.archiveDeck\.cards/);
  assert.match(schema, /archiveDeckId\s+String\s+@unique/);
  assert.match(sharedDeckMigration, /INSERT INTO "Deck"/);
  assert.match(sharedDeckMigration, /'PUBLIC'::"Visibility"/);
  assert.match(sharedDeckMigration, /INSERT INTO "DeckCard"/);
  assert.match(sharedDeckMigration, /DROP TABLE "CommanderLeagueDeckCard"/);
  assert.match(
    deckLibrary,
    /Build with printings from linked public locations/,
  );
  assert.match(leagueNav, /\/decks/);
});

test("league decks get their month when they are submitted, not when they are created", () => {
  assert.match(schema, /model CommanderLeagueDeck \{[^}]*roundId\s+String\?/);
  assert.match(schema, /@@unique\(\[memberId, roundId\]\)/);
  assert.match(deckMonthMigration, /CommanderLeagueDeck_memberId_roundId_key/);
  assert.match(deckLibrary, /<NewDeckSource/);
  assert.doesNotMatch(deckLibrary, /name="roundId"/);
  assert.match(gameService, /deck\.roundId && deck\.roundId !== roundId/);
});

test("league decks open the exact Archive builder and retain its tools", () => {
  assert.match(
    leagueDeckRoute,
    /redirect\(`\/decks\/\$\{deck\.archiveDeckId\}`\)/,
  );
  assert.match(archiveDeckBuilder, /<DeckToolsNav/);
  assert.match(archiveDeckBuilder, /<DeckListEditor/);
  assert.match(archiveDeckBuilder, /<DeckCardPicker/);
  assert.match(archiveDeckBuilder, /commanderLeagueDeck/);
  assert.match(archiveDeckBuilder, /inventoryCommitmentEnabled/);
  assert.match(deckListEditor, /showPrivateInventory/);
  assert.match(deckCardPicker, /inventoryCommitmentEnabled/);
  assert.match(deckImportPanel, /inventoryCommitmentEnabled/);
});

test("league deck policy enforces public visibility, no commitment, and match locking", () => {
  assert.match(actions, /visibility: "PUBLIC"/);
  assert.match(actions, /format: "COMMANDER"/);
  assert.match(
    archiveDeckActions,
    /deck\.commanderLeagueDeck\?\.submissions\.length/,
  );
  assert.match(archiveDeckActions, /rejectLeagueInventoryCommitment/);
  assert.match(
    archiveDeckActions,
    /visibility: deck\.commanderLeagueDeck \? Visibility\.PUBLIC : visibility/,
  );
  assert.match(deckIndex, /commanderLeagueDeck: \{ is: null \}/);
});

test("every league deck printing path is scoped to linked League inventory", () => {
  assert.match(archiveDeckBuilder, /api\/league\/card-search/);
  assert.match(deckCardPicker, /cardSearchEndpoint/);
  assert.match(deckListEditor, /cardSearchEndpoint/);
  assert.match(deckImportPanel, /cardSearchEndpoint/);
  assert.match(leagueCardSearch, /leagueId/);
  assert.match(leagueCardSearch, /searchDeckCardPrintings\(\{/);
  assert.match(leagueInventoryScope, /commanderLeagueLinks/);
  assert.match(archiveDeckActions, /requireLeaguePrinting/);
  assert.match(deckImportResolver, /commanderLeagueDeck\?\.leagueId/);
});

test("league app exposes standings, card stats, public locations, and dashboard entry", () => {
  assert.match(dashboard, /Standings/);
  assert.doesNotMatch(dashboard, /Most-played cards/);
  assert.doesNotMatch(dashboard, /Unique cards used/);
  assert.match(leagueStats, /Most-played cards/);
  assert.match(dashboard, /League inventory locations/);
  assert.match(archiveDashboard, /<Nav/);
  const navigation = readFileSync("components/ArchiveNavigation.tsx", "utf8");
  assert.match(navigation, /\["\/league", "Commander League"\]/);
});

test("league analytics exposes overall and per-player deck trends", () => {
  assert.match(leagueNav, /\/stats/);
  assert.match(leagueStats, /Overall league/);
  assert.match(leagueStats, /Most-played cards/);
  assert.match(leagueStats, /Most-played commanders/);
  assert.match(leagueStats, /Monthly deck trends/);
  assert.match(leagueStats, /Mana curve/);
  assert.match(leagueStats, /Deck composition/);
  assert.match(leagueStats, /Commander win rate/);
  assert.match(leagueStats, /Color win rate/);
  assert.match(leagueStats, /Card win rate/);
  assert.match(leagueStats, /Signature cards/);
  assert.match(leagueStats, /Set usage trends/);
});
