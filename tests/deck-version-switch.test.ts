import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { DeckCard } from "@prisma/client";
import { pairDeckRows } from "../lib/deck-version-switch";

const row = (id: string, cardId: string, section = "MAINBOARD", oracleId = cardId.split("-")[0]) =>
  ({ id, cardId, oracleId, cardName: oracleId, section, notes: null, quantity: 1 }) as unknown as DeckCard;

test("a switch keeps the row of every card that stays, whatever its section or printing", () => {
  const current = [row("m1", "elf-1"), row("m2", "elf-1", "SIDEBOARD"), row("m3", "bolt-1"), row("m4", "land-1"), row("m5", "gone-1")];
  const wanted = [row("v1", "elf-1", "SIDEBOARD"), row("v2", "elf-1"), row("v3", "bolt-2"), row("v4", "land-1", "MAYBEBOARD"), row("v5", "new-1")];
  const { pairs, removed } = pairDeckRows(current, wanted);
  assert.deepEqual(wanted.map((item) => pairs.get(item)?.id ?? null), ["m2", "m1", "m3", "m4", null]);
  assert.deepEqual(removed.map((item) => item.id), ["m5"]);
});

test("comparing is for people who can change the deck, and a League deck's cards stay put", () => {
  const page = readFileSync("app/decks/[deckId]/compare/page.tsx", "utf8");
  assert.match(page, /if \(!deck \|\| !canManage\) notFound\(\)/);
  const actions = readFileSync("app/decks/version-actions.ts", "utf8");
  for (const name of ["switchMainVersion", "wishForVersionCards"])
    assert.match(actions.slice(actions.indexOf(`function ${name}`), actions.indexOf(`function ${name}`) + 400), /await requireOwnDeck\(input\.id\)/);
  assert.match(readFileSync("lib/deck-version-switch.ts", "utf8"), /const box = !leagueDeck && playerId/);
});
