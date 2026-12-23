import { DeckSection, FoilStatus } from "@prisma/client";
import { z } from "zod";
import { MemberInputError } from "./connector-input-error";
import { deckSectionQuantityTotals, deckTotalQuantity } from "./decks";

export const planId = z.string().min(1).max(200);
export const planQuantity = z.number().int().min(1).max(999);
const section = z.nativeEnum(DeckSection);
const finish = z.nativeEnum(FoilStatus).nullable();
const notes = z.string().max(2000).nullable();

// Snapshot only the plan. No storage, ownership, grant or league data may be
// restored from a version or carried into a new deck.
export const planRow = z.object({
  id: z.string(),
  cardId: z.string().nullable(),
  cardName: z.string(),
  scryfallId: z.string().nullable(),
  oracleId: z.string().nullable(),
  setCode: z.string().nullable(),
  collectorNumber: z.string().nullable(),
  requestedFinish: finish,
  quantity: z.number().int().positive(),
  section,
  isCommander: z.boolean(),
  notes: z.string().nullable(),
});
export type PlanRow = z.infer<typeof planRow>;

export const printingSelect = {
  id: true, name: true, setCode: true, collectorNumber: true, oracleId: true, scryfallId: true,
} as const;

export function printingFields(card: {
  id: string; name: string; setCode: string; collectorNumber: string; oracleId: string | null; scryfallId: string | null;
}) {
  return {
    cardId: card.id, cardName: card.name, setCode: card.setCode, collectorNumber: card.collectorNumber,
    oracleId: card.oracleId, scryfallId: card.scryfallId,
  };
}

export const planEdit = z.discriminatedUnion("type", [
  z.object({ type: z.literal("add"), cardId: planId, quantity: planQuantity, section,
    requestedFinish: finish.optional(), notes: notes.optional() }).strict(),
  z.object({ type: z.literal("set"), rowId: planId, cardId: planId.optional(), quantity: planQuantity.optional(),
    section: section.optional(), requestedFinish: finish.optional(), notes: notes.optional() }).strict(),
  z.object({ type: z.literal("remove"), rowId: planId }).strict(),
]);
type Edit = z.infer<typeof planEdit>;

export function editPlanRows(
  rows: PlanRow[], edits: Edit[], cards: Parameters<typeof printingFields>[0][],
) {
  const byId = new Map(rows.map(row => [row.id, row]));
  const changed = new Set<string>();
  const printing = (id: string) => {
    const card = cards.find(card => card.id === id);
    if (!card) throw new MemberInputError("A printing is unavailable. Review the catalog selection.");
    return printingFields(card);
  };
  const additions: PlanRow[] = [];
  for (const edit of edits) {
    if (edit.type === "add") {
      additions.push({
        id: "new:" + additions.length, ...printing(edit.cardId), section: edit.section,
        isCommander: edit.section === "COMMANDER", requestedFinish: edit.requestedFinish ?? null,
        quantity: edit.quantity, notes: edit.notes ?? null,
      });
      continue;
    }
    const row = byId.get(edit.rowId);
    if (!row || changed.has(edit.rowId)) throw new MemberInputError("Choose each current deck row once.");
    changed.add(edit.rowId);
    if (edit.type === "remove") byId.delete(row.id);
    else byId.set(row.id, {
      ...row,
      ...(edit.cardId && edit.cardId !== row.cardId ? printing(edit.cardId) : {}),
      section: edit.section ?? row.section,
      isCommander: edit.section === undefined ? row.isCommander : edit.section === "COMMANDER",
      quantity: edit.quantity ?? row.quantity,
      notes: edit.notes === undefined ? row.notes : edit.notes,
      requestedFinish: edit.requestedFinish === undefined ? row.requestedFinish : edit.requestedFinish,
    });
  }
  return [...byId.values(), ...additions];
}

function samePrinting(a: PlanRow, b: PlanRow) {
  return a.cardId ? a.cardId === b.cardId : !b.cardId && a.cardName === b.cardName;
}

// Match the same IDs first. Clones and imports have different IDs, so match
// their identical rows before considering a move or a printing substitution.
export function alignPlanRows(before: PlanRow[], desired: PlanRow[], preserveNotes = false) {
  const used = new Set<string>();
  const matched = new Map<PlanRow, PlanRow>();
  const passes: ((a: PlanRow, b: PlanRow) => boolean)[] = [
    (a, b) => a.id === b.id,
    (a, b) => samePrinting(a, b) && a.section === b.section && a.requestedFinish === b.requestedFinish && a.notes === b.notes,
    (a, b) => samePrinting(a, b) && a.section === b.section && a.requestedFinish === b.requestedFinish,
    (a, b) => samePrinting(a, b) && a.requestedFinish === b.requestedFinish,
    (a, b) => samePrinting(a, b) && a.section === b.section,
    (a, b) => !!a.oracleId && a.oracleId === b.oracleId && a.section === b.section,
  ];
  for (const match of passes) {
    for (const next of desired) {
      if (matched.has(next)) continue;
      const row = before.find(row => !used.has(row.id) && match(row, next));
      if (!row) continue;
      matched.set(next, row);
      used.add(row.id);
    }
  }
  return desired.map(next => {
    const row = matched.get(next);
    return row ? { ...next, id: row.id, notes: preserveNotes ? row.notes : next.notes } : next;
  });
}

export function planTotals(rows: PlanRow[]) {
  return { rows: rows.length, deckQuantity: deckTotalQuantity(rows), sections: deckSectionQuantityTotals(rows) };
}

export function diffPlanRows(before: PlanRow[], after: PlanRow[], comparePrintings = false) {
  const matched = comparePrintings ? alignPlanRows(before, after) : after;
  const previous = new Map(before.map(row => [row.id, row]));
  const added: PlanRow[] = [];
  const changed: { before: PlanRow; after: PlanRow }[] = [];
  const moved: typeof changed = [];
  for (const [index, row] of after.entries()) {
    const key = matched[index].id;
    const prior = previous.get(key);
    if (!prior) added.push(row);
    else if (prior.section !== row.section) moved.push({ before: prior, after: row });
    else if (JSON.stringify(planRow.parse(prior)) !== JSON.stringify(planRow.parse(matched[index])))
      changed.push({ before: prior, after: row });
    previous.delete(key);
  }
  return { before: planTotals(before), after: planTotals(after), added, removed: [...previous.values()], changed, moved };
}

export function checkPlanEdits(
  diff: ReturnType<typeof diffPlanRows>,
  settings: { lockedRowIds: string[]; excludedCardIds: string[] },
  proxies: Map<string, number>,
  committed: Map<string, number>,
) {
  const replacements = [...diff.changed, ...diff.moved];
  const check = (before: PlanRow, after?: PlanRow) => {
    if (settings.lockedRowIds.includes(before.id) || proxies.get(before.id))
      throw new MemberInputError(`${before.cardName} is locked or marked as a proxy. Review its settings before editing this row.`);
    const held = committed.get(before.id) ?? 0;
    if (held && (!after || after.quantity < held || after.cardId !== before.cardId ||
      (after.section === "MAYBEBOARD" && before.section !== after.section)))
      throw new MemberInputError(`${before.cardName} has ${held} committed copies. Review uncommit_deck_card separately, then refresh the deck preview.`);
  };
  for (const removed of diff.removed) check(removed);
  for (const { before, after } of replacements) check(before, after);
  for (const row of [...diff.added, ...replacements.map(pair => pair.after)]) {
    if (row.cardId && settings.excludedCardIds.includes(row.cardId))
      throw new MemberInputError(`${row.cardName} is excluded by the deck owner's settings.`);
  }
}
