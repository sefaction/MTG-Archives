export type DeckToken = {
  name: string; type: string; scryfallId: string | null; makers: string[];
  /** Known only when the catalog holds the token itself. */
  power?: string | null; toughness?: string | null; loyalty?: string | null;
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The tokens a deck's cards make, once each, from the related parts stored with every card. */
export function deckTokens(rows: { cardName: string; card: { allParts: unknown } | null }[]): DeckToken[] {
  const tokens = new Map<string, DeckToken>();
  for (const { cardName, card } of rows) {
    for (const value of Array.isArray(card?.allParts) ? card.allParts : []) {
      const part = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
      if (part.component !== "token" || typeof part.name !== "string" || !part.name.trim()) continue;
      const type = String(part.type_line ?? part.typeLine ?? "");
      const key = `${part.name}|${type}`;
      const token = tokens.get(key) ?? { name: part.name, type, scryfallId: typeof part.id === "string" && UUID.test(part.id) ? part.id.toLowerCase() : null, makers: [] };
      if (!token.makers.includes(cardName)) token.makers.push(cardName);
      tokens.set(key, token);
    }
  }
  return [...tokens.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Scryfall's image address follows from the card's id, so a token needs no catalog entry of its own. */
export function tokenImage(scryfallId: string | null) {
  return scryfallId && UUID.test(scryfallId)
    ? `https://cards.scryfall.io/normal/front/${scryfallId[0]}/${scryfallId[1]}/${scryfallId}.jpg`
    : null;
}
