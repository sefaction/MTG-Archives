import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { __resetScryfallClientForTests, getCardByScryfallIdResult, searchCardsResult } from "../lib/scryfall";
import { scryfallIntervals, takeScryfallTurn } from "../lib/scryfall-pace";

const ID = "00000000-0000-0000-0000-000000000001";
let sent: { path: string; at: number }[] = [];
let answer: () => Response = () => Response.json({ data: [] });

beforeEach(() => {
  __resetScryfallClientForTests();
  // Each process must keep to the limits even with no database to share a schedule in.
  delete process.env.DATABASE_URL;
  process.env.SCRYFALL_API_BASE_URL = "https://api.scryfall.com";
  process.env.SCRYFALL_MIN_REQUEST_INTERVAL_MS = "0";
  process.env.SCRYFALL_MAX_RETRIES = "0";
  sent = [];
  answer = () => Response.json({ data: [] });
  global.fetch = (async (input: RequestInfo | URL) => { sent.push({ path: new URL(String(input)).pathname, at: Date.now() }); return answer(); }) as typeof fetch;
});

test("searches, names, random cards and collections use the slower limit, whatever the setting says", () => {
  for (const path of ["cards/search?q=x", "cards/named?exact=x", "cards/random", "cards/collection"])
    assert.deepEqual(scryfallIntervals(path, 0, true), { search: true, betweenMs: 110, betweenSearchesMs: 550 });
  for (const path of [`cards/${ID}`, "cards/sld/2588", "sets"])
    assert.deepEqual(scryfallIntervals(path, 125, true), { search: false, betweenMs: 125, betweenSearchesMs: 550 });
  assert.equal(scryfallIntervals("cards/search", 900, true).betweenSearchesMs, 900);
});

test("requests made at the same moment are spread out", async () => {
  const start = Date.now();
  await Promise.all([searchCardsResult("squirrel"), searchCardsResult("badger"), searchCardsResult("otter"), getCardByScryfallIdResult(ID)]);
  const searches = sent.filter((request) => request.path === "/cards/search");
  assert.equal(searches.length, 3);
  // The real limits; the schedule leaves a little more room than this. Counted from the start, because a busy
  // computer can send one request late, which shortens the gap to the next without sending anything early.
  for (let i = 1; i < 3; i++) assert.ok(searches[i].at - start >= 500 * i);
  for (let i = 1; i < sent.length; i++) assert.ok(sent[i].at - start >= 100 * i);
});

test("a refusal stops every request, not only the one refused", async () => {
  answer = () => Response.json({ details: "slow down" }, { status: 429, headers: { "Retry-After": "3600" } });
  const refused = await searchCardsResult("squirrel");
  const next = await getCardByScryfallIdResult(ID);
  for (const result of [refused, next]) assert.equal(!result.ok && result.error.kind, "RATE_LIMITED");
  assert.equal(sent.length, 1);
});

test("a refusal without a time still pauses everything", async () => {
  answer = () => new Response("{}", { status: 429 });
  await searchCardsResult("squirrel");
  const turn = await takeScryfallTurn(scryfallIntervals("sets", 0, true), true);
  assert.ok(turn.pausedMs > 29_000 && turn.waitMs > 29_000);
});
