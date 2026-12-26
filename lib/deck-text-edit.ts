import { DeckSection, type Card, type Prisma, type PrismaClient } from "@prisma/client";
import { matchesCardOrFaceName, normalizeCardName } from "./card-face-name";
import { cleanCardTags, splitTags } from "./card-tags";
import { isBasicLandCard } from "./card-types";
import { requireLeaguePrinting } from "./commander-league-inventory";
import { addDeckPrinting } from "./deck-add-printing";
import { parseDecklistText } from "./deck-import";
import { searchDeckQuickAdd } from "./deck-quick-add";
import { editDeckRow } from "./deck-quick-edit";
import { deckListRevision } from "./deck-text";

const MAX_NEW = 60;
type TextRow = Prisma.DeckCardGetPayload<{ include: { card: { select: { setCode: true; collectorNumber: true } } } }>;
type NewCard = Pick<Card, "id" | "name" | "scryfallId" | "oracleId">;
type Target = { section: DeckSection; ident: string; quantity: number; card: NewCard | null; tags: string[] };
const ident = (row: { cardId: string | null; cardName: string }) => row.cardId ?? `name:${normalizeCardName(row.cardName)}`;

/** Work out what the edited text asks for. Nothing is written; every line that cannot be read is reported. */
export async function planDeckText(db: PrismaClient, input: {
  deckId: string; text: string; rows: TextRow[]; ownerPlayerId: string | null; league: { id: string; season: boolean } | null;
}) {
  const { rows, league } = input;
  const problems: string[] = [];
  const targets = new Map<string, Target>();
  let added = 0;
  const tagsByLine: string[][] = [];
  const text = input.text.split(/\r?\n/).map((raw) => { const split = splitTags(raw); tagsByLine.push(split.tags); return split.line; }).join("\n");
  for (const line of parseDecklistText(text).lines) {
    const name = line.parsedName?.trim() ?? "";
    const quantity = line.quantity ?? 1;
    const where = `Line ${line.lineNumber} (${line.rawLine.trim().slice(0, 80)})`;
    if (!name || line.errors.length) { problems.push(`${where}: could not be read.`); continue; }
    if (quantity > 999) { problems.push(`${where}: use 999 copies or fewer.`); continue; }
    const section = line.section ?? DeckSection.MAINBOARD;
    const set = line.parsedSetCode?.toLowerCase(), number = line.parsedCollectorNumber?.toLowerCase();
    const same = rows.filter((row) => matchesCardOrFaceName(row.cardName, normalizeCardName(name)) &&
      (!set || row.card?.setCode.toLowerCase() === set) && (!number || row.card?.collectorNumber.toLowerCase() === number));
    const kept = same.find((row) => row.section === section) ?? same[0];
    let target: Pick<Target, "ident" | "card">;
    if (kept) target = { ident: ident(kept), card: null };
    else {
      if (++added > MAX_NEW) { problems.push(`More than ${MAX_NEW} new cards. Use Paste decklist for a whole new list.`); break; }
      let cardId: string | undefined;
      if (set) {
        const printings = await db.card.findMany({
          where: { setCode: { equals: set, mode: "insensitive" }, ...(number ? { collectorNumber: { equals: number, mode: "insensitive" } } : { name: { startsWith: name, mode: "insensitive" } }) },
          select: { id: true, name: true }, orderBy: { collectorNumber: "asc" }, take: 50,
        });
        cardId = printings.find((card) => matchesCardOrFaceName(card.name, normalizeCardName(name)))?.id;
      } else {
        cardId = (await searchDeckQuickAdd(db, { deckId: input.deckId, query: name, ownerPlayerId: input.ownerPlayerId, league }))
          .find((option) => matchesCardOrFaceName(option.name, normalizeCardName(name)))?.cardId;
      }
      const card = cardId ? await db.card.findUnique({ where: { id: cardId } }) : null;
      if (!card) { problems.push(`${where}: ${league ? "no League card with that name was found." : "no card found. Check the spelling and set."}`); continue; }
      if (league && !(league.season && isBasicLandCard(card))) {
        try { await requireLeaguePrinting(league.id, card.id); }
        catch (error) { problems.push(`${where}: ${error instanceof Error ? error.message : "not a League card."}`); continue; }
      }
      target = { ident: card.id, card };
    }
    const key = `${section}|${target.ident}`;
    const listed = targets.get(key);
    targets.set(key, { section, ...target, card: target.card ?? listed?.card ?? null,
      tags: cleanCardTags([...(listed?.tags ?? []), ...tagsByLine[line.lineNumber - 1]]), quantity: quantity + (listed?.quantity ?? 0) });
  }
  return { targets, problems };
}

/** Change only what differs, so untouched entries keep their notes and printings. The caller holds the writable deck. */
export async function applyDeckText(tx: Prisma.TransactionClient, input: {
  deckId: string; ownerUserId: string; ownerPlayerId: string | null; revision: string; targets: Map<string, Target>;
}) {
  const { deckId, targets } = input;
  const read = () => tx.deckCard.findMany({ where: { deckId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
  let rows = await read();
  if (deckListRevision(rows) !== input.revision)
    throw new Error("The deck changed after you opened the text. Copy your text, close this window and open it again.");
  const edit = (rowId: string, change: Parameters<typeof editDeckRow>[1]["change"]) => editDeckRow(tx, { ...input, rowId, change });
  const keyOf = (row: (typeof rows)[number]) => `${row.section}|${ident(row)}`;

  // A card that only changed section moves, which keeps its notes.
  const present = new Set(rows.map(keyOf));
  for (const row of rows) {
    if (targets.has(keyOf(row))) continue;
    const moved = [...targets.values()].find((target) => target.ident === ident(row) && !present.has(`${target.section}|${target.ident}`));
    if (moved) await edit(row.id, { kind: "section", section: moved.section });
  }
  rows = await read();
  const total = (key: string) => rows.filter((row) => keyOf(row) === key).reduce((sum, row) => sum + row.quantity, 0);
  for (const [key, target] of targets) {
    const extra = target.quantity - total(key);
    if (extra <= 0) continue;
    const row = rows.find((item) => keyOf(item) === key);
    if (row) await edit(row.id, { kind: "set", quantity: row.quantity + extra });
    else {
      const card = target.card ?? await tx.card.findUniqueOrThrow({ where: { id: target.ident } });
      await addDeckPrinting(tx, deckId, card, target.section, extra, null);
    }
  }
  for (const key of new Set(rows.map(keyOf))) {
    let extra = total(key) - (targets.get(key)?.quantity ?? 0);
    for (const row of rows.filter((item) => keyOf(item) === key).reverse()) {
      if (extra <= 0) break;
      const drop = Math.min(extra, row.quantity);
      await edit(row.id, drop === row.quantity ? { kind: "remove" } : { kind: "set", quantity: row.quantity - drop });
      extra -= drop;
    }
  }
  for (const row of await read()) {
    const tags = targets.get(keyOf(row))?.tags ?? [];
    if (tags.join("#") !== row.tags.join("#")) await edit(row.id, { kind: "tags", tags });
  }
}
