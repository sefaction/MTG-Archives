import { DeckSection, type FoilStatus } from "@prisma/client";
import { deckSectionLabel, deckSections } from "./decks";

export const deckExportCardSelect = {
  section: true, quantity: true, cardName: true, requestedFinish: true,
  card: { select: { setCode: true, collectorNumber: true } },
} as const;

type ExportCard = {
  section: DeckSection;
  quantity: number;
  cardName: string;
  requestedFinish?: FoilStatus | null;
  /** Written only when given: other sites do not read them. */
  tags?: string[];
  card: { setCode: string; collectorNumber: string } | null;
};

function singleLine(value: string) {
  return value.replace(/[\r\n]+/g, " ").trim();
}

export function formatDecklistText(cards: ExportCard[]) {
  const groups = deckSections.flatMap((section) => {
    const lines = cards
      .filter((card) => card.section === section && card.quantity > 0)
      .sort((a, b) => a.cardName.localeCompare(b.cardName) ||
        (a.card?.setCode ?? "").localeCompare(b.card?.setCode ?? "") ||
        (a.card?.collectorNumber ?? "").localeCompare(b.card?.collectorNumber ?? ""))
      .map((card) => {
        const name = singleLine(card.cardName);
        const set = card.card?.setCode;
        const number = card.card?.collectorNumber;
        const printing = set && number && /^[A-Za-z0-9]{2,6}$/.test(set) &&
          /^[A-Za-z0-9-]+$/.test(number)
          ? ` (${set.toUpperCase()}) ${number}` : "";
        const finish = card.requestedFinish === "FOIL" ? " *F*" : card.requestedFinish === "ETCHED" ? " *E*" : "";
        return `${card.quantity} ${name}${printing}${finish}${(card.tags ?? []).map((tag) => ` #${tag}`).join("")}`;
      });
    return lines.length ? [`${deckSectionLabel(section)}\n${lines.join("\n")}`] : [];
  });
  return `${groups.join("\n\n")}\n`;
}

export function decklistFilename(name: string) {
  const slug = name.normalize("NFKD").replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-|-$/g, "").slice(0, 64) || "deck";
  return `${slug}-decklist.txt`;
}
