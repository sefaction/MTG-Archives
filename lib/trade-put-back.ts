import type { Prisma, PrismaClient } from "@prisma/client";
import { ensureDefaultLocation } from "./inventory-locations";
import { lockAndReadInventoryCapacity } from "./inventory-capacity";
import { locationIsBulk } from "./pull-scope";
import { readStorageLayout, storageSectionKey, storageSectionName } from "./storage-layout";
import { seasonLeagueLink } from "./trade-inventory";
import { buildLocationPathMap } from "./inventory-locations";

/**
 * Where pulled trade cards go back (#1401, Brian's rule): their original
 * location and section if that is still a legal place with room; otherwise
 * the next open space, searched in this order: another section of the same
 * location, sibling locations in storage order, the owner's bulk locations,
 * then Unassigned. Capacity is checked again under the location lock when the
 * cards actually move.
 */

export type PutBackReason = "original" | "same-location" | "nearby" | "bulk" | "unassigned";
export type PutBackTarget = { locationId: string; section: string | null; label: string; reason: PutBackReason };
export const UNASSIGNED = "unassigned";

type Section = { name: string; capacity: number | null };
export type Place = {
  id: string; name: string; label: string; parentId: string | null; legal: boolean; bulk: boolean; unassigned: boolean;
  capacity: number | null; sections: Section[]; used: number; usedBySection: Map<string, number>;
};

type Db = PrismaClient | Prisma.TransactionClient;

/** The owner's locations with legality and current occupancy, for recommending put-back spots. */
export async function loadPutBackPlaces(db: Db, ownerId: string): Promise<Map<string, Place>> {
  const [rows, season, usage] = await Promise.all([
    db.inventoryLocation.findMany({ where: { ownerPlayerId: ownerId } }),
    db.inventoryLocation.findMany({ where: { ownerPlayerId: ownerId, commanderLeagueLinks: { some: seasonLeagueLink } }, select: { id: true } }),
    db.inventoryItem.groupBy({ by: ["locationId", "locationSectionKey"],
      where: { location: { ownerPlayerId: ownerId }, quantity: { gt: 0 } }, _sum: { quantity: true } }),
  ]);
  const byId = new Map(rows.map(row => [row.id, row]));
  const seasonIds = new Set(season.map(row => row.id));
  const paths = buildLocationPathMap(rows);
  const usable = (row: (typeof rows)[number]) => row.active && row.kind === "NORMAL" && !row.systemManaged && !seasonIds.has(row.id);
  const legal = (row: (typeof rows)[number]) => {
    const seen = new Set<string>();
    for (let current: typeof row | undefined = row; current; current = current.parentLocationId ? byId.get(current.parentLocationId) : undefined) {
      if (seen.has(current.id) || !usable(current)) return false;
      seen.add(current.id);
      if (current.parentLocationId && !byId.has(current.parentLocationId)) return false;
    }
    return true;
  };
  const places = new Map<string, Place>();
  for (const row of rows) {
    const layout = readStorageLayout(row.storageLayout, row.type);
    const groups = usage.filter(group => group.locationId === row.id);
    places.set(row.id, {
      id: row.id, name: row.name, label: paths.get(row.id) ?? row.name, parentId: row.parentLocationId, legal: legal(row),
      bulk: locationIsBulk(row.id, byId), unassigned: row.normalizedName === "unassigned" && !row.parentLocationId,
      capacity: layout.capacity, sections: layout.sections.map(section => ({ name: section.name, capacity: section.capacity })),
      used: groups.reduce((sum, group) => sum + (group._sum.quantity ?? 0), 0),
      usedBySection: new Map(groups.map(group => [group.locationSectionKey ?? "", group._sum.quantity ?? 0])),
    });
  }
  return places;
}

/** Room left at a location and section, or null when nothing limits it. */
export function placeRoom(place: Place, section: string | null) {
  const key = storageSectionKey(section);
  const configured = place.sections.find(candidate => storageSectionKey(candidate.name) === key);
  const limits = [
    place.capacity === null ? null : place.capacity - place.used,
    configured?.capacity == null ? null : configured.capacity - (place.usedBySection.get(key) ?? 0),
  ].filter((n): n is number => n !== null);
  return limits.length ? Math.max(0, Math.min(...limits)) : null;
}

const fits = (place: Place, section: string | null, quantity: number) => {
  const room = placeRoom(place, section);
  return room === null || room >= quantity;
};

/** The first section of a place with room, or the place itself when it has no sections. */
function openSpot(place: Place, quantity: number, skipSection?: string | null) {
  if (place.sections.length) {
    const skip = skipSection === undefined ? undefined : storageSectionKey(skipSection);
    return place.sections.find(section => storageSectionKey(section.name) !== skip && fits(place, section.name, quantity))?.name;
  }
  return skipSection === undefined && fits(place, null, quantity) ? null : undefined;
}

const byStorageOrder = (a: Place, b: Place) => a.label.localeCompare(b.label, undefined, { numeric: true });

function target(place: Place, section: string | null, reason: PutBackReason): PutBackTarget {
  const name = section ? storageSectionName(section) : null;
  return { locationId: place.id, section: name, label: [place.label, name].filter(Boolean).join(" / "), reason };
}

/** Recommend a spot for `quantity` copies that came from `origin`. Pure: it reads only the given places. */
export function recommendPutBack(places: Map<string, Place>, origin: { locationId: string | null; section: string | null }, quantity: number): PutBackTarget {
  const home = origin.locationId ? places.get(origin.locationId) : undefined;
  if (home?.legal && fits(home, origin.section, quantity)) return target(home, origin.section, "original");
  if (home?.legal && home.sections.length) {
    const other = openSpot(home, quantity, origin.section);
    if (other !== undefined) return target(home, other, "same-location");
  }
  if (home) {
    const siblings = [...places.values()].filter(place => place.id !== home.id && place.parentId === home.parentId
      && place.legal && !place.unassigned && !place.bulk).sort(byStorageOrder);
    for (const sibling of siblings) {
      const spot = openSpot(sibling, quantity);
      if (spot !== undefined) return target(sibling, spot, "nearby");
    }
  }
  for (const bulk of [...places.values()].filter(place => place.bulk && place.legal).sort(byStorageOrder)) {
    const spot = openSpot(bulk, quantity);
    if (spot !== undefined) return target(bulk, spot, "bulk");
  }
  const unassigned = [...places.values()].find(place => place.unassigned && place.legal);
  return unassigned ? target(unassigned, null, "unassigned")
    : { locationId: UNASSIGNED, section: null, label: "Unassigned", reason: "unassigned" };
}

/** Count copies as already placed, so the next recommendation in a list does not reuse the room. */
export function reservePutBack(places: Map<string, Place>, spot: PutBackTarget, quantity: number) {
  const place = places.get(spot.locationId);
  if (!place) return;
  const key = storageSectionKey(spot.section);
  place.used += quantity;
  place.usedBySection.set(key, (place.usedBySection.get(key) ?? 0) + quantity);
}

export function putBackReasonText(spot: PutBackTarget) {
  switch (spot.reason) {
    case "original": return "its original spot";
    case "same-location": return "another section of the same box, because its spot is full";
    case "nearby": return "a nearby location with room, because its spot is full or unavailable";
    case "bulk": return "your bulk storage, because there was no nearby room";
    default: return "Unassigned, because no location had room";
  }
}

export class PutBackError extends Error {}

/**
 * Lock the chosen spot and check it again: legal, owned and with room for
 * `quantity`. Returns the location id and section to write.
 */
export async function claimPutBackSpot(tx: Prisma.TransactionClient, ownerId: string, spot: { locationId: string; section: string | null }, quantity: number) {
  if (spot.locationId === UNASSIGNED) {
    const unassigned = await ensureDefaultLocation(tx, ownerId);
    return { locationId: unassigned.id, section: null, label: "Unassigned" };
  }
  let capacity: Awaited<ReturnType<typeof lockAndReadInventoryCapacity>>;
  try {
    capacity = await lockAndReadInventoryCapacity(tx, { locationId: spot.locationId, ownerPlayerId: ownerId, section: spot.section });
  } catch {
    throw new PutBackError("That location is no longer available. Choose another spot.");
  }
  const place = (await loadPutBackPlaces(tx, ownerId)).get(spot.locationId);
  if (!place?.legal) throw new PutBackError("That location is no longer available. Choose another spot.");
  const label = [place.label, capacity.section].filter(Boolean).join(" / ");
  if (capacity.remaining !== null && capacity.remaining < quantity)
    throw new PutBackError(`${label} has room for ${capacity.remaining} more, not ${quantity}. Choose another spot.`);
  return { locationId: capacity.locationId, section: capacity.section, label };
}
