import type { Prisma } from "@prisma/client";

// Called after the stock move and before printing reconciliation, with the
// owner's deck locked. A returned card never silently creates a proxy again.
export async function replaceDeckProxies(tx: Prisma.TransactionClient, ownerUserId: string, deckCardId: string, quantity: number) {
  const where = {ownerUserId, deckCardId};
  const existing = await tx.deckProxyCount.findUnique({where: {ownerUserId_deckCardId: where}});
  if (!existing) return 0;
  const remaining = existing.quantity - quantity;
  if (remaining > 0) await tx.deckProxyCount.update({where: {ownerUserId_deckCardId: where}, data: {quantity: remaining}});
  else await tx.deckProxyCount.delete({where: {ownerUserId_deckCardId: where}});
  return Math.min(quantity, existing.quantity);
}
