import { Nav } from "../Nav";
import type { NavigationScope } from "../ArchiveNavigation";

type Section =
  | "dashboard"
  | "inventory"
  | "decks"
  | "wishlist"
  | "trades"
  | "season"
  | "stats";

export function LeagueNav({
  leagueId,
  name,
  active,
  seasonInventory,
  month,
}: {
  leagueId: string;
  name: string;
  active: Section;
  seasonInventory: boolean;
  month?: number;
}) {
  const home = `/league/${encodeURIComponent(leagueId)}`;
  const season = (tab: string, view?: string) => {
    const params = new URLSearchParams({ tab });
    if (view) params.set("view", view);
    if (month) params.set("month", String(month));
    return `${home}/season?${params}`;
  };
  const href = {
    dashboard: home,
    inventory: `${home}/inventory`,
    decks: `${home}/decks`,
    wishlist: season("trades", "wishlist"),
    trades: season("trades"),
    season: season("openings"),
    stats: `${home}/stats`,
  };
  const destinations: [string, string][] = [[home, "Dashboard"]];
  if (seasonInventory) destinations.push([href.inventory, "Inventory"]);
  destinations.push([href.decks, "Decks"]);
  if (seasonInventory)
    destinations.push(
      [href.wishlist, "Wishlist"],
      [href.trades, "Trades"],
      [href.season, "Season play"],
    );
  destinations.push(
    [href.stats, "Stats"],
    ["/league", "Switch league"],
    ["/dashboard", "Back to Archive"],
  );
  const groups: NavigationScope["groups"] = {};
  if (seasonInventory) {
    groups[href.trades] = [
      [href.trades, "Trade Desk"],
      [season("trades", "active"), "Active Trades"],
      [season("trades", "history"), "Trade history"],
    ];
    groups[href.season] = [
      [href.season, "Openings"],
      [season("pods"), "Pods & decklists"],
      [season("prizes"), "Prize packs"],
      [season("setup"), "Month settings"],
    ];
  }
  return (
    <Nav
      scope={{ name, home, activeHref: href[active], destinations, groups }}
    />
  );
}

export function DeckEnvironmentNav({
  league,
}: {
  league?: {
    id: string;
    name: string;
    seasonLocationTypeId: string | null;
  } | null;
}) {
  return league ? (
    <LeagueNav
      leagueId={league.id}
      name={league.name}
      active="decks"
      seasonInventory={!!league.seasonLocationTypeId}
    />
  ) : (
    <Nav />
  );
}
