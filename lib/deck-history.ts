import type { DeckSection, Prisma } from "@prisma/client";
import { deckRowStock } from "./deck-committed-printings";
import { deckSectionLabel } from "./decks";

type Tx = Prisma.TransactionClient;
type SavedRow = { cardName: string; section: DeckSection; quantity: number; cardId: string | null; notes: string | null; tags?: string[] };
export type DeckHistoryEntry = { batch: string; at: string; lines: string[]; more: number; undo: boolean; undone: boolean };
const SHOWN = 12;

function describe(before: SavedRow | null, after: SavedRow | null) {
  if (!before && after) return `Added ${after.quantity} ${after.cardName} to ${deckSectionLabel(after.section)}`;
  if (before && !after) return `Removed ${before.quantity} ${before.cardName} from ${deckSectionLabel(before.section)}`;
  if (!before || !after) return "";
  const parts = [
    before.quantity !== after.quantity && `${before.quantity} → ${after.quantity}`,
    before.section !== after.section && `${deckSectionLabel(before.section)} → ${deckSectionLabel(after.section)}`,
    before.cardId !== after.cardId && "different printing",
    (before.tags ?? []).join() !== (after.tags ?? []).join() && `tags: ${after.tags?.join(", ") || "none"}`,
    before.notes !== after.notes && "notes changed",
  ].filter(Boolean);
  return `${after.cardName}: ${parts.join(", ") || "changed"}`;
}

/** The newest steps, one for each save. */
export async function readDeckHistory(tx: Tx, deckId: string, take = 40): Promise<DeckHistoryEntry[]> {
  const batches = await tx.deckCardChange.groupBy({ by: ["batch"], where: { deckId }, _max: { id: true }, orderBy: { _max: { id: "desc" } }, take });
  return Promise.all(batches.map(async ({ batch }) => {
    const [count, changes] = await Promise.all([
      tx.deckCardChange.count({ where: { deckId, batch } }),
      tx.deckCardChange.findMany({ where: { deckId, batch }, orderBy: { id: "asc" }, take: SHOWN }),
    ]);
    return {
      batch, at: changes[0].at.toISOString(), undo: changes[0].isUndo, undone: changes[0].undone, more: count - changes.length,
      lines: changes.map((change) => describe(change.before as SavedRow | null, change.after as SavedRow | null)),
    };
  }));
}

/** Put the list back to how it was before its newest step. The caller holds the writable deck.
 * Returns how many cards the step touched when that is a lot and nobody has confirmed it. */
export async function undoDeckStep(tx: Tx, input: { deckId: string; ownerPlayerId: string | null; confirmed: boolean }): Promise<{ confirm?: number; done?: string }> {
  const { deckId, ownerPlayerId } = input;
  const latest = await tx.deckCardChange.findFirst({ where: { deckId, isUndo: false, undone: false }, orderBy: { id: "desc" } });
  if (!latest) throw new Error("There is nothing to undo.");
  const changes = await tx.deckCardChange.findMany({ where: { deckId, batch: latest.batch }, orderBy: { id: "desc" } });
  if (changes.length > 10 && !input.confirmed) return { confirm: changes.length };

  const committed = async () => {
    if (!ownerPlayerId) return 0;
    const rows = await tx.deckCard.findMany({ where: { deckId } });
    const stock = await tx.inventoryItem.findMany({
      where: { currentOwnerId: ownerPlayerId, location: { deckId }, quantity: { gt: 0 } },
      select: { id: true, cardId: true, quantity: true, card: { select: { id: true, name: true, oracleId: true } } },
    });
    return deckRowStock(rows, stock).plans.reduce((total, plan) => total + plan.committed, 0);
  };
  const physical = await committed();
  await tx.$executeRaw`SELECT set_config('app.deck_undo', 'on', true)`;
  for (const change of changes) {
    const same = await tx.$queryRaw<{ same: boolean }[]>`
      SELECT (SELECT to_jsonb(c) - 'updatedAt' FROM "DeckCard" c WHERE c.id = ${change.rowId} AND c."deckId" = ${deckId})
        IS NOT DISTINCT FROM (SELECT h.after - 'updatedAt' FROM "DeckCardChange" h WHERE h.id = ${change.id}) AS same`;
    if (!same[0].same) throw new Error("This card changed in a way that cannot be undone. Refresh to see the current list.");
    const before = change.before as SavedRow | null, after = change.after as SavedRow | null;
    if (after && (!before || before.quantity < after.quantity || before.section !== after.section) &&
      await tx.deckProxyCount.count({ where: { deckCardId: change.rowId } }))
      throw new Error(`${after.cardName} has proxies marked. Clear them in the card's Inventory tab first.`);
    if (!before) await tx.deckCard.delete({ where: { id: change.rowId } });
    else if (!after) await tx.$executeRaw`INSERT INTO "DeckCard" SELECT r.* FROM "DeckCardChange" h
      CROSS JOIN LATERAL jsonb_populate_record(NULL::"DeckCard", h.before) r WHERE h.id = ${change.id}`;
    else await tx.$executeRaw`UPDATE "DeckCard" c SET "cardId" = r."cardId", "scryfallId" = r."scryfallId", "oracleId" = r."oracleId",
        "cardName" = r."cardName", section = r.section, quantity = r.quantity, "isCommander" = r."isCommander",
        "requestedFinish" = r."requestedFinish", notes = r.notes, tags = r.tags, "updatedAt" = now()
      FROM "DeckCardChange" h CROSS JOIN LATERAL jsonb_populate_record(NULL::"DeckCard", h.before) r
      WHERE h.id = ${change.id} AND c.id = ${change.rowId}`;
  }
  if (await committed() < physical)
    throw new Error("Physical copies in this deck need that change. Return them to storage first.");
  await tx.deckCardChange.updateMany({ where: { deckId, batch: latest.batch }, data: { undone: true } });
  await tx.$executeRaw`SELECT set_config('app.deck_undo', '', true)`;
  const first = describe(changes.at(-1)!.before as SavedRow | null, changes.at(-1)!.after as SavedRow | null);
  return { done: `Undid: ${first}${changes.length > 1 ? ` and ${changes.length - 1} more` : ""}.` };
}
