export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DeckVersionCompare } from "@/components/DeckVersionCompare";
import { DeckVersionHeading } from "@/components/DeckVersionHeading";
import { DeckEnvironmentNav } from "@/components/league/LeagueNav";
import { getAccessScope, getCurrentUser } from "@/lib/auth";
import { isNormalInventoryLocation } from "@/lib/deck-inventory";
import { getDeckManagementPolicy } from "@/lib/deck-management-policy";
import { readVersionSwitch } from "@/lib/deck-version-switch";
import { activeDeckTradeStatuses } from "@/lib/deck-write-fence";
import { getLocationsForOwner } from "@/lib/inventory-locations";
import { prisma } from "@/lib/prisma";
import { scannerCapacityDestinations } from "@/lib/scanner-capacity";
import { getStorageLocations } from "@/lib/storage-summary";

export default async function DeckComparePage({ params, searchParams }: {
  params: Promise<{ deckId: string }>; searchParams: Promise<{ switch?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) notFound();
  const [{ deckId }, query, scope] = await Promise.all([params, searchParams, getAccessScope(user)]);
  const { deck, canManage } = await getDeckManagementPolicy(deckId, user, scope?.mode === "admin");
  if (!deck || !canManage) notFound();
  if (!deck.mainDeck) redirect(`/decks/${deck.id}`);
  const plan = await prisma.$transaction((tx) => readVersionSwitch(tx, deck.id), { isolationLevel: "RepeatableRead", timeout: 30_000 });
  const [locations, reserved] = await Promise.all([
    plan.takeOut.length && deck.ownerUser.playerId ? scannerCapacityDestinations(prisma, await getStorageLocations(prisma,
      (await getLocationsForOwner(prisma, deck.ownerUser.playerId)).filter(isNormalInventoryLocation))) : [],
    prisma.tradeDeckBundle.findFirst({ where: { deckId: plan.mainId, trade: { status: { in: activeDeckTradeStatuses } } }, select: { id: true } }),
  ]);
  const league = deck.commanderLeagueDeck?.league;
  const blocked = plan.locked ? "Main is locked because it was submitted for a recorded game. You can still change this version."
    : reserved ? "Main is reserved in an active trade. It can change again once that trade is completed, declined or cancelled." : "";
  return (
    <main className="task-workspace deck-builder-page min-w-0 space-y-3 p-3 md:p-6">
      <DeckEnvironmentNav league={league?.members.length ? league : null} />
      <section className="app-panel p-3">
        <Link href={`/decks/${deck.id}`} className="text-sm">&larr; Back to deck</Link>
        <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-[var(--app-muted)]">Compare with Main</p>
        <DeckVersionHeading deck={deck} canManage league={plan.isLeague} tool="builder" />
      </section>
      <DeckVersionCompare key={plan.revision} plan={plan} locations={locations} blocked={blocked}
        startSwitch={query.switch === "1"} canWish={deck.ownerUserId === user.id && !plan.isLeague} />
    </main>
  );
}
