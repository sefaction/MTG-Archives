import { createHash } from "node:crypto";
import { DeckFormat, type Prisma } from "@prisma/client";
import { z } from "zod";
import { deckLabelContext } from "./connector-deck-labels";
import { importFields, importedPlanRows, reviewDeckImport } from "./connector-deck-plan-import";
import {
  alignPlanRows, checkPlanEdits, diffPlanRows, editPlanRows, planEdit,
  planId, planRow, planTotals, printingSelect, type PlanRow,
} from "./connector-deck-plan-rows";
import { readDeckProxies, readDeckSettings } from "./connector-deck-settings";
import { MemberInputError } from "./connector-input-error";
import { deckRowStock } from "./deck-committed-printings";
import { assertDeckUnreserved, DeckTradeWriteError, lockDeckOwners, lockWritableDeck } from "./deck-write-fence";
import { selectInventoryCardPrice } from "./inventory-price";
import { resolveDeckVisibility } from "./visibility";

type Tx = Prisma.TransactionClient;
const name = z.string().trim().min(1).max(160);
const existing = { deckId: planId, sourceRevision: z.string().regex(/^[a-f0-9]{64}$/) };
const versionRef = z.object({ deckId: planId, versionId: planId.optional() }).strict();

export const deckPlanRead = z.object({
  operation: z.discriminatedUnion("type", [
    z.object({ type: z.literal("inspect"), deckId: planId, versionOffset: z.number().int().nonnegative().optional() }).strict(),
    z.object({ type: z.literal("compare"), before: versionRef, after: versionRef }).strict(),
    z.object({ type: z.literal("import"), deckId: planId.optional(), ...importFields }).strict(),
  ]),
});

export const deckPlanChange = z.object({
  kind: z.literal("edit_deck_plan"),
  operation: z.discriminatedUnion("type", [
    z.object({ type: z.literal("import"), ...importFields, target: z.discriminatedUnion("type", [
      z.object({ type: z.literal("new"), name, format: z.nativeEnum(DeckFormat).default("CASUAL") }).strict(),
      z.object({ type: z.literal("replace"), ...existing }).strict(),
    ]) }).strict(),
    z.object({ type: z.literal("edit"), ...existing, edits: z.array(planEdit).min(1).max(250) }).strict(),
    z.object({ type: z.literal("save"), ...existing, name }).strict(),
    z.object({ type: z.literal("clone"), ...existing, name, versionId: planId.optional() }).strict(),
    z.object({ type: z.literal("restore"), ...existing, versionId: planId }).strict(),
  ]),
}).strict();
type Change = z.infer<typeof deckPlanChange>;

const unavailable = () => new MemberInputError("Choose an ordinary deck you own.");
const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

async function currentRows(tx: Tx, deckId: string) {
  const rows = await tx.deckCard.findMany({
    where: { deckId }, orderBy: { id: "asc" },
    include: { card: { select: { setCode: true, collectorNumber: true } } },
  });
  const plan = rows.map(row => planRow.parse({
    ...row, setCode: row.card?.setCode ?? null, collectorNumber: row.card?.collectorNumber ?? null,
  }));
  return { plan, revisions: rows.map(row => row.updatedAt) };
}

async function ownedDeck(tx: Tx, ownerUserId: string, id: string) {
  const deck = await tx.deck.findFirst({
    where: { id, ownerUserId, commanderLeagueDeck: null, mainDeckId: null },
    select: { id: true, name: true, format: true, visibility: true, updatedAt: true,
      ownerUser: { select: { playerId: true, deckDefaultVisibility: true } } },
  });
  if (!deck) throw unavailable();
  return deck;
}

async function state(tx: Tx, ownerUserId: string, deckId: string) {
  const deck = await ownedDeck(tx, ownerUserId, deckId);
  const [{ plan: rows, revisions }, settings, proxies, labels, stock] = await Promise.all([
    currentRows(tx, deckId),
    readDeckSettings(tx, ownerUserId, deckId),
    readDeckProxies(tx, ownerUserId, [deckId]),
    deckLabelContext(tx, ownerUserId, deckId),
    tx.inventoryItem.findMany({
      where: { location: { deckId }, quantity: { gt: 0 } }, orderBy: { id: "asc" },
      select: { currentOwnerId: true, id: true, cardId: true, quantity: true, card: { select: { id: true, name: true, oracleId: true } } },
    }),
  ]);
  if (stock.some(item => item.currentOwnerId !== deck.ownerUser.playerId))
    throw new MemberInputError("Review the ownership of committed copies on the site before editing this deck.");
  const { plans } = deckRowStock(rows, stock);
  const committed = new Map(plans.map(({ rowId, committed }) => [rowId, committed]));
  const sourceRevision = digest([deck, rows, revisions, stock, labels.sourceRevision, settings, [...proxies].sort()]);
  return { deck, rows, sourceRevision, committed, settings, proxies,
    visibility: resolveDeckVisibility(deck.ownerUser.deckDefaultVisibility, deck.visibility) };
}

async function version(tx: Tx, ownerUserId: string, id: string, sourceDeckId?: string) {
  const saved = await tx.deckPlanVersion.findFirst({ where: { id, ownerUserId, sourceDeckId } });
  if (!saved) throw new MemberInputError("Choose a version from your own private history.");
  return { ...saved, rows: z.array(planRow).parse(saved.rows) };
}

async function comparisonRows(tx: Tx, owner: string, ref: z.infer<typeof versionRef>) {
  if (ref.versionId) return (await version(tx, owner, ref.versionId, ref.deckId)).rows;
  await ownedDeck(tx, owner, ref.deckId);
  return (await currentRows(tx, ref.deckId)).plan;
}

export async function readDeckPlan(tx: Tx, actorId: string, input: z.infer<typeof deckPlanRead>) {
  const op = input.operation;
  if (op.type === "import") {
    const current = op.deckId ? await state(tx, actorId, op.deckId) : null;
    return { type: op.type, sourceRevision: current?.sourceRevision,
      ...await reviewDeckImport(tx, actorId, current?.settings.ownedOnly ? { ...op, policy: "owned-only" } : op) };
  }
  if (op.type === "compare") {
    const before = await comparisonRows(tx, actorId, op.before);
    const after = await comparisonRows(tx, actorId, op.after);
    return { ...op, diff: diffPlanRows(before, after, true) };
  }
  const current = await state(tx, actorId, op.deckId);
  const skip = op.versionOffset ?? 0;
  const versions = await tx.deckPlanVersion.findMany({
    where: { ownerUserId: actorId, sourceDeckId: op.deckId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip, take: 51, select: { id: true, name: true, createdAt: true },
  });
  return {
    type: op.type, deckId: op.deckId, name: current.deck.name, format: current.deck.format, visibility: current.visibility,
    sourceRevision: current.sourceRevision, totals: planTotals(current.rows),
    rows: current.rows.map(row => ({ ...row, committed: current.committed.get(row.id) ?? 0,
      locked: current.settings.lockedRowIds.includes(row.id), proxies: current.proxies.get(row.id) ?? 0 })),
    versions: versions.slice(0, 50), nextVersionOffset: versions.length > 50 ? skip + 50 : null,
  };
}

async function checkOwnedOnly(tx: Tx, playerId: string | null, before: PlanRow[], after: PlanRow[]) {
  const totals = (rows: PlanRow[]) => {
    const result = new Map<string, number>();
    for (const row of rows) if (row.cardId) result.set(row.cardId, (result.get(row.cardId) ?? 0) + row.quantity);
    return result;
  };
  const previous = totals(before);
  const increased = [...totals(after)].filter(([id, quantity]) => quantity > (previous.get(id) ?? 0));
  if (!increased.length) return;
  const owned = playerId ? await tx.inventoryItem.groupBy({
    by: ["cardId"], where: { currentOwnerId: playerId, quantity: { gt: 0 }, cardId: { in: increased.map(([id]) => id) } },
    _sum: { quantity: true },
  }) : [];
  const available = new Map(owned.map(item => [item.cardId, item._sum.quantity ?? 0]));
  if (increased.some(([id, quantity]) => quantity > (available.get(id) ?? 0)))
    throw new MemberInputError("This addition exceeds the copies you own. Review the owned-only deck preference.");
}

async function reviewRules(tx: Tx, rows: PlanRow[], format: DeckFormat, budgetUsd: number | null) {
  const warnings: string[] = [];
  const ids = new Set(rows.flatMap(row => row.cardId ? [row.cardId] : []));
  const cards = await tx.card.findMany({
    where: { id: { in: [...ids] } }, orderBy: { id: "asc" },
    select: { ...printingSelect, legalities: true, prices: budgetUsd !== null },
  });
  if (cards.length !== ids.size) throw new MemberInputError("A saved printing is unavailable. Review the version before restoring.");
  if (rows.some(row => !row.cardId)) warnings.push("Some rows have unresolved printings.");
  if (format === "COMMANDER" && !rows.some(row => row.isCommander)) warnings.push("No commander is selected.");
  for (const card of cards) {
    const rules = card.legalities;
    if (!rules || Array.isArray(rules) || typeof rules !== "object") continue;
    const legality = rules[format.toLowerCase()];
    if (legality === "banned" || legality === "not_legal" || legality === "restricted")
      warnings.push(`${card.name} is listed as ${legality.replace("_", " ")} for ${format}.`);
  }
  if (budgetUsd !== null) {
    const prices = new Map(cards.map(card => [card.id, card.prices]));
    let total = 0, unknown = 0;
    for (const row of rows) {
      const price = selectInventoryCardPrice(prices.get(row.cardId ?? ""), row.requestedFinish);
      if (price?.currency === "USD") total += price.amount * row.quantity;
      else unknown += row.quantity;
    }
    if (total > budgetUsd) warnings.push(`Known USD prices total $${total.toFixed(2)}, above the $${budgetUsd.toFixed(2)} budget.`);
    if (unknown) warnings.push(`${unknown} copies have no matching USD price for the budget check.`);
  }
  return { warnings, catalogRevision: digest(cards) };
}

async function reviewedState(tx: Tx, owner: string, deckId: string, confirming: boolean) {
  try {
    if (confirming) await lockWritableDeck(tx, deckId, owner);
    const current = await state(tx, owner, deckId);
    if (!confirming) await assertDeckUnreserved(tx, deckId);
    return current;
  } catch (error) {
    if (error instanceof DeckTradeWriteError) throw new MemberInputError(error.message);
    throw error;
  }
}

export async function describeDeckPlan(tx: Tx, actorId: string, change: Change, confirming = false) {
  const op = change.operation;
  const target = op.type === "import" ? op.target : op;
  if (confirming && target.type === "new") await lockDeckOwners(tx, [actorId]);
  const current = target.type === "new" ? null : await reviewedState(tx, actorId, target.deckId, confirming);
  if (target.type !== "new" && current?.sourceRevision !== target.sourceRevision)
    throw new MemberInputError("The deck, settings, rules or commitments changed. Inspect the deck and request a fresh preview.");
  const creating = target.type === "new" || op.type === "clone";
  const before = creating ? [] : current!.rows;
  let after = before;
  let format = target.type === "new" ? target.format : current!.deck.format;
  const warnings: string[] = [];
  if (op.type === "import") {
    const review = await reviewDeckImport(tx, actorId, current?.settings.ownedOnly ? { ...op, policy: "owned-only" } : op);
    const imported = importedPlanRows(review);
    after = alignPlanRows(before, imported, true);
    for (const line of review.resolved)
      for (const warning of line.warnings) warnings.push(`Line ${line.lineNumber}: ${warning}`);
  } else if (op.type === "edit") {
    const ids = op.edits.flatMap(edit => edit.type !== "remove" && edit.cardId ? [edit.cardId] : []);
    const cards = await tx.card.findMany({ where: { id: { in: ids } }, select: printingSelect });
    after = editPlanRows(before, op.edits, cards);
  } else if (op.type === "clone") {
    const source = op.versionId ? await version(tx, actorId, op.versionId, op.deckId) : null;
    after = source?.rows ?? current!.rows;
    format = source?.format ?? format;
  } else if (op.type === "restore") {
    const source = await version(tx, actorId, op.versionId);
    after = alignPlanRows(before, source.rows);
    warnings.push("A private version of the current list will be saved before restoring.");
  }
  const diff = diffPlanRows(before, after);
  if (current && !creating && op.type !== "save") {
    checkPlanEdits(diff, current.settings, current.proxies, current.committed);
    if (current.settings.ownedOnly) await checkOwnedOnly(tx, current.deck.ownerUser.playerId, before, after);
    if (!diff.added.length && !diff.changed.length && !diff.moved.length && !diff.removed.length)
      throw new MemberInputError("The selection would leave this deck unchanged.");
    if (current.visibility === "PUBLIC") warnings.push("Changes to this published list will be public. Saved versions remain private.");
  }
  const rules = await reviewRules(tx, after, format, creating ? null : current?.settings.budgetUsd ?? null);
  return {
    action: change.kind, operation: op.type, sourceDeckId: current?.deck.id ?? null,
    sourceRevision: current?.sourceRevision ?? null, catalogRevision: rules.catalogRevision,
    deckId: creating ? null : current!.deck.id, format, visibility: creating ? "PRIVATE" : current!.visibility,
    name: target.type === "new" || target.type === "clone" ? target.name : current!.deck.name,
    versionName: op.type === "save" ? op.name : null,
    versionId: op.type === "clone" || op.type === "restore" ? op.versionId ?? null : null,
    diff, warnings: [...warnings, ...rules.warnings], physicalCopiesMoved: 0,
  };
}

type Summary = Awaited<ReturnType<typeof describeDeckPlan>>;

function rowData(row: PlanRow) {
  const { id, setCode, collectorNumber, ...data } = row;
  return data;
}

// Called only after confirmation re-read and digest equality, inside the
// connector's serializable transaction with the owner's write fence held.
export async function applyDeckPlan(tx: Tx, actorId: string, change: Change, summary: Summary) {
  const op = change.operation;
  let savedVersionId: string | null = null;
  if (op.type === "save" || op.type === "restore") {
    const saved = await tx.deckPlanVersion.create({
      data: {
        ownerUserId: actorId, sourceDeckId: op.deckId, deckName: summary.name, format: summary.format,
        name: op.type === "save" ? op.name : "Before restore " + new Date().toISOString(),
        rows: (await currentRows(tx, op.deckId)).plan,
      }, select: { id: true },
    });
    savedVersionId = saved.id;
  }
  const deckId = summary.deckId ?? (await tx.deck.create({
    data: { name: summary.name, format: summary.format, visibility: "PRIVATE", ownerUserId: actorId },
    select: { id: true },
  })).id;
  if (op.type !== "save") {
    const { added, changed, removed, moved } = summary.diff;
    if (removed.length) await tx.deckCard.deleteMany({ where: { deckId, id: { in: removed.map(row => row.id) } } });
    for (const { after } of [...changed, ...moved])
      await tx.deckCard.update({ where: { id: after.id, deckId }, data: rowData(after) });
    if (added.length) await tx.deckCard.createMany({ data: added.map(row => ({ deckId, ...rowData(row) })) });
    if (summary.deckId) await tx.deck.update({ where: { id: deckId, ownerUserId: actorId }, data: { updatedAt: new Date() } });
  }
  return { deckId, operation: op.type, savedVersionId, totals: summary.diff.after };
}
