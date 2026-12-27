/** Safe in the browser and on the server. */
export type MonthBox = {
  /** Set code or product name. Null until chosen, for a month copied from an earlier one. */
  product: string | null;
  boxes: number; packsPerBox: number; packsPerPlayer: number; leftoverToPrizes: boolean;
};
export const maxProducts = 6;

/** A set code reads best in capitals; a product name stays as typed. */
export const productLabel = (product: string | null) =>
  !product ? "Set not chosen" : /^[a-z0-9]{2,5}$/i.test(product) ? product.toUpperCase() : product;

const packs = (count: number) => `${count} ${count === 1 ? "pack" : "packs"}`;

/** Packs bought, opened and left over for one product. */
export function boxPacks(box: Pick<MonthBox, "boxes" | "packsPerBox" | "packsPerPlayer">, players: number) {
  const bought = box.boxes * box.packsPerBox, opened = box.packsPerPlayer * players;
  return { bought, opened, left: bought - opened, boxesNeeded: box.packsPerBox > 0 ? Math.ceil(opened / box.packsPerBox) : 0 };
}

export function boxShortage(box: MonthBox, players: number) {
  const { bought, opened, left, boxesNeeded } = boxPacks(box, players);
  return left >= 0 ? "" : `${productLabel(box.product)}: ${players} players need ${packs(opened)}, but ${box.boxes} ${box.boxes === 1 ? "box has" : "boxes have"} ${bought}. You need ${boxesNeeded} boxes.`;
}

/** What the month's round keeps: the sets' names, packs each player opens and packs set aside as prizes. */
export function monthTotals(boxes: MonthBox[], players: number) {
  return {
    setCode: boxes.every((box) => box.product) ? boxes.map((box) => productLabel(box.product)).join(" + ") : null,
    packsPerPlayer: boxes.reduce((sum, box) => sum + box.packsPerPlayer, 0),
    prizePacks: boxes.reduce((sum, box) => sum + (box.leftoverToPrizes ? Math.max(0, boxPacks(box, players).left) : 0), 0),
  };
}

export function readMonthBoxes(text: string): MonthBox[] {
  let rows: unknown;
  try { rows = JSON.parse(text); } catch { rows = null; }
  if (!Array.isArray(rows) || !rows.length) throw new Error("Add at least one product for this month's packs.");
  if (rows.length > maxProducts) throw new Error(`A month can have at most ${maxProducts} products.`);
  const boxes = rows.map((row): MonthBox => {
    const product = String(row?.product ?? "").trim();
    if (!product || product.length > 80) throw new Error("Enter a set code or name for every product.");
    const count = (value: unknown, min: number, max: number, label: string) => {
      const number = value === "" || value === null || value === undefined ? NaN : Number(value);
      if (!Number.isInteger(number) || number < min || number > max)
        throw new Error(`${productLabel(product)}: enter ${label} as a whole number from ${min} to ${max}.`);
      return number;
    };
    return {
      product, boxes: count(row.boxes, 1, 1000, "the boxes bought"), packsPerBox: count(row.packsPerBox, 1, 1000, "the packs per box"),
      packsPerPlayer: count(row.packsPerPlayer, 0, 1000, "the packs per player"), leftoverToPrizes: row.leftoverToPrizes !== false,
    };
  });
  if (new Set(boxes.map((box) => box.product!.toLowerCase())).size !== boxes.length)
    throw new Error("Each product can be listed once. Change its number of boxes instead.");
  return boxes;
}
