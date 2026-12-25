import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { actionRedirect } from "../components/league/LeagueActionForm";
import { leagueMenu } from "../lib/league-menu";

const base = { leagueId: "l1", name: "League 2027", seasonInventory: true };
const labels = (menu: ReturnType<typeof leagueMenu>) =>
  menu.scope.destinations.map(([, label]) => label);

test("a season league has one menu that covers every League page", () => {
  const menu = leagueMenu({ ...base, active: "trades", month: 2, playerId: "p1", keep: { player: "m2" } });
  assert.deepEqual(labels(menu), [
    "Home", "Inventory", "Decks", "Wishlist", "Trades", "Games", "Stats", "Manage",
    "Switch league", "Back to Archive",
  ]);
  assert.deepEqual(menu.strip?.tabs.map((tab) => tab.href), [
    "/league/l1/season?tab=trades&player=m2&month=2",
    "/league/l1/season?tab=trades&view=active&player=m2&month=2",
    "/league/l1/season?tab=trades&view=history&player=m2&month=2",
  ]);
  assert.ok(menu.scope.groups["/league/l1/inventory"].some(([href]) => href === "/league/l1/inventory?ownerId=p1"));
});

test("the active section is always a destination, and its strip matches its submenu", () => {
  for (const seasonInventory of [true, false])
    for (const active of ["home", "decks", "games", "stats", "manage"] as const) {
      const { scope, strip } = leagueMenu({ ...base, seasonInventory, active, month: 3, organizer: true });
      assert.ok(scope.destinations.some(([href]) => href === scope.activeHref), active);
      assert.deepEqual(
        strip?.tabs.map((tab) => [tab.href, tab.label]),
        scope.groups[scope.activeHref]?.map((link) => [...link]),
      );
    }
});

test("leagues without season storage hide season pages, and only organizers can record", () => {
  const player = leagueMenu({ ...base, seasonInventory: false, active: "games" });
  assert.deepEqual(labels(player).slice(0, -2), ["Home", "Decks", "Games", "Stats", "Manage"]);
  assert.equal(player.strip, null);
  const organizer = leagueMenu({ ...base, seasonInventory: false, active: "games", organizer: true });
  assert.deepEqual(organizer.strip?.tabs.map((tab) => tab.label), ["Game history", "Record game"]);
});

test("filters carry only into the section they belong to", () => {
  const stats = leagueMenu({ ...base, active: "stats", keep: { player: "m2", month: "4" } });
  assert.equal(stats.strip?.tabs[1].href, "/league/l1/stats?view=usage&player=m2&month=4");
  assert.ok(stats.scope.destinations.every(([href]) => !href.includes("player=")));
});

test("League pages use the shared tabs, buttons and times", () => {
  const files = ["app/league", "components/league"].flatMap((root) =>
    readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".tsx"))
      .map((file) => `${root}/${file}`));
  assert.ok(files.length > 15);
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /<nav\b|app-nav-link/, `${file} draws its own tabs; add them to lib/league-menu.ts`);
    assert.doesNotMatch(source, /bg-cyan-700|border-cyan-700|bg-zinc-950 px-/, `${file} should use filterStyles`);
    assert.doesNotMatch(source, /<button(?![^>]*type="button")/, `${file} should submit with SubmitButton or BrowseSubmitButton`);
    assert.doesNotMatch(source, /\} UTC\b/, `${file} should show event times with ViewerTime`);
  }
});

test("League saves load the page fresh instead of refreshing it in place", () => {
  // Next 15.5 can leave the in-place refresh suspended, with the form stuck on "Saving…".
  assert.doesNotMatch(readFileSync("app/league/[leagueId]/season/actions.ts", "utf8"), /revalidatePath\(/);
  for (const file of ["app/league/page.tsx", "app/league/[leagueId]/page.tsx", "app/league/[leagueId]/decks/page.tsx",
    "app/league/[leagueId]/season/forms.tsx", "components/league/GameEntryForm.tsx"])
    assert.doesNotMatch(readFileSync(file, "utf8"), /<form\s+action=/, file);
  assert.equal(actionRedirect({ digest: "NEXT_REDIRECT;push;/league/a?error=One%3B two;x;307;" }), "/league/a?error=One%3B two;x");
  assert.equal(actionRedirect(new Error("offline")), null);
});
