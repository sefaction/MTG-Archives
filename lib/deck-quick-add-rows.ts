import type { DeckSection } from "@prisma/client";
import type { DeckEditorRow } from "@/components/DeckListEditor";

export type QuickAddOption = {
  cardId: string;
  name: string;
  /** Copies of this printing that are not in a deck or an outgoing trade. */
  owned: number;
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
