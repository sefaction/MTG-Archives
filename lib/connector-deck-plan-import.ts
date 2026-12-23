import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { matchesCardOrFaceName, cardOrFaceNameWhere, normalizeCardName } from "./card-face-name";
import { MemberInputError } from "./connector-input-error";
import { parseDecklistText, type DeckImportReviewLine } from "./deck-import";
import { compareCheapestPlayableCards } from "./deck-search";
import { planId, printingFields, printingSelect, type PlanRow } from "./connector-deck-plan-rows";

export const importFields = {
  text: z.string().min(1).max(32_000),
  policy: z.enum(["owned-then-cheapest", "owned-only", "cheapest-only"]).default("owned-then-cheapest"),
  selections: z.array(z.object({ lineNumber: z.number().int().positive(), cardId: planId }).strict()).max(250).optional(),
};
const importInput = z.object(importFields);
type ImportInput = z.infer<typeof importInput>;

const importSelect = {
  ...printingSelect, digital: true, lang: true, oversized: true, layout: true, setType: true,
  games: true, prices: true, releasedAt: true, cardFaces: true, finishes: true,
} as const;
type ImportPrinting = Prisma.CardGetPayload<{ select: typeof importSelect }>;

function matchesHints(card: ImportPrinting, line: DeckImportReviewLine) {
  return matchesCardOrFaceName(card.name, line.parsedName!, card.cardFaces) &&
    (!line.parsedSetCode || card.setCode.toLowerCase() === line.parsedSetCode.toLowerCase()) &&
    (!line.parsedCollectorNumber || card.collectorNumber === line.parsedCollectorNumber);
}

function queryFor(line: DeckImportReviewLine): Prisma.CardWhereInput {
  const setCode = line.parsedSetCode ? { equals: line.parsedSetCode, mode: "insensitive" as const } : undefined;
  const collectorNumber = line.parsedCollectorNumber ?? undefined;
  // A complete hint may name a face instead of the catalog card.
  return {
    ...(setCode && collectorNumber ? {} : cardOrFaceNameWhere(line.parsedName!)),
    setCode, collectorNumber,
  };
}

// The site's resolver can fetch from Scryfall and populate the catalog. A
// connector dry run must use only this transaction's catalog and owner stock.
export async function reviewDeckImport(tx: Prisma.TransactionClient, ownerId: string, input: ImportInput) {
  const { lines, skippedLines } = parseDecklistText(input.text);
  if (!lines.length || lines.length > 500) throw new MemberInputError("Paste 1–500 card lines.");
  const selections = new Map(input.selections?.map(entry => [entry.lineNumber, entry.cardId]));
  if (selections.size !== (input.selections?.length ?? 0) || [...selections.keys()].some(n => !lines.some(line => line.lineNumber === n)))
    throw new MemberInputError("Choose each parsed card line at most once, using its original line number.");
  const { playerId } = await tx.user.findUniqueOrThrow({ where: { id: ownerId }, select: { playerId: true } });
  const resolved: { lineNumber: number; row: PlanRow; warnings: string[]; choice: string }[] = [];
  const ambiguous: { lineNumber: number; name: string; candidates: ReturnType<typeof printingFields>[]; total: number }[] = [];
  const rejected: { lineNumber: number; name: string; reason: string }[] = [];
  for (let offset = 0; offset < lines.length; offset += 30) {
    const batch = lines.slice(offset, offset + 30);
    const queries = batch.filter(line => !!line.parsedName).map(queryFor);
    const catalog = queries.length ? await tx.card.findMany({ where: { OR: queries }, select: importSelect, take: 5001 }) : [];
    if (catalog.length > 5000) throw new MemberInputError("Too many catalog matches. Include set codes and collector numbers.");
    const owned = playerId && input.policy !== "cheapest-only" && catalog.length ? await tx.inventoryItem.groupBy({
      by: ["cardId"], where: { currentOwnerId: playerId, quantity: { gt: 0 }, cardId: { in: catalog.map(card => card.id) } },
      _sum: { quantity: true },
    }) : [];
    const quantities = new Map(owned.map(item => [item.cardId, item._sum.quantity ?? 0]));
    for (const line of batch) {
      const { lineNumber, quantity, section } = line;
      const name = line.parsedName ?? line.rawLine;
      const reject = (reason: string) => rejected.push({ lineNumber, name, reason });
      if (!line.parsedName || !section || !quantity || quantity > 999 || /^\s*0+\s*x?\s+/i.test(line.rawLine)) {
        reject("A card name, valid section and quantity from 1 to 999 are required.");
        continue;
      }
      const exact = !!(line.parsedSetCode && line.parsedCollectorNumber);
      const choice = selections.get(lineNumber);
      const matches = catalog.filter(card => matchesHints(card, line))
        .sort((a, b) => (quantities.get(b.id) ?? 0) - (quantities.get(a.id) ?? 0) ||
          compareCheapestPlayableCards(a, b) || a.id.localeCompare(b.id));
      if (!matches.length) {
        reject("No catalog printing matches this name and the supplied printing hints.");
        continue;
      }
      const identities = new Set(matches.map(card => card.oracleId ?? normalizeCardName(card.name)));
      if (!choice && (identities.size > 1 || (exact && matches.length > 1))) {
        ambiguous.push({ lineNumber, name, candidates: matches.slice(0, 20).map(printingFields), total: matches.length });
        continue;
      }
      const selected = choice ? matches.find(card => card.id === choice) : matches[0];
      if (!selected || (input.policy === "owned-only" && !quantities.has(selected.id))) {
        reject(!selected ? "The selected card does not match this line." : "No owned printing matches this line.");
        continue;
      }
      const requestedFinish = line.physicalFoilStatus === "NONFOIL" ? null : line.physicalFoilStatus;
      const warnings = [...line.warnings];
      if (requestedFinish && Array.isArray(selected.finishes) && !selected.finishes.includes(requestedFinish.toLowerCase()))
        warnings.push("This requested finish is not listed for the selected printing.");
      resolved.push({
        lineNumber, warnings, choice: choice ? "selected" : exact ? "exact" : quantities.has(selected.id) ? "owned" : "cheapest",
        row: { id: "import:" + lineNumber, ...printingFields(selected), requestedFinish, section,
          quantity, isCommander: section === "COMMANDER", notes: null },
      });
    }
  }
  return { policy: input.policy, resolved, ambiguous, rejected, skippedLines: skippedLines.map(line => line.lineNumber) };
}

export function importedPlanRows(review: Awaited<ReturnType<typeof reviewDeckImport>>) {
  const unresolved = [...review.ambiguous, ...review.rejected].map(line => line.lineNumber).sort((a, b) => a - b);
  if (unresolved.length)
    throw new MemberInputError(`Resolve lines ${unresolved.join(", ")} with read_deck_plan import before saving. No cards were changed.`);
  const merged = new Map<string, PlanRow>();
  for (const { row } of review.resolved) {
    const key = JSON.stringify([row.cardId, row.section, row.requestedFinish]);
    const previous = merged.get(key);
    if (!previous) merged.set(key, { ...row });
    else {
      previous.quantity += row.quantity;
      if (previous.quantity > 999) throw new MemberInputError(`Repeated lines exceed 999 copies of ${row.cardName}.`);
    }
  }
  return [...merged.values()];
}
