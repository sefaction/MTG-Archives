import { Visibility, type Prisma } from "@prisma/client";
import { replaceDeckTags } from "./deck-tags";

/**
 * A new private deck with the same list. Physical copies, proxies, history and League entries stay with the
 * original. Card notes, the description, folder and deck tags are only copied from your own deck.
 * The caller has checked that this person may see the deck, and holds their deck lock.
 */
export async function copyDeck(tx: Prisma.TransactionClient, deckId: string, userId: string) {
  const source = await tx.deck.findUniqueOrThrow({
    where: { id: deckId },
    include: { tags: { include: { tag: true } }, cards: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] } },
  });
  const own = source.ownerUserId === userId;
  const copy = await tx.deck.create({
    data: {
      ownerUserId: userId,
      name: `Copy of ${source.name}`.slice(0, 120),
      format: source.format,
      visibility: Visibility.PRIVATE,
      bracket: source.bracket,
      bracketUpdatedAt: source.bracket ? new Date() : null,
      bannerPositionX: source.bannerPositionX, bannerPositionY: source.bannerPositionY, bannerZoom: source.bannerZoom,
      ...(own ? { description: source.description, folderId: source.folderId } : {}),
      cards: { create: source.cards.map((row) => ({
        cardId: row.cardId, scryfallId: row.scryfallId, oracleId: row.oracleId, cardName: row.cardName, section: row.section,
        quantity: row.quantity, isCommander: row.isCommander, requestedFinish: row.requestedFinish, tags: row.tags,
        notes: own ? row.notes : null,
      })) },
    },
  });
  if (own) await replaceDeckTags(tx, {
    deckId: copy.id, ownerUserId: userId,
    tags: source.tags.map(({ tag }) => ({ name: tag.name, normalizedName: tag.normalizedName })),
  });
  return copy;
}
