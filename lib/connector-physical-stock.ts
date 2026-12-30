import { Prisma } from "@prisma/client";
import { z } from "zod";
import { MemberInputError } from "./connector-input-error";
import { bulkReservations } from "./inventory-reservations";
import { ordinaryStockLocation } from "./trade-inventory";
import { inventoryAuditAction, recordInventoryAudit } from "./inventory-audit";
import { moveInventoryQuantityWithinTransaction } from "./inventory-move";
import { deckRowStock } from "./deck-committed-printings";
import { lockWritableDeck } from "./deck-write-fence";
import { readScannerCapacity } from "./scanner-capacity";
import { storageSectionKey } from "./storage-layout";

type Tx = Prisma.TransactionClient;
const id = z.string().min(1).max(200);
const selection = z.object({
  inventoryItemId: id, quantity: z.number().int().min(1).max(9999),
});
export const correctStock = z.object({
  kind: z.literal("update_inventory_bulk"),
  rows: z.array(selection.extend({
    locationId: id, section: z.string().max(100).nullable(),
    sourceBatch: z.number().int().positive().optional(),
  }).strict()).min(1).max(50),
  set: z.object({
    condition: z.enum(["NM","LP","MP","HP","DMG"]).optional(),
    finish: z.enum(["NONFOIL","FOIL","ETCHED"]).optional(),
    language: z.string().trim().regex(/^[a-zA-Z]{2,5}$/).optional(),
  }).strict(),
  reason: z.string().trim().min(1).max(300),
}).strict();
type Correction = z.infer<typeof correctStock>;

export async function describeCorrection(tx: Tx, playerId: string, change: Correction, lock: boolean) {
  const ids = change.rows.map(row => row.inventoryItemId);
  if (ids.length !== new Set(ids).size || !Object.values(change.set).some(Boolean))
    throw new MemberInputError("Select each stack once and specify the attributes to change.");
  if (lock) await tx.$queryRaw(Prisma.sql`SELECT id FROM "InventoryItem"
    WHERE "currentOwnerId"=${playerId} AND id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`);
  const items = await tx.inventoryItem.findMany({
    where: { id: { in: ids }, currentOwnerId: playerId, quantity: {gt: 0} },
    include: {
      card: { select: { name: true, setCode: true, collectorNumber: true, finishes: true, lang: true, digital: true } },
      location: { select: { name: true, kind: true, active: true, systemManaged: true, ownerPlayerId: true,
        commanderLeagueLinks: { where: {league: {seasonLocationTypeId: {not: null}}}, take: 1, select: {leagueId: true} } } },
      seasonCopy: {select: {id: true}},
    },
  });
  if (items.length !== ids.length) throw new MemberInputError("One or more selected stacks are unavailable.");
  const reserved = await bulkReservations(tx, ids);
  const receipts = await tx.acquisitionCommitMember.groupBy({
    by: ["inventoryItemId", "runId"], where: { inventoryItemId: {in: ids}, candidate: {run: {session: {ownerPlayerId: playerId}}} },
    _count: {_all: true}, orderBy: [{inventoryItemId: "asc"}, {runId: "asc"}], take: 201,
  });
  if (receipts.length > 200) throw new MemberInputError("Too many source batches. Select fewer stacks.");
  const runs = await tx.acquisitionRun.findMany({
    where: {id: {in: receipts.map(r => r.runId)}}, select: {id: true, session: {select: {batchNumber: true}}},
  });
  const batches = new Map(runs.map(r => [r.id, r.session.batchNumber]));
  const rows = change.rows.map(row => {
    const item = items.find(i => i.id === row.inventoryItemId)!;
    const { card, location } = item;
    const sources = receipts.filter(r => r.inventoryItemId === item.id)
      .map(r => ({batchNumber: batches.get(r.runId), receipts: r._count._all}));
    const held = reserved.get(item.id) ?? 0;
    const before = { finish: item.foilStatus, condition: item.condition, language: item.language };
    const after = { ...before, ...change.set, language: change.set.language?.toUpperCase() ?? item.language };
    let blocked: string | null = null;
    if (!location || location.ownerPlayerId !== playerId || !location.active || location.kind !== "NORMAL" ||
        location.systemManaged || location.commanderLeagueLinks.length || item.seasonCopy)
      blocked = "Committed, held or restricted stock";
    else if (item.locationId !== row.locationId || storageSectionKey(item.locationSection) !== storageSectionKey(row.section))
      blocked = "Storage changed";
    else if (row.quantity > item.quantity - held) blocked = "Insufficient unreserved copies";
    else if (row.sourceBatch !== undefined && (sources.length !== 1 || sources[0].batchNumber !== row.sourceBatch ||
             sources[0].receipts !== item.quantity)) blocked = "The stack cannot be attributed to just this batch";
    else if (card.digital || (change.set.finish && (!Array.isArray(card.finishes) || !card.finishes.includes(after.finish.toLowerCase()))) ||
      (change.set.language && card.lang?.toUpperCase() !== after.language)) blocked = "Printing does not verify the selected attributes";
    else if (before.condition === after.condition && before.finish === after.finish && before.language === after.language)
      blocked = "Already matches";
    return {
      ...row, cardId: item.cardId, name: card.name, setCode: card.setCode, collectorNumber: card.collectorNumber,
      location: location?.name, currentSection: item.locationSection, currentLocationId: item.locationId,
      revision: item.updatedAt.toISOString(), copies: item.quantity, held, sources, before, after, blocked,
      operation: blocked ? "skip" : row.quantity < item.quantity ? "split" : "edit",
    };
  });
  const selected = rows.reduce((n, row) => n + row.quantity, 0);
  const changed = rows.reduce((n, row) => n + (row.blocked ? 0 : row.quantity), 0);
  return {action: change.kind, rows, changed, skipped: selected - changed, reason: change.reason,
    policy: "Keep lots separate. Source receipts are historical and stay with their original stack."};
}

export async function applyCorrection(tx: Tx, actorId: string, summary: Awaited<ReturnType<typeof describeCorrection>>) {
  const outcomes = [];
  for (const row of summary.rows) {
    if (row.blocked) continue;
    const id = row.inventoryItemId;
    const attributes = { foil: row.after.finish !== "NONFOIL", foilStatus: row.after.finish,
      condition: row.after.condition, language: row.after.language };
    let destination = id;
    if (row.operation === "split") {
      const source = await tx.inventoryItem.update({ where: {id}, data: {quantity: {decrement: row.quantity}} });
      const lot = await tx.inventoryItem.create({data: {
        ...attributes, quantity: row.quantity, cardId: source.cardId, currentOwnerId: source.currentOwnerId,
        originalOpenerId: source.originalOpenerId, roundId: source.roundId, acquiredFromPullId: source.acquiredFromPullId,
        locationId: source.locationId, locationSection: source.locationSection, sourceType: source.sourceType, notes: source.notes, addedAt: source.addedAt,
      }});
      destination = lot.id;
    } else {
      await tx.inventoryItem.update({where: {id}, data: attributes});
    }
    await recordInventoryAudit({tx, action: inventoryAuditAction.inventoryEdited, actingUserId: actorId,
      inventoryItemId: destination, before: { id, ...row.before, quantity: row.copies },
      after: {id: destination, ...row.after, quantity: row.quantity, sourceRemaining: row.copies - row.quantity},
      reason: summary.reason});
    outcomes.push({sourceId: id, destinationId: destination, quantity: row.quantity});
  }
  return {changed: summary.changed, skipped: summary.skipped, outcomes};
}

export const returnStock = selection.extend({
  kind: z.literal("uncommit_deck_card"), deckCardId: id, destinationLocationId: id,
  section: z.string().trim().min(1).max(100).nullable(), physicallyReturned: z.literal(true),
}).strict();

export async function describeReturn(tx: Tx, actorId: string, playerId: string, change: z.infer<typeof returnStock>) {
  const row = await tx.deckCard.findFirst({where: {id: change.deckCardId,
    deck: { ownerUserId: actorId, commanderLeagueDeck: null }}, include: {deck: {select: {name: true}}}});
  if (!row) throw new MemberInputError("Choose a row in your own non-league deck.");
  await lockWritableDeck(tx, row.deckId, actorId);
  const destination = await tx.inventoryLocation.findFirst({where: {
    id: change.destinationLocationId, ownerPlayerId: playerId, active: true, kind: "NORMAL", systemManaged: false,
    ...ordinaryStockLocation,
  }});
  if (!destination) throw new MemberInputError("Choose active personal storage.");
  const stock = await tx.inventoryItem.findMany({
    where: { currentOwnerId: playerId, location: {deckId: row.deckId, kind: "DECK"}, quantity: {gt: 0}, seasonCopy: null },
    include: {card: { select: { id: true, name: true, setCode: true, collectorNumber: true, oracleId: true } },
      location: {select: {name: true}}}, orderBy: {id: "asc"},
  });
  const source = stock.find(item => item.id === change.inventoryItemId);
  const rows = await tx.deckCard.findMany({where: {deckId: row.deckId}});
  const allocation = deckRowStock(rows, stock);
  const held = (await bulkReservations(tx, [change.inventoryItemId])).get(change.inventoryItemId) ?? 0;
  if (!source || change.quantity > source.quantity - held ||
      change.quantity > (allocation.lots.get(row.id)?.get(source.id) ?? 0))
    throw new MemberInputError("This deck row no longer holds that many unreserved copies of that printing.");
  const {section, remaining, pendingTotal, totalQuantity} = await readScannerCapacity(tx, {
    locationId: destination.id, ownerPlayerId: playerId, section: change.section,
  });
  if (remaining !== null && change.quantity > remaining) throw new MemberInputError("Choose a destination with enough space.");
  const after = deckRowStock(rows, stock.map(item => item.id === source.id ? {...item, quantity: item.quantity - change.quantity} : item));
  const committed = after.plans.find(plan => plan.rowId === row.id)!.committed;
  return {action: change.kind, deckId: row.deckId, deckName: row.deck.name, deckCardId: row.id,
    revision: row.updatedAt.toISOString(), requestedCardId: row.cardId, planned: row.quantity, committed, missing: row.quantity - committed,
    from: {id: source.locationId, name: source.location?.name, stack: source.id, revision: source.updatedAt.toISOString(),
      quantity: source.quantity, held, printing: source.card, finish: source.foilStatus, condition: source.condition, language: source.language},
    to: {id: destination.id, name: destination.name, section, remaining, pendingTotal, totalQuantity}, quantity: change.quantity};
}

export async function applyReturn(tx: Tx, actorId: string, summary: Awaited<ReturnType<typeof describeReturn>>) {
  const move = await moveInventoryQuantityWithinTransaction(tx, {inventoryItemId: summary.from.stack,
    toLocationId: summary.to.id, toLocationSection: summary.to.section, quantity: summary.quantity});
  const result = {...summary, destinationStack: move.destinationInventoryItemId};
  await recordInventoryAudit({tx, action: inventoryAuditAction.returnedFromDeck, actingUserId: actorId,
    inventoryItemId: move.auditInventoryItemId, after: result});
  return result;
}
