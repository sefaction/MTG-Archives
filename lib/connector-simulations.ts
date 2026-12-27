import { createHash, randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { editPlanRows, planEdit, planId, planRow, printingSelect, type PlanRow } from "./connector-deck-plan-rows";
import { MemberInputError } from "./connector-input-error";
import { simulationScenario, validateList, type Printing, type Scenario } from "./connector-simulation-cards";
import { assumptions, interval, prepareSimulation, runTrials, simulationModel, type Metric, type TrialReport } from "./connector-simulation-engine";

type Tx = Prisma.TransactionClient;
const reference = z.object({
  deckId: planId, versionId: planId.optional(),
  revision: z.string().regex(/^[a-f0-9]{64}$/).optional().describe("Simulation revision from a previous run."),
}).strict();
const variant = z.union([reference, z.object({ edits: z.array(planEdit).min(1).max(50) }).strict()]);
export const simulateDeckInput = z.object({ baseline: reference, scenario: simulationScenario }).strict();
export const compareSimulationsInput = simulateDeckInput.extend({ variant });
export const saveSimulationChange = simulateDeckInput.extend({
  kind: z.literal("save_simulation"), variant: variant.optional(),
});
export const playtestHistoryInput = z.object({
  runId: planId.optional(), compareToRunId: planId.optional().describe("Compare the two stored baselines."),
  deckId: planId.optional(), before: z.object({ createdAt: z.string().datetime(), id: planId }).strict().optional(),
  limit: z.number().int().min(1).max(30).default(10),
}).strict();

type Reference = z.infer<typeof reference>;
type Source = { deckId: string; name: string; versionId: string | null; proposal: boolean; rows: PlanRow[] };
const unavailable = () => new MemberInputError("Choose one of your ordinary decks or private versions.");

async function readSource(tx: Tx, ownerUserId: string, ref: Reference): Promise<Source> {
  const { deckId, versionId } = ref;
  if (versionId) {
    const version = await tx.deckPlanVersion.findFirst({
      where: { id: versionId, ownerUserId, sourceDeckId: deckId }, select: { name: true, rows: true },
    });
    if (!version) throw unavailable();
    return { deckId, name: version.name, versionId, proposal: false, rows: planRow.array().parse(version.rows) };
  }
  const deck = await tx.deck.findFirst({
    where: { id: deckId, ownerUserId, commanderLeagueDeck: null, mainDeckId: null },
    select: { name: true, cards: { orderBy: { id: "asc" }, take: 251, select: {
      id: true, cardName: true, cardId: true, oracleId: true, scryfallId: true,
      isCommander: true, requestedFinish: true, section: true, quantity: true,
      card: { select: { setCode: true, collectorNumber: true } },
    } } },
  });
  if (!deck) throw unavailable();
  return { deckId, name: deck.name, versionId: null, proposal: false, rows: deck.cards.map(({ card, ...row }) =>
    ({ ...row, setCode: card?.setCode ?? null, collectorNumber: card?.collectorNumber ?? null, notes: null })) };
}

function describeList(source: Source, catalog: Printing[], expected?: string) {
  const { rows, ...identity } = source;
  const list = rows.map(({ id, cardId, cardName, section, isCommander, quantity, requestedFinish }) =>
    ({ id, cardId, cardName, section, isCommander, quantity, requestedFinish }));
  const ids = new Set(rows.map(row => row.cardId));
  const revision = createHash("sha256").update(JSON.stringify([list, catalog.filter(c => ids.has(c.id))])).digest("hex");
  if (expected && revision !== expected) throw new MemberInputError("The simulated list or catalog changed. Run it again.");
  return { ...identity, revision, list };
}
type Summary = ReturnType<typeof describeList> & TrialReport;

function listChanges(before: Summary, after: Summary) {
  const changes = new Map<string, Omit<Summary["list"][number], "id" | "quantity"> & { before: number; after: number }>();
  for (const side of ["before", "after"] as const) {
    for (const { id: _id, quantity, ...row } of (side === "before" ? before : after).list) {
      const key = JSON.stringify([row.cardId, row.cardName, row.section, row.isCommander, row.requestedFinish]);
      const line = changes.get(key) ?? { ...row, before: 0, after: 0 };
      line[side] += quantity;
      changes.set(key, line);
    }
  }
  return [...changes.values()].filter(change => change.before !== change.after);
}

function delta(before: Metric | null, after: Metric | null, n: number) {
  if (!before || !after || !n) return null;
  // Two 97.5% Wilson intervals give a conservative joint range without
  // assuming the paired trials are independent of each other.
  const low = (m: Metric) => interval(m.successes, n, 2.242)[0];
  const high = (m: Metric) => interval(m.successes + m.unknown, n, 2.242)[1];
  return {
    minimum: (after.successes - before.successes - before.unknown) / n,
    maximum: (after.successes + after.unknown - before.successes) / n,
    confidence95: [low(after) - high(before), high(after) - low(before)],
  };
}

function compare(before: Summary, after: Summary, flags: string[] = []) {
  if (before.incomplete || after.incomplete || before.completed !== after.completed) flags.push("incomplete_trials");
  const n = before.completed;
  return {
    flags, listChanges: listChanges(before, after), landDelta: after.landCopies - before.landCopies,
    deltas: flags.length ? null : {
      trialsPerList: n, opening: delta(before.opening.beforeMulligans, after.opening.beforeMulligans, n),
      kept: delta(before.opening.afterBottoming, after.opening.afterBottoming, n),
      byTurn: before.byTurn.map((turn, i) => {
        const next = after.byTurn[i];
        return { turn: turn.turn, piecesAvailable: delta(turn.piecesAvailable, next.piecesAvailable, n),
          canPay: delta(turn.canPay, next.canPay, n), modeledLethal: delta(turn.modeledLethal, next.modeledLethal, n) };
      }),
    },
  };
}

async function simulate(
  tx: Tx, actorId: string, input: { baseline: Reference; scenario: Scenario; variant?: z.infer<typeof variant> },
  signal?: AbortSignal,
) {
  const { variant, scenario } = input;
  const baseline = await readSource(tx, actorId, input.baseline);
  validateList(baseline.rows);
  const sources = [baseline];
  if (variant && "edits" in variant) {
    const ids = variant.edits.flatMap(edit => edit.type !== "remove" && edit.cardId ? [edit.cardId] : []);
    const cards = await tx.card.findMany({ where: { id: { in: ids } }, select: printingSelect });
    sources.push({ ...baseline, proposal: true, rows: editPlanRows(baseline.rows, variant.edits, cards) });
  } else if (variant) sources.push(await readSource(tx, actorId, variant));
  if (sources[1]) validateList(sources[1].rows);
  const ids = new Set(sources.flatMap(s => s.rows.flatMap(row => row.cardId ? [row.cardId] : [])));
  const catalog = await tx.card.findMany({
    where: { id: { in: [...ids] } }, orderBy: { id: "asc" },
    select: { id: true, name: true, typeLine: true, manaCost: true, layout: true, oracleText: true, cardFaces: true },
  });
  const lists = sources.map((source, i) => describeList(source, catalog,
    i === 0 ? input.baseline.revision : variant && "revision" in variant ? variant.revision : undefined));
  const reports = await runTrials(scenario, sources.map(s => prepareSimulation(s.rows, catalog, scenario)), signal);
  const [before, after] = reports.map((report, i) => ({ ...lists[i], ...report }));
  return { modelVersion: simulationModel, assumptions, scenario, baseline: before, variant: after ?? null,
    comparison: after ? compare(before, after) : null };
}

export function simulateDeck(tx: Tx, actorId: string, input: z.infer<typeof simulateDeckInput>, signal?: AbortSignal) {
  return simulate(tx, actorId, input, signal);
}
export function compareSimulations(tx: Tx, actorId: string, input: z.infer<typeof compareSimulationsInput>, signal?: AbortSignal) {
  return simulate(tx, actorId, input, signal);
}

export async function describeSimulation(tx: Tx, actorId: string, change: z.infer<typeof saveSimulationChange>) {
  const run = await simulate(tx, actorId, change);
  if (run.baseline.incomplete) throw new MemberInputError("Only complete runs can be saved. Reduce the number of trials.");
  return { action: change.kind, visibility: "PRIVATE" as const, run };
}

// The signed preview is re-evaluated inside the serializable confirmation.
// Only the opaque receipt enters the general connector audit log.
export async function applySimulation(tx: Tx, actorId: string, summary: Awaited<ReturnType<typeof describeSimulation>>) {
  const runId = randomUUID();
  await tx.$executeRaw`INSERT INTO "ConnectorSimulation" ("id", "ownerUserId", "sourceDeckId", "summary")
    VALUES (${runId}, ${actorId}, ${summary.run.baseline.deckId}, ${JSON.stringify(summary.run)}::jsonb)`;
  return { runId };
}

type Stored = { id: string; createdAt: Date; summary: Awaited<ReturnType<typeof simulate>> };
async function readRun(tx: Tx, actorId: string, runId: string) {
  const [run] = await tx.$queryRaw<Stored[]>`SELECT "id", "createdAt", "summary" FROM "ConnectorSimulation"
    WHERE "ownerUserId" = ${actorId} AND "id" = ${runId}`;
  if (!run) throw new MemberInputError("Choose a run from your own playtest history.");
  return { ...run, currentModel: run.summary.modelVersion === simulationModel };
}

export async function getPlaytestHistory(tx: Tx, actorId: string, input: z.infer<typeof playtestHistoryInput>) {
  const { runId, compareToRunId, deckId, before, limit } = input;
  if (runId) {
    if (deckId || before) throw new MemberInputError("Use deck and page filters only when listing history.");
    const run = await readRun(tx, actorId, runId);
    if (!compareToRunId) return run;
    const other = await readRun(tx, actorId, compareToRunId);
    if (!run.currentModel || !other.currentModel)
      return { run, other, comparison: { flags: ["model_revision"], deltas: null } };
    const a = run.summary, b = other.summary;
    const flags = isDeepStrictEqual(a.scenario, b.scenario) && isDeepStrictEqual(a.assumptions, b.assumptions)
      ? [] : ["different_assumptions"];
    return { run, other, comparison: compare(a.baseline, b.baseline, flags) };
  }
  if (compareToRunId) throw new MemberInputError("Choose both runs to compare.");
  type Entry = { id: string; createdAt: Date; deckId: string; name: string; modelVersion: string; revision: string };
  const page = await tx.$queryRaw<Entry[]>`SELECT "id", "createdAt", "sourceDeckId" AS "deckId",
      "summary" #>> '{baseline,name}' AS name, "summary" ->> 'modelVersion' AS "modelVersion",
      "summary" #>> '{baseline,revision}' AS revision
    FROM "ConnectorSimulation" WHERE "ownerUserId" = ${actorId}
      ${deckId ? Prisma.sql`AND "sourceDeckId" = ${deckId}` : Prisma.empty}
      ${before ? Prisma.sql`AND ("createdAt", "id") < (${new Date(before.createdAt)}, ${before.id})` : Prisma.empty}
    ORDER BY "createdAt" DESC, "id" DESC LIMIT ${limit + 1}`;
  const last = page[limit - 1];
  return { rows: page.slice(0, limit).map(row => ({ ...row, currentModel: row.modelVersion === simulationModel })),
    nextBefore: page.length > limit ? { createdAt: last.createdAt.toISOString(), id: last.id } : null };
}
