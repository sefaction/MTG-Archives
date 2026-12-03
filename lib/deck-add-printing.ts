import { DeckSection, type Card, type Prisma } from "@prisma/client";

export async function addDeckPrinting(
  tx: Prisma.TransactionClient,
  deckId: string,
  card: Pick<Card, "id" | "name" | "scryfallId" | "oracleId">,
  section: DeckSection,
  quantity: number,
  notes: string | null,
) {
  const existing = await tx.deckCard.findFirst({
    where: { deckId, cardId: card.id, section },
  });
  if (existing) {
    return tx.deckCard.update({
      where: { id: existing.id },
      data: {
        quantity: existing.quantity + quantity,
        notes: notes || existing.notes,
      },
    });
  } else {
    return tx.deckCard.create({
      data: {
        deckId,
        cardId: card.id,
        scryfallId: card.scryfallId,
        oracleId: card.oracleId,
        cardName: card.name,
        section,
        quantity,
        isCommander: section === DeckSection.COMMANDER,
        notes,
      },
    });
  }
}
