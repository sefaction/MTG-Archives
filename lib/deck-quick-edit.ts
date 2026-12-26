import { DeckSection, type Prisma } from "@prisma/client";
import { selectedDeckStock } from "./deck-committed-printings";
import { cleanCardTags } from "./card-tags";
import { deckSectionLabel } from "./decks";
import { pendingRowKey, type DeckRowChange } from "./deck-quick-add-rows";

/** One step on one deck entry. The caller holds the writable deck.
 * Counts change by a difference, so quick repeated clicks all land. */
export async function editDeckRow(tx: Prisma.TransactionClient, input: {
  deckId: string; rowId: string; ownerUserId: string; ownerPlayerId: string | null;
  change: DeckRowChange | { kind: "set"; quantity: number };
}) {
  const { deckId, rowId, ownerUserId, ownerPlayerId, change } = input;
  const unsaved = pendingRowKey(rowId);
  const row = await tx.deckCard.findFirst({ where: { deckId, ...(unsaved ?? { id: rowId }) } });
  if (!row) throw new Error("This card is no longer in the deck. Refresh to see the current list.");
  if (change.kind === "section" && change.section === row.section) return;
  if (change.kind === "tags") {
    await tx.deckCard.update({ where: { id: row.id }, data: { tags: cleanCardTags(change.tags) } });
    return;
  }
  const quantity = change.kind === "count" ? row.quantity + change.by : change.kind === "set" ? change.quantity
    : change.kind === "remove" ? 0 : row.quantity;
  if (change.kind === "section" || quantity < row.quantity) {
    const proxies = await tx.deckProxyCount.findUnique({ where: { ownerUserId_deckCardId: { ownerUserId, deckCardId: row.id } } });
    if (proxies) throw new Error("This card has proxies marked. Clear them in the card's Inventory tab first.");
    const stock = ownerPlayerId ? await selectedDeckStock(tx, deckId, ownerPlayerId, [row.id]) : null;
    const committed = [...(stock?.quantities.values() ?? [])].reduce((total, copies) => total + copies, 0);
    if (change.kind === "section" ? change.section === DeckSection.MAYBEBOARD && committed : quantity < committed)
      throw new Error(`${committed} physical ${committed === 1 ? "copy is" : "copies are"} in this deck. Open the card and use Move cards to choose where ${committed === 1 ? "it goes" : "they go"} first.`);
  }
  if (change.kind !== "section") {
    if (quantity > 0) await tx.deckCard.update({ where: { id: row.id }, data: { quantity } });
    else await tx.deckCard.delete({ where: { id: row.id } });
    return;
  }
  const same = row.cardId
    ? await tx.deckCard.findFirst({ where: { deckId, cardId: row.cardId, section: change.section, id: { not: row.id } } })
    : null;
  const isCommander = change.section === DeckSection.COMMANDER;
  if (!same) {
    await tx.deckCard.update({ where: { id: row.id }, data: { section: change.section, isCommander } });
    return;
  }
  if (same.notes && row.notes && same.notes !== row.notes)
    throw new Error(`This card is already in ${deckSectionLabel(change.section)} with different notes. Clear one of the notes first.`);
  await tx.deckCard.update({ where: { id: same.id }, data: { quantity: { increment: row.quantity }, notes: same.notes || row.notes, isCommander,
    tags: cleanCardTags([...same.tags, ...row.tags]) } });
  await tx.deckCard.delete({ where: { id: row.id } });
}
