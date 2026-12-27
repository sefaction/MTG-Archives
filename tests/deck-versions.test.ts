import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { deckFullName, deckListDifference, differenceLabel, requireMainDeck, withMainLeague } from "@/lib/deck-versions";
import { publicDeckWhere } from "@/lib/decks";

const row = (cardName: string, quantity = 1, section = "MAINBOARD", oracleId: string | null = cardName) => ({ cardName, quantity, section, oracleId });

test("a version is compared with Main by card, not by printing, row or maybeboard", () => {
  const main = [row("Sol Ring"), row("Forest", 10), row("Llanowar Elves")];
  assert.equal(differenceLabel(deckListDifference(main, main)), "Same as Main");
  assert.equal(differenceLabel(deckListDifference(main, [row("Sol Ring"), row("Forest", 6), row("Forest", 4), row("Elvish Mystic")])), "1 swap from Main");
  assert.equal(differenceLabel(deckListDifference(main, [...main, row("Maybe", 1, "MAYBEBOARD")])), "Same as Main");
  assert.deepEqual(deckListDifference(main, [row("Sol Ring"), row("Forest", 12)]), { added: 2, cut: 1 });
  assert.equal(differenceLabel({ added: 2, cut: 0 }), "2 added");
});

test("a version takes its League rules from Main but is never locked by Main's games", () => {
  const league = { leagueId: "l", submissions: [{ id: "s" }] };
  const version = withMainLeague({ commanderLeagueDeck: null, mainDeck: { commanderLeagueDeck: league } } as {
    commanderLeagueDeck: typeof league | null; mainDeck: { commanderLeagueDeck: typeof league | null } | null });
  assert.equal(version.commanderLeagueDeck?.leagueId, "l");
  assert.deepEqual(version.commanderLeagueDeck?.submissions, []);
  const main = { commanderLeagueDeck: league, mainDeck: null };
  assert.equal(withMainLeague(main), main);
});

test("versions are named after their deck, stay private and refuse work that belongs to Main", () => {
  assert.equal(deckFullName({ name: "More ramp", mainDeck: { name: "Elf Ball" } }), "Elf Ball · More ramp");
  assert.equal(publicDeckWhere().mainDeckId, null);
  assert.throws(() => requireMainDeck({ mainDeckId: "main" }), /Open Main/);
  requireMainDeck({ mainDeckId: null });
});

test("every query that lists decks leaves versions out, or is known to need them", () => {
  // These look decks up by ids or rows the caller already holds, or work on versions themselves.
  const allowed: Record<string, number> = {
    "lib/deck-versions.ts": 1, // reads the versions
    "lib/deck-version-switch.ts": 2, // the versions of one deck
    "lib/deck-trade-store.ts": 2, // locks the ids it was given; readTradeDeck refuses versions
    "lib/deck-write-fence.ts": 2, // INHERIT visibility and decks with storage: a version has neither
    "lib/deck-folder-undo.ts": 2, // decks inside a folder: a version has none
    "lib/connector-deck-folders.ts": 1, // the same
  };
  const files = ["app", "lib", "components"].flatMap((root) => readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((name) => /\.tsx?$/.test(name)).map((name) => `${root}/${name.replaceAll("\\", "/")}`));
  const unguarded: Record<string, number> = {};
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(/\.deck\.(findMany|count|groupBy|aggregate)\(/g)) {
      if (!/mainDeckId: null|publicDeckWhere\(\)|accessWhere\(/.test(source.slice(match.index, match.index + 420)))
        unguarded[file] = (unguarded[file] ?? 0) + 1;
    }
  }
  assert.deepEqual(unguarded, allowed);
  for (const file of ["lib/wishlist-queries.ts", "lib/connector-results.ts"]) assert.match(readFileSync(file, "utf8"), /"mainDeckId" IS NULL/);
  assert.match(readFileSync("app/api/trades/decks/route.ts", "utf8"), /DeckWhereInput => \(\{\s+mainDeckId: null/);
});
