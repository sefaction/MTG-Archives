import Papa from "papaparse";

// Only the full Inventory export opts in to signed rules text and plain
// dash-prefixed notes. Preserve numbers, including negative quantities.
function literalCell(value: unknown, column?: string) {
  if (typeof value !== "string" || !/^(?:[\t\r\n]|\s*[=+@-])/.test(value)) return value;
  if (column === "Oracle Text" && /^[+-]/.test(value)) return value;
  if (column === "Notes" && /^- *\p{L}[\p{L}\p{M} .,'’]*$/u.test(value)) return value;
  return "'" + value;
}

export function encodeCsvRows(rows: unknown[][], inventoryColumns?: readonly string[]) {
  return Papa.unparse(rows.map(row => row.map((value, index) =>
    literalCell(value, inventoryColumns?.[index]))), { newline: "\n" }) + "\n";
}

export function buildCsv(headers: string[], rows: unknown[][]) {
  return encodeCsvRows([headers, ...rows]);
}

export function csvDownload(filename: string, csv: string) {
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

export function listExportHref(
  path: string,
  filters: Record<string, string | undefined>,
) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) query.set(key, value);
  }
  return query.size ? `${path}?${query}` : path;
}
