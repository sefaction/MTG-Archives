import { DeckSection, Visibility, type Prisma, type PrismaClient } from "@prisma/client";
import { deckCopyCards } from "./deck-copy";
import { lockDeckOwners, lockDeckRows } from "./deck-write-fence";

type Tx = Prisma.TransactionClient;
type Reader = Pick<PrismaClient, "deck" | "inventoryItem" | "deckCardChange">;

/** A problem the player can fix. Its message is shown on the page. */
export class DeckVersionError extends Error {}

/** A version follows the League rules of its Main, but is never submitted itself, so it is never locked. */
export function withMainLeague<L extends object, D extends { commanderLeagueDeck: L | null; mainDeck: { commanderLeagueDeck: L | null } | null }>(deck: D): D {
  const league = deck.mainDeck?.commanderLeagueDeck;
  return league ? { ...deck, commanderLeagueDeck: "submissions" in league ? { ...league, submissions: [] } : league } : deck;
}

/** For pages and dialogs that only have room for one name. */
export function deckFullName(deck: { name: string; mainDeck?: { name: string } | null }) {
  return deck.mainDeck ? `${deck.mainDeck.name} · ${deck.name}` : deck.name;
}

export function requireMainDeck(deck: { mainDeckId: string | null }) {
  if (deck.mainDeckId) throw new DeckVersionError("This is a version. Open Main to do that.");
}

type ListRow = { cardName: string; oracleId: string | null; quantity: number; section: DeckSection | string };

/** The same card in any printing. */
export const deckCardKey = (row: { cardName: string; oracleId: string | null }) => row.oracleId || row.cardName.trim().toLowerCase();

/** Cards added and cut against Main. Another printing of the same card is not a difference. */
export function deckListDifference(main: ListRow[], version: ListRow[]) {
  const counts = new Map<string, number>();
  for (const [rows, sign] of [[main, -1], [version, 1]] as const) for (const row of rows) {
    if (row.section === DeckSection.MAYBEBOARD) continue;
    const key = deckCardKey(row);
    counts.set(key, (counts.get(key) ?? 0) + sign * row.quantity);
  }
  let added = 0, cut = 0;
  for (const count of counts.values()) if (count > 0) added += count; else cut -= count;
  return { added, cut };
}

export function differenceLabel({ added, cut }: { added: number; cut: number }) {
  if (!added && !cut) return "Same as Main";
  if (added === cut) return `${added} ${added === 1 ? "swap" : "swaps"} from Main`;
  return [added && `${added} added`, cut && `${cut} cut`].filter(Boolean).join(", ");
}

export type DeckVersionOption = { id: string; name: string; isMain: boolean; detail: string; changedAt: string };

/** Main first, then its versions with the newest first. */
export async function readDeckVersions(db: Reader, mainDeckId: string): Promise<DeckVersionOption[]> {
  const decks = await db.deck.findMany({
    where: { OR: [{ id: mainDeckId }, { mainDeckId }] },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: { id: true, name: true, createdAt: true, mainDeckId: true, commanderLeagueDeck: { select: { id: true } },
      cards: { select: { cardName: true, oracleId: true, quantity: true, section: true } } },
  });
  const main = decks.find((deck) => !deck.mainDeckId);
  if (!main) return [];
  const [real, changes] = await Promise.all([
    db.inventoryItem.aggregate({ where: { quantity: { gt: 0 }, location: { deckId: mainDeckId } }, _sum: { quantity: true } }),
    db.deckCardChange.groupBy({ by: ["deckId"], where: { deckId: { in: decks.map((deck) => deck.id) } }, _max: { at: true } }),
  ]);
  const changed = new Map(changes.map((row) => [row.deckId, row._max.at]));
  return [main, ...decks.filter((deck) => deck.mainDeckId)].map((deck) => {
    const cards = deck.cards.reduce((sum, row) => sum + (row.section === DeckSection.MAYBEBOARD || row.section === DeckSection.SIDEBOARD ? 0 : row.quantity), 0);
    return {
      id: deck.id, name: deck.mainDeckId ? deck.name : "Main", isMain: !deck.mainDeckId,
      detail: [`${cards} ${cards === 1 ? "card" : "cards"}`, deck.mainDeckId ? differenceLabel(deckListDifference(main.cards, deck.cards))
        : !main.commanderLeagueDeck && `${real._sum.quantity ?? 0} real copies`].filter(Boolean).join(", "),
      changedAt: (changed.get(deck.id) ?? deck.createdAt).toISOString(),
    };
  });
}

async function checkVersionName(tx: Tx, mainDeckId: string, value: string, exceptId?: string) {
  const name = value.trim().replace(/\s+/g, " ");
  if (!name) throw new DeckVersionError("Give this version a name.");
  if (name.length > 60) throw new DeckVersionError("Use 60 characters or fewer.");
  if (name.toLowerCase() === "main" || await tx.deck.findFirst({
    where: { mainDeckId, name: { equals: name, mode: "insensitive" }, ...(exceptId ? { id: { not: exceptId } } : {}) }, select: { id: true },
  })) throw new DeckVersionError(`This deck already has a version named ${name}.`);
  return name;
}

/** A new version with the same list as the one being looked at. Real copies, proxies and history stay where they are. */
export async function createDeckVersion(tx: Tx, input: { sourceDeckId: string; ownerUserId: string; name: string }) {
  await lockDeckOwners(tx, [input.ownerUserId]);
  const source = await tx.deck.findUnique({
    where: { id: input.sourceDeckId },
    include: { cards: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] } },
  });
  if (!source || source.ownerUserId !== input.ownerUserId) throw new DeckVersionError("This deck changed. Refresh and try again.");
  const mainDeckId = source.mainDeckId ?? source.id;
  const version = await tx.deck.create({
    data: {
      mainDeckId, ownerUserId: source.ownerUserId, visibility: Visibility.PRIVATE,
      name: await checkVersionName(tx, mainDeckId, input.name),
      format: source.format, bracket: source.bracket, bracketUpdatedAt: source.bracket ? new Date() : null,
      bannerPositionX: source.bannerPositionX, bannerPositionY: source.bannerPositionY, bannerZoom: source.bannerZoom,
      cards: { create: deckCopyCards(source.cards, true) },
    },
    select: { id: true, name: true },
  });
  // Its history starts here, so Undo can never empty a new version.
  await tx.deckCardChange.deleteMany({ where: { deckId: version.id } });
  return version;
}

async function lockVersion(tx: Tx, id: string, ownerUserId: string) {
  await lockDeckOwners(tx, [ownerUserId]);
  await lockDeckRows(tx, [id]);
  const version = await tx.deck.findUnique({ where: { id }, select: { ownerUserId: true, mainDeckId: true } });
  if (!version?.mainDeckId || version.ownerUserId !== ownerUserId) throw new DeckVersionError("This version is no longer there. Refresh the page.");
  return version.mainDeckId;
}

export async function renameDeckVersion(tx: Tx, input: { id: string; ownerUserId: string; name: string }) {
  const mainDeckId = await lockVersion(tx, input.id, input.ownerUserId);
  const name = await checkVersionName(tx, mainDeckId, input.name, input.id);
  await tx.deck.update({ where: { id: input.id }, data: { name } });
  return mainDeckId;
}

export async function deleteDeckVersion(tx: Tx, input: { id: string; ownerUserId: string }) {
  const mainDeckId = await lockVersion(tx, input.id, input.ownerUserId);
  await tx.deck.delete({ where: { id: input.id } });
  return mainDeckId;
}

/** When a deck changes hands its versions stay behind as the giver's own private decks. The caller holds the giver's owner lock. */
export async function detachDeckVersions(tx: Tx, mainDeckId: string) {
  return tx.$executeRaw`UPDATE "Deck" v SET "mainDeckId" = NULL, "updatedAt" = now(),
      name = left(m.name, 57) || ' · ' || v.name
    FROM "Deck" m WHERE m.id = v."mainDeckId" AND m.id = ${mainDeckId}`;
}
