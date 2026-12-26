/** Identifies one state of a deck list, the same in the browser and on the server. */
export function deckListRevision(rows: { id: string; quantity: number; section: string }[]) {
  return rows.map((row) => `${row.id}:${row.section}:${row.quantity}`).sort().join(",");
}
