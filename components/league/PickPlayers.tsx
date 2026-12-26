"use client";
import { useState } from "react";

/** Checkboxes with a running count; the last allowed pick closes the rest. */
export function PickPlayers({ legend, seats, players }: { legend: string; seats: number; players: { id: string; name: string }[] }) {
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <fieldset className="space-y-2">
      <legend>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {players.map(({ id, name }) => (
          <label key={id} className="flex min-h-9 items-center gap-2 rounded border border-[var(--app-border)] px-3">
            <input type="checkbox" name="rollWinner" value={id} checked={picked.includes(id)}
              disabled={!picked.includes(id) && picked.length >= seats}
              onChange={(event) => setPicked(event.target.checked ? [...picked, id] : picked.filter((value) => value !== id))} />
            {name}
          </label>
        ))}
      </div>
      <p role="status" className="text-sm text-[var(--app-muted)]">{picked.length} of {seats} chosen</p>
    </fieldset>
  );
}
