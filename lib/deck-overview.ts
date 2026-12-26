import type { DeckFormat, Prisma } from "@prisma/client";
import { formatCheck } from "./connector-strategy-format";
import { mana, played, type Row } from "./connector-strategy-data";
import { cardPriceNumber, typeGroup, type DeckViewRow } from "./deck-view";
import { deckTokens } from "./deck-tokens";
import { deckFormatLabel } from "./decks";

type DeckRow = Prisma.DeckCardGetPayload<{ include: { card: true } }>;

/** Everything the deck page shows under the list: curve, colors, types, price, rules and tokens. */
export function deckOverview(cards: DeckRow[], format: DeckFormat) {
  const rows: Row[] = cards.map((row) => ({
    ...row, notes: null, setCode: row.card?.setCode ?? null, collectorNumber: row.card?.collectorNumber ?? null,
  }));
  const main = cards.filter((_, index) => played(rows[index]));
  const { curve, production } = mana(rows);

  const types = new Map<string, { count: number; price: number }>();
  let unpriced = 0;
  for (const row of main) {
    const price = cardPriceNumber(row.card?.prices);
    if (price === null) unpriced += row.quantity;
    const label = typeGroup(row as unknown as DeckViewRow);
    const total = types.get(label) ?? { count: 0, price: 0 };
    types.set(label, { count: total.count + row.quantity, price: total.price + (price ?? 0) * row.quantity });
  }

  const checked = format === "CASUAL" || format === "OTHER" ? null : formatCheck(rows, format);
  const label = deckFormatLabel(format);
  const wording: Record<string, string> = { banned: `is banned in ${label}`, not_legal: `is not legal in ${label}` };
  const problems = checked?.findings.filter((finding) => finding.severity === "violation").map((finding) => {
    const text = wording[finding.message] ?? finding.message;
    return finding.card ? `${finding.card}: ${text}` : text;
  });
  return {
    curve, colors: production.colors.filter((color) => color.demandPercent || color.sourceCount),
    types: [...types].map(([type, total]) => ({ type, ...total })).sort((a, b) => b.count - a.count),
    unpriced,
    tokens: deckTokens(main),
    rules: checked && problems ? {
      label, problems: [...new Set(problems)],
      unchecked: new Set(checked.findings.filter((finding) => finding.severity === "unknown" && finding.rowId).map((finding) => finding.rowId)).size,
    } : null,
  };
}
export type DeckOverviewData = ReturnType<typeof deckOverview>;
