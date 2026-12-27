"use client";

import { useState } from "react";
import { boxPacks, boxShortage, findSet, matchSets, maxProducts, monthTotals, productLabel, type MonthBox, type SetChoice } from "@/lib/league-boxes";
import { CardNameSearch } from "../CardNameSearch";
import { cn, filterButtonClass, filterInputClass } from "../filterStyles";

type Row = { key: number; product: string; boxes: string; packsPerBox: string; packsPerPlayer: string; leftoverToPrizes: boolean };
const numbers = [["boxes", "Boxes bought", 1], ["packsPerBox", "Packs per box", 1], ["packsPerPlayer", "Packs per player", 0]] as const;
const filled = (row: Row) => numbers.every(([name, , min]) => row[name] !== "" && Number.isInteger(Number(row[name])) && Number(row[name]) >= min);
const toBox = (row: Row): MonthBox => ({ product: row.product.trim() || null, boxes: Number(row.boxes), packsPerBox: Number(row.packsPerBox),
  packsPerPlayer: Number(row.packsPerPlayer), leftoverToPrizes: row.leftoverToPrizes });

/** The products opened in one month, with prize packs worked out as you type. */
export function MonthBoxFields({ boxes, players, before, sets }: {
  boxes: MonthBox[]; players: number;
  /** Newest first. Empty when the set list is unavailable; a code can still be typed. */
  sets: SetChoice[];
  /** A month saved before products had box sizes. */
  before: { setCode: string | null; packsPerPlayer: number | null; prizePacks: number };
}) {
  // One box per pod of four is the usual order.
  const usualBoxes = String(Math.max(1, Math.ceil(players / 4)));
  const [rows, setRows] = useState<Row[]>(() => boxes.length
    ? boxes.map((box, key) => ({ key, product: box.product ? productLabel(box.product) : "", boxes: String(box.boxes), packsPerBox: String(box.packsPerBox), packsPerPlayer: String(box.packsPerPlayer), leftoverToPrizes: box.leftoverToPrizes }))
    : [{ key: 0, product: before.setCode ? productLabel(before.setCode) : "", boxes: usualBoxes, packsPerBox: "", packsPerPlayer: before.packsPerPlayer === null ? "" : String(before.packsPerPlayer), leftoverToPrizes: true }]);
  const change = (key: number, next: Partial<Row>) => setRows((list) => list.map((row) => row.key === key ? { ...row, ...next } : row));
  // A set typed by its full name is saved as its code.
  const codeOf = (product: string) => findSet(sets, product)?.code ?? product.trim();
  const ready = rows.every(filled);
  const total = monthTotals(rows.filter(filled).map(toBox), players);
  return (
    <div className="space-y-3">
      <input type="hidden" name="boxes" value={JSON.stringify(rows.map(({ key: _key, ...row }) => ({ ...row, product: codeOf(row.product) })))} />
      <p className="text-sm text-[var(--app-muted)]">{players} players. One box for each pod of four is filled in to start.</p>
      {rows.map((row, index) => {
        const set = findSet(sets, row.product);
        const done = filled(row), counts = done ? boxPacks(toBox(row), players) : null;
        const short = done ? boxShortage({ ...toBox(row), product: codeOf(row.product) || null }, players) : "";
        return (
          <fieldset key={row.key} className="space-y-2 rounded border border-[var(--app-border)] p-3">
            <legend className="px-1 font-semibold">Product {index + 1}{set && `: ${set.name}`}</legend>
            <div className="grid items-end gap-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]">
              <label>
                Set
                <CardNameSearch className={cn(filterInputClass, "block w-full")} maxLength={80} required value={row.product} placeholder="Code or name, such as FRA"
                  onValue={(product) => change(row.key, { product })} onPick={(choice: SetChoice) => change(row.key, { product: productLabel(choice.code) })}
                  options={matchSets(sets, row.product).map((choice) => ({ key: choice.code, label: `${choice.code.toUpperCase()} · ${choice.name}`, item: choice }))} />
              </label>
              {numbers.map(([name, label, min]) => (
                <label key={name}>
                  {label}
                  <input type="number" min={min} max={1000} required className={cn(filterInputClass, "block w-full")} value={row[name]}
                    onChange={(event) => change(row.key, { [name]: event.target.value })} />
                </label>
              ))}
              {rows.length > 1 && (
                <button type="button" className={filterButtonClass} aria-label={`Remove product ${index + 1}`}
                  onClick={() => setRows((list) => list.filter((item) => item.key !== row.key))}>Remove</button>
              )}
            </div>
            {sets.length > 0 && row.product.trim() && !set && (
              <p className="text-sm text-amber-200">“{row.product.trim()}” is not a set code. Choose the set from the list so its code is saved.</p>
            )}
            {counts && (short
              ? <p role="alert" className="text-sm text-amber-200">{short}</p>
              : <p className="text-sm">{counts.bought} packs bought − {counts.opened} opened = <strong>{counts.left} left over</strong></p>)}
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={row.leftoverToPrizes} onChange={(event) => change(row.key, { leftoverToPrizes: event.target.checked })} />
              Set leftover packs aside as prizes
            </label>
          </fieldset>
        );
      })}
      {rows.length < maxProducts && (
        <button type="button" className={filterButtonClass}
          onClick={() => setRows((list) => [...list, { key: Math.max(...list.map((row) => row.key)) + 1, product: "", boxes: usualBoxes, packsPerBox: "", packsPerPlayer: "", leftoverToPrizes: true }])}>
          Add another product
        </button>
      )}
      <p role="status" className="font-semibold">
        {ready ? `Each player opens ${total.packsPerPlayer} packs. ${total.prizePacks} set aside as prizes.` : "Fill in every product to see the prize packs."}
      </p>
      {!boxes.length && before.prizePacks > 0 && (
        <p className="text-sm text-[var(--app-muted)]">This month has {before.prizePacks} prize packs entered by hand. Saving replaces that number.</p>
      )}
    </div>
  );
}
