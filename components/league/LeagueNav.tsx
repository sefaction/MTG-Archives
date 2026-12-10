import { Nav } from "../Nav";
import Link from "next/link";

export function LeagueNav({
  leagueId,
  active,
  seasonInventory = false,
}: {
  leagueId?: string;
  active?: "season" | "decks" | "stats" | "inventory" | "trades";
  seasonInventory?: boolean;
}) {
  return (
    <>
    <Nav />
    <nav
      className="app-nav mb-6 flex flex-wrap items-center gap-3"
      aria-label="Commander League"
    >
      <Link className="app-nav-brand" href="/league">
        Commander League
      </Link>
      {leagueId ? (
        <>
          {seasonInventory && <>
            <Link className="app-nav-link" aria-current={active === "inventory" ? "page" : undefined} href={`/league/${leagueId}/inventory`}>Inventory</Link>
            <Link className="app-nav-link" aria-current={active === "trades" ? "page" : undefined} href={`/league/${leagueId}/season?tab=trades`}>Trades</Link>
          </>}
          <Link
            className="app-nav-link"
            aria-current={active === "season" ? "page" : undefined}
            href={`/league/${leagueId}`}
          >
            Standings
          </Link>
          <Link
            className="app-nav-link"
            aria-current={active === "decks" ? "page" : undefined}
            href={`/league/${leagueId}/decks`}
          >
            Decks
          </Link>
          <Link
            className="app-nav-link"
            aria-current={active === "stats" ? "page" : undefined}
            href={`/league/${leagueId}/stats`}
          >
            Stats
          </Link>
        </>
      ) : null}
    </nav>
    </>
  );
}
