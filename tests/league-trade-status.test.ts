import assert from "node:assert/strict";
import test from "node:test";
import { browseLeagueHistory, leagueTradeState } from "../lib/league-trade-status";
import { openedInMonth, readOpeningDraft } from "../lib/league-opening-record";

const at = new Date("2027-01-10T00:00:00Z");
const base = { acceptedAt: null, proposerConfirmedAt: null, receiverConfirmedAt: null, cancelledAt: null, cancelledByUserId: null };

test("league trades read with the same states as ordinary trades", () => {
  const accepted = { ...base, acceptedAt: at };
  const complete = { ...accepted, proposerConfirmedAt: at, receiverConfirmedAt: at };
  assert.equal(leagueTradeState(base), "proposed");
  assert.equal(leagueTradeState(accepted), "accepted");
  assert.equal(leagueTradeState({ ...accepted, receiverConfirmedAt: at }), "half");
  assert.equal(leagueTradeState(complete), "completed");
  assert.equal(leagueTradeState({ ...base, cancelledAt: at, cancelledByUserId: "receiver" }, "receiver"), "declined");
  assert.equal(leagueTradeState({ ...base, cancelledAt: at, cancelledByUserId: "proposer" }, "receiver"), "cancelled");
  assert.equal(leagueTradeState({ ...accepted, cancelledAt: at, cancelledByUserId: "receiver" }, "receiver"), "cancelled");
  assert.equal(leagueTradeState({ ...complete, cancelledAt: at }), "reversed");
});

test("league trade history searches, filters and sorts", () => {
  const row = (id: string, month: number, day: number, state: "completed" | "declined", proposerName: string, card: string) =>
    ({ id, month, state, proposerName, receiverName: "Blake", cardNames: [card, "Sol Ring"], proposedAt: new Date(Date.UTC(2027, 0, day)) });
  const rows = [row("a", 1, 1, "completed", "Avery", "Cyclonic Rift"), row("b", 2, 3, "declined", "Casey", "Forest"), row("c", 1, 2, "completed", "Devon", "Forest")];
  const ids = (params: Parameters<typeof browseLeagueHistory>[1]) => browseLeagueHistory(rows, params).map((r) => r.id);
  assert.deepEqual(ids({}), ["b", "c", "a"]);
  assert.deepEqual(ids({ historyQ: "forest" }), ["b", "c"]);
  assert.deepEqual(ids({ historyStatus: "completed", sort: "proposer", sortDir: "asc" }), ["a", "c"]);
  assert.deepEqual(ids({ historyMonth: "2" }), ["b"]);
  assert.deepEqual(ids({ historyMonth: "99", historyStatus: "nonsense", sort: "nonsense" }), ["b", "c", "a"]);
});

test("openings read older drafts and default to the month packs are normally opened", () => {
  assert.deepEqual([1, 2, 12].map(openedInMonth), [1, 1, 11]);
  const old = readOpeningDraft({ entries: [{ cardId: "c", quantity: 2, finish: "FOIL" }], scanCards: [{ photoId: "p", name: "Forest" }] });
  assert.equal(old.entries[0].quantity, 2);
  assert.equal(old.scanCards[0].name, "Forest");
  assert.deepEqual([old.added, old.batches], [[], []]);
});
