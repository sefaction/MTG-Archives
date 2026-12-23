import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { ensureDeckLocation } from "../lib/deck-commitments";

type Member = {call(name: string, input: Record<string, unknown>): Promise<any>};

// Called by the opt-in local connector verifier with isolated member grants.
export async function verifyPhysicalStock(db: PrismaClient, owner: Member, other: Member, [id]: string[], cardId: string) {
  const preview = (change: object, caller = owner) => caller.call("preview_member_change", {change});
  const confirm = (confirmationToken: string) => owner.call("confirm_member_change", {confirmationToken});
  const box = await db.inventoryLocation.create({data: {
    ownerPlayerId: id, name: "Physical stock", normalizedName: "physical stock", visibility: "PRIVATE", description: "Keep me",
    storageLayout: {capacity: 10, sections: [{name: "Top", capacity: 8}]},
  }});
  const deck = await db.deck.create({data: {
    ownerUserId: id, name: "Physical stock", cards: {create: {cardName: "test", cardId, quantity: 2}},
  }, include: {ownerUser: {select: {playerId: true}}, cards: true}});
  const committed = await ensureDeckLocation(db, deck);
  const where = {locationId: {in: [box.id, committed.id]}};
  const keep = {currentOwnerId: id, cardId, quantity: 4, condition: "NM", originalOpenerId: id, notes: "keep"};
  const stack = await db.inventoryItem.create({data: {...keep, locationId: box.id, locationSection: "Top"}});
  const held = await db.inventoryItem.create({data: {...keep, quantity: 1, locationId: committed.id}});
  const selection = {inventoryItemId: stack.id, quantity: 2, locationId: box.id, section: "Top"};
  const edit = {kind: "update_inventory_bulk", rows: [selection], set: {condition: "LP"}, reason: "Two worn copies"};
  const layout = {capacity: 9, sections: [{name: "Top", capacity: 5}, {name: "Bottom", capacity: 4}]};
  const rename = {kind: "update_location", locationId: box.id, name: "Updated physical stock", layout};
  const incoming = {kind: "uncommit_deck_card", inventoryItemId: held.id, quantity: 1,
    deckCardId: deck.cards[0].id, destinationLocationId: box.id, section: "Bottom", physicallyReturned: true};
  try {
    for (const change of [edit, rename, incoming]) await assert.rejects(preview(change, other));
    await assert.rejects(preview({...edit, rows: [selection, selection]}));
    await assert.rejects(preview({...rename, layout: {capacity: 5, sections: [...layout.sections, {name: " top ", capacity: 1}]}}));
    await assert.rejects(preview({...rename, locationId: committed.id}));
    assert.equal((await preview({...edit, rows: [{...selection, sourceBatch: 123}]})).summary.changed, 0);
    assert.equal((await preview({...edit, set: {finish: "ETCHED"}})).summary.skipped, 2);
    const old = await preview(edit);
    await db.inventoryItem.update({where: {id: stack.id}, data: {notes: "keep updated"}});
    await assert.rejects(confirm(old.confirmationToken), /changed/);
    const mixed = await preview({...edit, rows: [selection, {inventoryItemId: held.id, quantity: 1, locationId: committed.id, section: null}]});
    assert.equal(mixed.summary.rows[0].operation, "split");
    const receipt = await confirm(mixed.confirmationToken);
    assert.equal(receipt.result.changed, 2);
    assert.equal(receipt.result.skipped, 1);
    assert.equal((await confirm(mixed.confirmationToken)).replay, true);
    const split = await db.inventoryItem.findUniqueOrThrow({where: {id: receipt.result.outcomes[0].destinationId}});
    assert.equal(split.quantity, 2);
    assert.equal(split.condition, "LP");
    assert.equal(split.originalOpenerId, id);
    assert.equal(split.notes, "keep updated");
    const stale = await preview(rename);
    const pull = await preview(incoming);
    assert.equal(pull.summary.missing, 2);
    assert.equal(pull.summary.committed, 0);
    assert.equal((await confirm(pull.confirmationToken)).result.to.section, "Bottom");
    assert.equal((await confirm(pull.confirmationToken)).replay, true);
    assert.equal((await db.deckCard.findUniqueOrThrow({where: {id: deck.cards[0].id}})).quantity, 2);
    await assert.rejects(confirm(stale.confirmationToken), /changed/);
    const over = await preview({...rename, layout: {...layout, capacity: 1}});
    assert.equal(over.summary.overCapacity, true);
    const settings = await preview(rename);
    assert.equal(settings.summary.occupied, 5);
    assert.equal(settings.summary.pending, 0);
    assert.deepEqual((await confirm(settings.confirmationToken)).result.layout, layout);
    assert.equal((await confirm(settings.confirmationToken)).replay, true);
    const saved = await db.inventoryLocation.findUniqueOrThrow({where: {id: box.id}});
    assert.equal(saved.description, "Keep me");
    assert.equal(saved.visibility, "PRIVATE");
    const space = await owner.call("find_storage_space", {name: rename.name, onlyWithSpace: false});
    assert.equal(space.rows[0].remaining, 4);
    assert.equal((await db.inventoryItem.aggregate({where, _sum: {quantity: true}}))._sum.quantity, 5);
  } finally {
    await db.inventoryItem.deleteMany({where});
    await db.deck.delete({where: {id: deck.id}});
    await db.inventoryLocation.delete({where: {id: box.id}});
  }
}
