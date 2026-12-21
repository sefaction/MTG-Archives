import type { InventoryRow } from "../components/InventoryBrowser";
import { buildCsv } from "./list-csv";

const finish = (row: InventoryRow) => row.foilStatus ? row.foilStatus.toLowerCase() : "";

/** CSV for the From members, Set Completion and Matches tabs, in the page's order and filters. */
export function wishCategoryCsv(category: "members" | "sets" | "matches", rows: InventoryRow[]) {
  const common = (row: InventoryRow) => [row.cardName, row.setCode, row.collectorNumber, finish(row)];
  if (category === "members") {
    return buildCsv(["Card Name", "Set", "Collector Number", "Finish", "Wanted", "Member", "Notes", "Price"],
      rows.map(row => { const wish = row.categoryWish!;
        return [...common(row), row.quantity, wish.kind === "members" ? wish.memberName : "",
          wish.kind === "members" ? wish.notes ?? "" : "", row.preferredPriceLabel ?? ""]; }));
  }
  if (category === "sets") {
    return buildCsv(["Card Name", "Set", "Collector Number", "Finish", "Printing", "Accepts", "Price"],
      rows.map(row => { const wish = row.categoryWish!;
        return [...common(row), wish.printingLabel, wish.kind === "sets" ? wish.preferenceLabel : "", row.preferredPriceLabel ?? ""]; }));
  }
  return buildCsv(["Card Name", "Set", "Collector Number", "Finish", "Member", "Available", "Wanted For", "Requested", "Price"],
    rows.map(row => { const wish = row.categoryWish!;
      return wish.kind === "matches" ? [...common(row), wish.member, wish.available,
        wish.reasons.map(reason => `${reason.label} x ${reason.quantity}`).join("; "), wish.requested ? "Yes" : "",
        row.preferredPriceLabel ?? ""] : common(row); }));
}
