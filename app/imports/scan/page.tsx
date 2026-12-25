import { Nav } from "@/components/Nav";
import { ImportTaskNav } from "@/components/ImportTaskNav";
import { ScannerConnections } from "@/components/ScannerConnections";
import { PairedScanReview } from "@/components/PairedScanReview";
import { AcquisitionCapture } from "@/components/AcquisitionCapture";
import { requireLogin, getAccessScope } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStorageLocations } from "@/lib/storage-summary";
import { scannerCapacityDestinations } from "@/lib/scanner-capacity";
import { leagueScanContext } from "@/lib/league-scan-context";
import { scannerContinuation, currentScannerContinuation, type ScannerContinuation } from "@/lib/scanner-continuation";
export const dynamic = "force-dynamic";
export default async function ScanPage({
  searchParams,
}: {
  searchParams: Promise<{ batch?: string; input?: string; continue?: string; scanAs?: string; league?: string; packs?: string }>;
}) {
  const user = await requireLogin(),
    scope = await getAccessScope(user);
  const params = await searchParams;
  const admin = scope?.mode === "admin";
  const photoInput = params.input === "camera" || params.input === "photos" ? params.input : undefined;
  const initialBatch = params.batch ?? "";
  const batch = initialBatch ? await prisma.acquisitionSession.findFirst({
    where: { id: initialBatch, trashedAt: null, deletedAt: null,
      ...(!admin && { ownerPlayerId: user.playerId ?? "__no_owner__" }) },
    select: { id: true, batchNumber: true, scanProfile: true, ownerPlayerId: true, createdByUserId: true },
  }) : null;
  const canOperate = !initialBatch || batch?.createdByUserId === user.id;
  const choices = admin ? await prisma.player.findMany({
    where: { active: true, users: { some: { isActive: true } } },
    select: { id: true, displayName: true },
    orderBy: { displayName: "asc" },
  }) : [];
  let previous: ScannerContinuation | null = null, setupMessage = "";
  if (!initialBatch && !photoInput && params.continue) {
    try {
      previous = await scannerContinuation(prisma, user.id, params.continue, admin);
    } catch {
      setupMessage = "Previous batch settings could not be reused. Choose a destination and scanner below.";
    }
  }
  // A saved batch or section series always takes precedence over a URL preference.
  const selected = batch?.ownerPlayerId ?? previous?.ownerPlayerId ?? params.scanAs ?? user.playerId;
  const unavailable = !initialBatch && selected && selected !== user.playerId &&
    !choices.some(choice => choice.id === selected);
  const ownerPlayerId = unavailable ? "" : selected ?? "";
  const owner = { ownerPlayerId: ownerPlayerId || "__no_owner__" };
  const [locations, recent, openerChoices] = await Promise.all([
    prisma.inventoryLocation.findMany({
      where: { ...owner, active: true, systemManaged: false, kind: "NORMAL" },
      orderBy: { name: "asc" },
    }),
    prisma.acquisitionSession.findMany({
      where: { ...owner, trashedAt: null, deletedAt: null, run: { providerId: { in: ["phone-photo-v1", "windows-scanner-simplex-v1"] } } },
      orderBy: { updatedAt: "desc" },
      take: 10,
      select: { id: true, batchNumber: true, phase: true },
    }),
    prisma.player.findMany({select: {id: true, displayName: true}, orderBy: {displayName: "asc"}}),
  ]);
  const pairedBatch = batch && ["TOKEN", "ART"].includes(batch.scanProfile) ? batch : null;
  const destinations = await getStorageLocations(prisma, locations);
  const storage = await scannerCapacityDestinations(prisma, destinations);
  const current = previous && currentScannerContinuation(previous, storage);
  const initialSetup = current?.setup ?? null;
  if (current) setupMessage = current.message;
  if (unavailable) setupMessage = "This scan owner is unavailable. Check Admin mode and choose an active account.";
  const leaguePacks = ownerPlayerId ? await leagueScanContext(prisma, {
    ownerPlayerId, userId: user.id, adminMode: admin, batchId: batch?.id, packsMonth: Number(params.packs) || undefined,
  }) : null;
  const delegated = ownerPlayerId && ownerPlayerId !== user.playerId;
  const ownerName = openerChoices.find(choice => choice.id === ownerPlayerId)?.displayName;
  const bulkCleanupEnabled = delegated
    ? canOperate && !!(await prisma.user.findFirst({
        where: { playerId: ownerPlayerId, isActive: true },
        orderBy: { id: "asc" }, select: { bulkCleanupEnabled: true },
      }))?.bulkCleanupEnabled
    : user.bulkCleanupEnabled;
  const scanUrl = "/imports/scan?input=scanner" + (delegated ? "&scanAs=" + encodeURIComponent(ownerPlayerId) : "");
  const connection = !photoInput && (
    <section id="scanner-connection" tabIndex={-1} aria-label="Scanner connection and setup">
          <details className="text-sm">
            <summary className="cursor-pointer">Scanner profiles</summary>
            <p className="mt-1">Ordinary scanning uses the Cards profile with Pre-Pick Off. Token and art-card duplex profiles require helper 0.5.0 or later.</p>
          </details>
          <ScannerConnections newBatchHref={scanUrl + "#new-scan-batch"} sourceHref={initialBatch ? scanUrl + "#scanner-source" : "#scanner-source"} />
      </section>
  );
  return (
    <main className="min-w-0 p-3 sm:p-6 space-y-4">
      <Nav />
      <ImportTaskNav selected={photoInput ?? "scan"} />
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="collection-heading">{photoInput === "camera" ? "Camera import" : photoInput === "photos" ? "Upload card photos" : batch ? `Batch ${batch.batchNumber}` : "Scan cards"}</h1>
        {batch ? <a className="text-sm underline" href="/imports/batches">Back to Scan batches</a> : null}
      </div>
      {pairedBatch && admin && <p>Batch owner <strong>{ownerName}</strong></p>}
      {pairedBatch ? <PairedScanReview canOperate={canOperate} connection={connection} batchId={pairedBatch.id} userId={user.id} locations={storage} openerChoices={openerChoices} bulkCleanupEnabled={bulkCleanupEnabled}/> : <AcquisitionCapture
        connection={connection}
        key={ownerPlayerId + ":" + (initialBatch || initialSetup?.continueFrom || photoInput || "new")}
        canOperate={canOperate}
        scanAs={admin ? { ownerPlayerId, ownerName, choices, self: user.playerId } : undefined}
        userId={user.id}
        bulkCleanupEnabled={bulkCleanupEnabled}
        locations={storage}
        openerChoices={openerChoices}
        initialSetup={initialSetup}
        leaguePacks={leaguePacks}
        startInLeague={!!leaguePacks && params.league === leaguePacks.leagueId}
        setupMessage={setupMessage}
        initialBatch={initialBatch}
        initialScanner={params.input === "scanner" || !!initialSetup}
        photoInput={photoInput}
        recent={recent}
      />}

    </main>
  );
}
