import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { CsvPreviewError, parseCsvRows, parseRow } from "../lib/import-csv-preview";

test("edition codes win in either order, common marketplace values normalize and empty records disappear", () => {
  const { rows, fieldErrors } = parseCsvRows(
    "Product Name,Total Quantity,Set,Set Code,Printing,Condition,Language\r\n" +
    "Sol Ring,2,Commander Masters,CMM,Foil,Mint,Chinese Simplified\r\n, ,,,,,\r\n,,,,,,");
  assert.equal(rows.length, 1);
  assert.equal(fieldErrors.size, 0);
  const parsed = parseRow(rows[0], 2);
  assert.equal(parsed.name, "Sol Ring");
  assert.equal(parsed.quantity, 2);
  assert.equal(parsed.setCode, "cmm");
  assert.equal(parsed.foilStatus, "FOIL");
  assert.equal(parsed.condition, "NM");
  assert.match(parsed.warning!, /Mint/);
  assert.equal(parsed.language, "ZHS");
  assert.equal(parseRow({ "Edition Code": "ABC", Edition: "First" }, 2).setCode, "abc");
  const other = parseRow({ Condition: "Unclear", Language: "Unknown" }, 3);
  assert.match(other.warning!, /condition.*language/);
});

test("structural errors preserve the logical row and leave other records available", () => {
  const { rows, fieldErrors } = parseCsvRows("Name,Quantity\nSol Ring,2\nIsland,2,extra\nForest,1");
  assert.match(parseRow(rows[1], 3, fieldErrors.get(1)).error!, /Row 3/);
  assert.equal(parseRow(rows[2], 4, fieldErrors.get(2)).error, undefined);
  assert.throws(() => parseCsvRows('Name,Quantity\nForest,1\n"Swamp,1'),
    error => error instanceof CsvPreviewError && error.row === 3);
});

test("source text has no UTF-8 punctuation misread as Windows-1252", () => {
  for (const dir of ["app", "components", "lib", "scripts", "tests"]) {
    for (const file of readdirSync(dir, { recursive: true, encoding: "utf8" })) {
      if (/\.[cm]?[jt]sx?$/.test(file))
        assert.doesNotMatch(readFileSync(join(dir, file), "utf8"), /\u00e2\u20ac/, file);
    }
  }
});
