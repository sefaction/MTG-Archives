import type { Prisma } from "@prisma/client";
import { normalizeLocationName } from "./inventory-locations";

export async function linkSeasonStorage(
  tx: Prisma.TransactionClient,
  leagueId: string,
  playerId: string,
  type: string,
) {
  const normalizedName = normalizeLocationName(type);
  const existing = await tx.inventoryLocation.findFirst({
    where: {
      ownerPlayerId: playerId,
      parentLocationId: null,
      normalizedName,
      active: true,
    },
  });
  if (
    existing &&
    (existing.kind !== "NORMAL" ||
      existing.systemManaged ||
      existing.type !== type)
  ) {
    throw new Error(
      `A different location already uses the name ${type}. Choose a distinct season location type.`,
    );
  }
  if (!existing) {
    await tx.inventoryLocation.create({
      data: {
        ownerPlayerId: playerId,
        name: type,
        normalizedName,
        type,
        visibility: "PRIVATE",
      },
    });
  }
  const locations = await tx.inventoryLocation.findMany({
    where: { ownerPlayerId: playerId, type, active: true, kind: "NORMAL" },
    select: { id: true },
  });
  await tx.commanderLeagueLocation.createMany({
    data: locations.map((location) => ({ leagueId, locationId: location.id })),
    skipDuplicates: true,
  });
}

export async function personalSeasonLocation(
  tx: Prisma.TransactionClient,
  playerId: string,
  type: string,
) {
  return tx.inventoryLocation.findFirstOrThrow({
    where: {
      ownerPlayerId: playerId,
      parentLocationId: null,
      normalizedName: normalizeLocationName(type),
      type,
      kind: "NORMAL",
      active: true,
    },
    select: { id: true },
  });
}
