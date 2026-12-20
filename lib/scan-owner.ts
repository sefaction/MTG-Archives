import type { Prisma } from "@prisma/client";
import type { AcquisitionActor } from "./acquisition-store";
import { isAdminUser } from "./auth-policy";

// The browser can select a collection. It never supplies the operator or role.
export async function scanOwner(
  tx: Prisma.TransactionClient,
  actor: AcquisitionActor,
  selected?: string,
) {
  const user = await tx.user.findUnique({ where: { id: actor.userId }, include: { player: true } });
  if (!user?.isActive || user.forcePasswordChange) throw new Error("Capture account unavailable");
  if (!selected || selected === user.playerId) {
    if (!user.player?.active) throw new Error("Capture account unavailable");
    return user.player.id;
  }
  if (!actor.adminMode || !isAdminUser(user) || !await tx.player.findFirst({
    where: { id: selected, active: true, users: { some: { isActive: true } } },
    select: { id: true },
  })) throw new Error("Choose an active scan owner. Admin mode or the selected account is unavailable.");
  return selected;
}
