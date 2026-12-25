import type { NavigationScope } from "@/components/ArchiveNavigation";

export type LeagueSection =
  | "home"
  | "inventory"
  | "decks"
  | "wishlist"
  | "trades"
  | "games"
  | "stats"
  | "manage";

type Tab = { value: string; label: string; href: string };
type Entry = { section: LeagueSection; label: string; href: string; tabs?: Tab[] };

/** Every League destination and its sections, in menu order. */
export function leagueMenu({
  leagueId,
  name,
  active,
  seasonInventory,
  month,
  keep = {},
  playerId,
  organizer = false,
}: {
  leagueId: string;
  name: string;
  active: LeagueSection;
  /** Seasons with their own storage have inventory, wishes, trades and pods. */
  seasonInventory: boolean;
  month?: number;
  keep?: Record<string, string | undefined>;
  playerId?: string;
  organizer?: boolean;
}) {
  const home = `/league/${encodeURIComponent(leagueId)}`;
  const link = (path: string, values: Record<string, string | undefined> = {}) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(values))
      if (value) query.set(key, value);
    return `${home}${path}${query.size ? `?${query}` : ""}`;
  };
  const monthly = month ? { month: String(month) } : {};
  const season = (tab: string, values: Record<string, string | undefined> = {}) =>
    link("/season", { tab, ...values, ...monthly });
  const kept = (section: LeagueSection) => (section === active ? keep : {});
  const inventory = link("/inventory");
  const stats = (view?: string) => link("/stats", { view, ...kept("stats") });
  const history = link("", { view: "history" });
  const manage = link("", { view: "manage" });

  const menu: Entry[] = [{ section: "home", label: "Home", href: home }];
  if (seasonInventory)
    menu.push({
      section: "inventory",
      label: "Inventory",
      href: inventory,
      tabs: [
        { value: "pool", label: "League cards", href: inventory },
        ...(playerId
          ? [{ value: "mine", label: "My cards", href: link("/inventory", { ownerId: playerId }) }]
          : []),
        { value: "openings", label: "Pack openings", href: season("openings") },
      ],
    });
  menu.push({ section: "decks", label: "Decks", href: link("/decks") });
  if (seasonInventory)
    menu.push(
      { section: "wishlist", label: "Wishlist", href: season("trades", { view: "wishlist" }) },
      {
        section: "trades",
        label: "Trades",
        href: season("trades"),
        tabs: [
          { value: "desk", label: "Trade desk", href: season("trades", kept("trades")) },
          { value: "active", label: "Active trades", href: season("trades", { view: "active", ...kept("trades") }) },
          { value: "history", label: "History", href: season("trades", { view: "history", ...kept("trades") }) },
        ],
      },
    );
  menu.push(
    {
      section: "games",
      label: "Games",
      href: seasonInventory ? season("pods") : history,
      tabs: seasonInventory
        ? [
            { value: "pods", label: "Pods & decklists", href: season("pods") },
            { value: "history", label: "Game history", href: history },
            { value: "prizes", label: "Prize packs", href: season("prizes") },
          ]
        : [
            { value: "history", label: "Game history", href: history },
            ...(organizer
              ? [{ value: "record", label: "Record game", href: link("", { view: "record" }) }]
              : []),
          ],
    },
    {
      section: "stats",
      label: "Stats",
      href: link("/stats"),
      tabs: [
        { value: "structure", label: "Deck structure", href: stats() },
        { value: "usage", label: "Card usage", href: stats("usage") },
        { value: "results", label: "Win rates", href: stats("results") },
      ],
    },
    {
      section: "manage",
      label: "Manage",
      href: manage,
      ...(seasonInventory
        ? {
            tabs: [
              { value: "players", label: "Players & locations", href: manage },
              { value: "setup", label: "Month settings", href: season("setup") },
            ],
          }
        : {}),
    },
  );

  const current = menu.find((entry) => entry.section === active);
  const groups: NavigationScope["groups"] = {};
  for (const entry of menu)
    if (entry.tabs && entry.tabs.length > 1)
      groups[entry.href] = entry.tabs.map((tab) => [tab.href, tab.label] as const);
  const scope: NavigationScope = {
    name,
    home,
    activeHref: current?.href ?? home,
    destinations: [
      ...menu.map((entry) => [entry.href, entry.label] as const),
      ["/league", "Switch league"],
      ["/dashboard", "Back to Archive"],
    ],
    groups,
  };
  return {
    scope,
    strip:
      current?.tabs && current.tabs.length > 1
        ? { label: current.label, tabs: current.tabs }
        : null,
  };
}
