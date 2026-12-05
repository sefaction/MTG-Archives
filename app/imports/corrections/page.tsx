import { ImportTaskNav } from "@/components/ImportTaskNav";
import { Nav } from "@/components/Nav";
import { CorrectionLibrary } from "@/components/CorrectionLibrary";
import { requireLogin, getAccessScope } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";
export default async function CorrectionPage() {
  const user = await requireLogin(), scope = await getAccessScope(user);
  const accounts = scope?.mode === "admin"
    ? await prisma.correctionLibraryAccount.findMany({ select: { ownerPlayerId: true }, orderBy: { ownerPlayerId: "asc" } }) : [];
  const ids = [...new Set([user.playerId, ...accounts.map(a => a.ownerPlayerId)].filter((id): id is string => !!id))];
  const players = await prisma.player.findMany({ where: { id: { in: ids } }, select: { id: true, displayName: true } });
  return <main className="min-w-0 p-3 sm:p-6 space-y-4"><Nav />
    <ImportTaskNav selected="corrections" />
    <h1 className="collection-heading">Correction photos</h1>
    <details className="text-sm"><summary className="cursor-pointer font-medium">How photos are selected</summary>
      <p className="mt-2">Private examples include changed matches and a 2% sample of new scans. Labels need independent verification.</p>
    </details>
    <CorrectionLibrary owners={ids.map(id => ({ id, name: players.find(p => p.id === id)?.displayName ?? "Archived owner" }))} initialOwner={user.playerId ?? ids[0] ?? ""} />
  </main>;
}
