import type { Prisma } from "@prisma/client";
import { cleanCardTags } from "./card-tags";
import { normalizeCardName } from "./card-face-name";
import { editDeckRow } from "./deck-quick-edit";

type TaggedCard = { cardName: string; oracleId: string | null; tags: string[] };
/** Tags the owner has used in other decks. `byRow` is keyed by the entry in this deck. */
export type SharedCardTags = { byRow: Record<string, string[]>; all: string[] };

/** Match by card, whatever its printing. The most used tag and spelling come first. */
export function sharedCardTags(rows: (Omit<TaggedCard, "tags"> & { id: string })[], others: TaggedCard[]): SharedCardTags {
  const counts = new Map<string, Map<string, number>>();
  const add = (key: string, tag: string) => {
    const tags = counts.get(key) ?? new Map<string, number>();
    counts.set(key, tags.set(tag, (tags.get(tag) ?? 0) + 1));
  };
  for (const card of others) for (const tag of cleanCardTags(card.tags)) {
    add("all", tag);
    add(`name:${normalizeCardName(card.cardName)}`, tag);
    if (card.oracleId) add(`oracle:${card.oracleId}`, tag);
  }
  // One spelling everywhere: the one used most.
  const spelling = new Map([...(counts.get("all") ?? [])].sort((a, b) => a[1] - b[1] || b[0].localeCompare(a[0])).map(([tag]) => [tag.toLowerCase(), tag]));
  const ranked = (key: string) => {
    const totals = new Map<string, number>();
    for (const [tag, count] of counts.get(key) ?? []) totals.set(tag.toLowerCase(), (totals.get(tag.toLowerCase()) ?? 0) + count);
    return [...totals].map(([tag, count]) => ({ tag: spelling.get(tag) ?? tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag)).map(({ tag }) => tag);
  };
  const byRow: Record<string, string[]> = {};
  for (const row of rows) {
    const byOracle = row.oracleId ? ranked(`oracle:${row.oracleId}`) : [];
    const tags = byOracle.length ? byOracle : ranked(`name:${normalizeCardName(row.cardName)}`);
    if (tags.length) byRow[row.id] = cleanCardTags(tags);
  }
  return { byRow, all: ranked("all") };
}

export async function readSharedCardTags(tx: Prisma.TransactionClient, deckId: string, ownerUserId: string) {
  const select = { id: true, cardName: true, oracleId: true, tags: true, card: { select: { oracleId: true } } } as const;
  const [rows, others] = await Promise.all([
    tx.deckCard.findMany({ where: { deckId }, select }),
    tx.deckCard.findMany({ where: { deckId: { not: deckId }, deck: { ownerUserId }, tags: { isEmpty: false } }, select }),
  ]);
  const withOracle = <T extends { oracleId: string | null; card: { oracleId: string | null } | null }>(row: T) => ({ ...row, oracleId: row.oracleId ?? row.card?.oracleId ?? null });
  return { rows, shared: sharedCardTags(rows.map(withOracle), others.map(withOracle)) };
}

/** Give untagged cards the chosen tags they carry in the owner's other decks. The caller holds the writable deck. */
export async function applySharedCardTags(tx: Prisma.TransactionClient, input: {
  deckId: string; ownerUserId: string; ownerPlayerId: string | null; tags: string[];
}) {
  const wanted = new Set(input.tags.map((tag) => tag.toLowerCase()));
  const { rows, shared } = await readSharedCardTags(tx, input.deckId, input.ownerUserId);
  let changed = 0;
  for (const row of rows) {
    const tags = (shared.byRow[row.id] ?? []).filter((tag) => wanted.has(tag.toLowerCase()));
    if (row.tags.length || !tags.length) continue;
    await editDeckRow(tx, { ...input, rowId: row.id, change: { kind: "tags", tags } });
    changed++;
  }
  return changed;
}
