import { isValidImportQuantity } from "./import-review";
import Papa from "papaparse";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { FoilStatus } from "@prisma/client";
import { prisma } from "./prisma";
import { normalizeCollectorNumber, normalizeSetCode } from "./card-import";
import { normalizeInventoryCondition } from "./inventory-condition";
import { readImportReviewStats } from "./import-review-page";
import { createOrReuseImportResolutionJob, processImportResolutionJob } from "./import-resolution-job";

const aliases: Record<string, string[]> = {
  quantity: ["quantity", "total quantity", "count", "qty", "copies"],
  name: ["name", "card name", "product name"],
  setCode: ["set code", "set_code", "setcode", "edition code", "set", "edition", "set name"],
  collectorNumber: ["collector number", "collector #", "card number", "number", "cn"],
  foil: ["foil", "foil status", "finish", "printing"],
  condition: ["condition"],
  language: ["language", "lang"],
  notes: ["notes", "comment", "tag", "tags"],
  location: ["location", "location name", "storage", "storage location"],
  section: ["section", "location section", "storage section", "position"],
  scryfallId: ["scryfall id", "scryfallid", "scryfall_id"],
};

function safeStoredFilename(prefix: string, originalName: string) {
  const base = path
    .basename(originalName || "inventory-import.csv").slice(0, 150)
    .replace(/[^a-zA-Z0-9._-]+/g, "-");
  return `${prefix}-${base || "inventory-import.csv"}`;
}

export type ParsedRow = {
  quantity: number;
  name: string;
  setCode?: string;
  collectorNumber?: string;
  foilRaw?: string;
  foilStatus: FoilStatus;
  condition: string;
  language: string;
  notes?: string;
  locationName?: string;
  locationSection?: string;
  scryfallId?: string;
  warning?: string;
  error?: string;
};

function norm(value: string) {
  return value.trim().toLowerCase();
}
function getCell(row: Record<string, string>, key: keyof typeof aliases) {
  for (const alias of aliases[key]) {
    const value = row[alias]?.trim();
    if (value) return value;
  }
  return "";
}
function parseFoil(value: string) {
  const v = norm(value);
  if (
    !v ||
    [
      "nonfoil",
      "non-foil",
      "non foil",
      "regular",
      "normal",
      "false",
      "no",
      "n",
      "0",
    ].includes(v)
  )
    return { status: FoilStatus.NONFOIL, warning: "" };
  if (["foil", "foiled", "true", "yes", "y", "1"].includes(v))
    return { status: FoilStatus.FOIL, warning: "" };
  if (["etched", "etched foil", "foil etched"].includes(v))
    return { status: FoilStatus.ETCHED, warning: "" };
  return {
    status: FoilStatus.NONFOIL,
    warning: `Invalid foil value "${value}"; defaulted to NONFOIL.`,
  };
}
export function parseCondition(value: string) {
  if (/^(mint|m)$/i.test(value.trim())) return "NM";
  return normalizeInventoryCondition(value);
}
export function parseLanguage(value: string) {
  const v = norm(value);
  if (!v) return "EN";
  const map: Record<string, string> = {
    en: "EN",
    english: "EN",
    ja: "JA",
    japanese: "JA",
    de: "DE",
    german: "DE",
    fr: "FR",
    french: "FR",
    es: "ES",
    spanish: "ES",
    it: "IT",
    italian: "IT",
    pt: "PT",
    portuguese: "PT",
    ru: "RU",
    russian: "RU",
    ko: "KO",
    korean: "KO",
    zhs: "ZHS",
    "simplified chinese": "ZHS",
    "chinese simplified": "ZHS",
    "chinese (simplified)": "ZHS",
    zht: "ZHT",
    "traditional chinese": "ZHT",
    "chinese traditional": "ZHT",
    "chinese (traditional)": "ZHT",
    latin: "LA",
    "ancient greek": "GRC",
    "phyrexian": "PH",
  };
  return Object.hasOwn(map, v) ? map[v] : value.trim().toUpperCase();
}
export function parseRow(raw: Record<string, string>, rowNumber: number, fieldError?: string): ParsedRow {
  const row = Object.fromEntries(Object.entries(raw).map(([key, value]) => [norm(key), value]));
  const quantityRaw = getCell(row, "quantity");
  const quantity = Number(quantityRaw || "0");
  const name = getCell(row, "name")
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  const foilRaw = getCell(row, "foil");
  const foil = parseFoil(foilRaw);
  const conditionRaw = getCell(row, "condition");
  const condition = parseCondition(conditionRaw);
  const language = parseLanguage(getCell(row, "language"));
  const warnings = [foil.warning];
  if (/^(mint|m)$/i.test(conditionRaw)) warnings.push("Mint was mapped to Near Mint (NM).");
  if (!["NM", "LP", "MP", "HP", "DMG"].includes(condition))
    warnings.push(`Unrecognized condition "${condition}". Check before committing.`);
  if (!["EN", "JA", "DE", "FR", "ES", "IT", "PT", "RU", "KO", "ZHS", "ZHT", "LA", "GRC", "PH", "SA", "QYA"].includes(language))
    warnings.push(`Unrecognized language "${language}". Check before committing.`);
  const errors = [];
  if (fieldError) errors.push(fieldError);
  if (!isValidImportQuantity(quantity))
    errors.push("Quantity must be a whole number between 1 and 2,147,483,647.");
  if (!name) errors.push("Name is required.");
  return {
    quantity,
    name,
    setCode: normalizeSetCode(getCell(row, "setCode")),
    collectorNumber: normalizeCollectorNumber(getCell(row, "collectorNumber")),
    foilRaw,
    foilStatus: foil.status,
    condition,
    language,
    notes: getCell(row, "notes") || undefined,
    locationName: getCell(row, "location") || undefined,
    locationSection: getCell(row, "section") || undefined,
    scryfallId: getCell(row, "scryfallId") || undefined,
    warning: warnings.filter(Boolean).join(" ") || undefined,
    error: errors.length ? `Row ${rowNumber}: ${errors.join(" ")}` : undefined,
  };
}
export function jsonSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}
export function buildResolverQuery(parsed: ParsedRow, override?: string) {
  const q = override?.trim();
  if (q) return q;
  if (parsed.setCode && parsed.collectorNumber)
    return `set:${parsed.setCode} cn:${parsed.collectorNumber}`;
  if (parsed.setCode && parsed.name)
    return `!"${parsed.name}" set:${parsed.setCode}`;
  return parsed.name || "";
}
export async function recalculateBatchCounts(batchId: string) {
  const {summary: counts} = await readImportReviewStats(prisma, batchId);
  await prisma.importBatch.update({
    where: { id: batchId },
    data: {
      matchedRows: counts.resolved + counts.committed,
      skippedRows: counts.skipped,
      warningRows: counts.warnings,
      errorRows: counts.failed + counts.needsReview + counts.unresolved,
    },
  });
}

export async function recordResolutionAttempt(
  item: {
    id: string;
    status: string;
    message: string | null;
    parsedRowJson: unknown;
  },
  mode: string,
  nextStatus: string,
  method: string,
  confidence: string,
  queryUsed: string | null,
  message: string,
  cardId?: string | null,
  scryfallId?: string | null,
  candidates?: unknown,
  error?: unknown,
) {
  await prisma.importResolutionAttempt.create({
    data: {
      importBatchItemId: item.id,
      mode,
      previousStatus: item.status,
      newStatus: nextStatus,
      resolutionMethod: method,
      confidence,
      queryUsed,
      message,
      matchedCardPrintingId: cardId ?? null,
      matchedScryfallId: scryfallId ?? null,
      candidatesJson: candidates ? jsonSafe(candidates) : undefined,
      errorJson: error ? jsonSafe(error) : undefined,
    },
  });
}
export class CsvPreviewError extends Error {
  constructor(message: string, readonly row: number) { super(message); }
}

export function parseCsvRows(text: string) {
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
    transform: (v) => String(v ?? "").trim(),
  });
  // Papa counts quotes from the header, field mismatches from the first data row.
  const quotes = parsed.errors.find(error => error.type === "Quotes");
  if (quotes) throw new CsvPreviewError(quotes.message, (quotes.row ?? 0) + 1);
  const fieldErrors = new Map<number, string>();
  for (const error of parsed.errors) {
    if (error.type === "FieldMismatch" && error.row != null) fieldErrors.set(error.row, error.message);
    else if (error.code !== "UndetectableDelimiter" || (parsed.meta.fields?.length ?? 0) < 2)
      throw new CsvPreviewError(error.message, 1);
  }
  if (!parsed.data.length) throw new CsvPreviewError("No data rows.", 1);
  return { rows: parsed.data, fieldErrors };
}

export async function createCsvPreview(
  file: File, selectedPlayerId: string, actingUserId: string, duplicateBehavior: string,
) {
  const text = await file.text();
  const { rows, fieldErrors } = parseCsvRows(text);
  const batchId = randomUUID();
  const filename = safeStoredFilename(batchId, file.name);
  const directories = new Set([process.env.UPLOADS_DATA_PATH, process.env.IMPORTS_DATA_PATH].filter(
    (directory): directory is string => Boolean(directory),
  ).map(directory => path.resolve(directory)));
  const saved: string[] = [];
  try {
    for (const directory of directories) {
      await mkdir(directory, { recursive: true });
      const target = path.join(directory, filename);
      await writeFile(target, text, { encoding: "utf8", flag: "wx" });
      saved.push(target);
    }
    await prisma.$transaction(async tx => {
      await tx.importBatch.create({
        data: {
          id: batchId,
          importType: `inventory_csv:${duplicateBehavior}`,
          filename: file.name || "inventory-import.csv",
          selectedPlayerId,
          selectedOriginalOpenerId: selectedPlayerId,
          selectedRoundId: null,
          status: "PREVIEW",
          totalRows: rows.length,
          createdByUserId: actingUserId,
        },
      });
      const itemsToCreate = [];
      for (const [index, row] of rows.entries()) {
        const rowNumber = index + 2;
        const parsedRow = parseRow(row, rowNumber, fieldErrors.get(index));
        let status = "unmatched";
        let message = parsedRow.error || "";
        if (parsedRow.error) {
          status = "error";
        } else {
          message = [
            "Queued for automatic resolution.",
            parsedRow.warning ? `Warning: ${parsedRow.warning}` : "",
          ]
            .filter(Boolean)
            .join(" ");
        }
        itemsToCreate.push({
          importBatchId: batchId,
          rowNumber,
          rawRowJson: jsonSafe(row),
          parsedRowJson: jsonSafe(parsedRow),
          status,
          message: message || null,
          parsedFoilStatus: parsedRow.foilStatus,
          parsedCondition: parsedRow.condition,
        });
        if (itemsToCreate.length === 500) {
          await tx.importBatchItem.createMany({ data: itemsToCreate });
          itemsToCreate.length = 0;
        }
      }
      if (itemsToCreate.length) {
        await tx.importBatchItem.createMany({
          data: itemsToCreate,
        });
      }
    }, { timeout: 120_000 });
  } catch (error) {
    for (const target of saved) await rm(target, { force: true });
    throw error;
  }
  const { job, created } = await createOrReuseImportResolutionJob({
    prisma,
    importBatchId: batchId,
    createdByUserId: actingUserId,
  });
  if (created || job.status === "QUEUED") {
    void processImportResolutionJob({
      prisma,
      jobId: job.id,
      recordAttempt: recordResolutionAttempt,
      buildQuery: (row) => buildResolverQuery(row as ParsedRow),
      recalculateBatchCounts,
    });
  }
  await recalculateBatchCounts(batchId);
  return batchId;
}
