import { Nav } from "../Nav";
import { SectionTabs } from "../TradeViewTabs";
import { prisma } from "@/lib/prisma";
import { getRenderUser } from "@/lib/render-context";
import { leagueMenu, type LeagueSection } from "@/lib/league-menu";

/**
 * The one League menu: the sidebar, top bar, phone menu and the section strip
 * under them all come from `leagueMenu`, so pages never draw their own tabs.
 */
export async function LeagueNav({
  leagueId,
  name,
  active,
  tab,
  seasonInventory,
  month,
  keep,
  counts,
}: {
  leagueId: string;
  name: string;
  active: LeagueSection;
  /** The current page within the section, highlighted in its strip. */
  tab?: string;
  seasonInventory: boolean;
  month?: number;
  /** Filters the section's tabs carry along, such as the chosen player. */
  keep?: Record<string, string | undefined>;
  counts?: Record<string, number>;
}) {
  const user = await getRenderUser();
  const member = user
    ? await prisma.commanderLeagueMember.findUnique({
        where: { leagueId_userId: { leagueId, userId: user.id } },
        select: { role: true, active: true },
      })
    : null;
  const { scope, strip } = leagueMenu({
    leagueId,
    name,
    active,
    seasonInventory,
    month,
    keep,
    playerId: user?.playerId ?? undefined,
    organizer: Boolean(member?.active && member.role === "ADMIN"),
  });
  return (
    <Nav
      scope={scope}
      sectionNavigation={
        strip && (
          <SectionTabs
            label={`${strip.label} sections`}
            active={tab ?? ""}
            fullPage
            options={strip.tabs.map((entry) => ({
              ...entry,
              count: counts?.[entry.value],
            }))}
          />
        )
      }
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
