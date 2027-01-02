import assert from "node:assert/strict";
import test from "node:test";
import { inventorySqlWhere } from "../lib/inventory-sql-where";

test("League location scope is parameterized and preserves every restriction", () => {
  const leagueId = "league' OR TRUE --";
  const where = inventorySqlWhere({
    quantity: { gt: 0 },
    currentOwnerId: { in: ["member"] },
    location: { active: true, type: "Season", commanderLeagueLinks: { some: { leagueId } } },
  });
  assert.ok(where);
  assert.match(where.text, /l\.id IS NOT NULL/);
  assert.match(where.text, /l\.active = \$\d+/);
  assert.match(where.text, /l\.type = \$\d+/);
  assert.match(where.text, /i\."currentOwnerId" IN \(\$\d+\)/);
  assert.match(where.text, /EXISTS \(SELECT 1 FROM "CommanderLeagueLocation" cl\s+WHERE cl\."locationId" = l\.id AND cl\."leagueId" = \$\d+\)/);
  assert.deepEqual(where.values, [0, "member", true, "Season", leagueId]);
  assert.ok(!where.text.includes(leagueId));
});

test("unsupported League predicates fall back, rather than widening access", () => {
  for (const commanderLeagueLinks of [
    { some: {} }, { some: { leagueId: { in: ["other"] } } },
    { some: { leagueId: "league", locationId: "location" } },
    { none: { leagueId: "league" } }, { some: { leagueId: "league" }, none: {} },
  ]) assert.equal(inventorySqlWhere({ location: { commanderLeagueLinks } }), null);
});
