import type { DeckSection } from "@prisma/client";
import type { DeckEditorRow } from "@/components/DeckListEditor";

export type QuickAddOption = {
  cardId: string;
  name: string;
  /** Copies of this printing that are not in a deck or an outgoing trade. */
  owned: number;
  /** Does not fit the deck's colors or format. Offered because it was typed in full. */
  outside?: boolean;
  card: NonNullable<DeckEditorRow["card"]>;
};
export type QuickAddition = { option: QuickAddOption; quantity: number; section: DeckSection };

/** Read "4 sol ring" or "4x sol ring". Longer numbers are part of a card name. */
export function parseQuickAdd(text: string) {
  const match = /^\s*(\d{1,2})(?:\s*x)?\s+(.*)$/i.exec(text);
  const quantity = match ? Number(match[1]) : 1;
  return quantity ? { quantity, name: (match ? match[2] : text).trim() } : { quantity: 1, name: text.trim() };
}

const PENDING = "pending:";
export const isPendingRow = (id: string) => id.startsWith(PENDING);

/** Show an addition at once. The saved deck replaces these rows when the page updates. */
export function withQuickAddition(rows: DeckEditorRow[], { option, quantity, section }: QuickAddition): DeckEditorRow[] {
  const match = rows.find((row) => row.card?.id === option.cardId && row.section === section);
  if (match) return rows.map((row) => (row === match ? { ...row, quantity: row.quantity + quantity } : row));
  const isBasicLand = option.card.typeLine.startsWith("Basic Land");
  return [...rows, {
    id: `${PENDING}${section}:${option.cardId}`,
    cardName: option.name,
    section,
    quantity,
    notes: null,
    isCommander: section === "COMMANDER",
    exactOwned: option.owned,
    otherOwned: 0,
    available: option.owned,
    availableExact: option.owned,
    availableOther: 0,
    committedToThisDeck: 0,
    committedToOtherDecks: 0,
    commitmentMissing: isBasicLand ? 0 : quantity,
    commitOptions: [],
    returnOptions: [],
    missing: isBasicLand ? 0 : Math.max(0, quantity - option.owned),
    isBasicLand,
    enoughOwned: isBasicLand || option.owned >= quantity,
    matchType: "",
    locationSummary: "",
    committedQuantity: 0,
    createdAt: new Date().toISOString(),
    card: option.card,
  }];
}

export type DeckRowChange =
  | { kind: "count"; by: 1 | -1 }
  | { kind: "section"; section: DeckSection }
  | { kind: "tags"; tags: string[] }
  | { kind: "remove" };
export type DeckRowEdit = { rowId: string; change: DeckRowChange };

/** The entry a not yet saved row stands for, once its addition is saved. */
export function pendingRowKey(id: string) {
  if (!isPendingRow(id)) return null;
  const [section, ...cardId] = id.slice(PENDING.length).split(":");
  return { section: section as DeckSection, cardId: cardId.join(":") };
}

/** Show an edit at once. The saved deck replaces it when the page updates. */
export function withRowEdit(rows: DeckEditorRow[], { rowId, change }: DeckRowEdit): DeckEditorRow[] {
  const row = rows.find((item) => item.id === rowId);
  if (!row) return rows;
  const without = () => rows.filter((item) => item !== row);
  const recount = (item: DeckEditorRow, by: number) => ({
    ...item,
    quantity: item.quantity + by,
    missing: item.isBasicLand ? 0 : Math.min(item.quantity + by, Math.max(0, item.quantity + by - (item.quantity - item.missing))),
  });
  if (change.kind === "remove") return without();
  if (change.kind === "count")
    return row.quantity + change.by < 1 ? without() : rows.map((item) => (item === row ? recount(item, change.by) : item));
  if (change.kind === "tags") return rows.map((item) => (item === row ? { ...row, tags: change.tags } : item));
  if (change.section === row.section) return rows;
  const same = row.card && rows.find((item) => item !== row && item.card?.id === row.card?.id && item.section === change.section);
  if (same) return without().map((item) => (item === same ? recount(item, row.quantity) : item));
  return rows.map((item) => (item === row ? {
    ...row,
    id: isPendingRow(row.id) ? `${PENDING}${change.section}:${row.card?.id}` : row.id,
    section: change.section,
    isCommander: change.section === "COMMANDER",
  } : item));
}

export type DeckListChange = { add: QuickAddition } | { edit: DeckRowEdit };
export const withDeckChange = (rows: DeckEditorRow[], change: DeckListChange) =>
  "add" in change ? withQuickAddition(rows, change.add) : withRowEdit(rows, change.edit);

export type DeckShortcut = "more" | "fewer" | "remove" | "menu" | "add" | "tags" | DeckSection;
const SHORTCUTS = new Map<string, DeckShortcut>(Object.entries({
  "+": "more", "=": "more", "-": "fewer", Delete: "remove", ".": "menu", t: "tags", "/": "add",
  c: "COMMANDER", d: "MAINBOARD", s: "SIDEBOARD", m: "MAYBEBOARD",
}));
export const deckShortcut = (key: string): DeckShortcut | undefined => SHORTCUTS.get(key.length === 1 ? key.toLowerCase() : key);
