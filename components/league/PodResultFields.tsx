"use client";
import { useState } from "react";
import { cn, filterSelectClass } from "../filterStyles";

type Player = { id: string; memberId: string; name: string; place: number | null };
const labels = ["1st", "2nd", "3rd", "4th"];

/** Who was absent and where everyone else finished. An absent player always takes 4th. */
export function PodResultFields({ players, absentId }: { players: Player[]; absentId: string }) {
  const [absent, setAbsent] = useState(absentId);
  const places = absent ? labels.slice(0, 3) : labels;
  return (
    <>
      <label className="block">
        Someone was absent?{" "}
        <select name="absentId" className={filterSelectClass} value={absent} onChange={(event) => setAbsent(event.target.value)}>
          <option value="">Everyone played</option>
          {players.map((p) => <option key={p.id} value={p.memberId}>{p.name}</option>)}
        </select>
      </label>
      <p>
        1st is the winner and {places.at(-1)} was knocked out first. Players knocked out together share the
        better place. If the game was a draw, give everyone still in it 1st.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {players.map((p) => p.memberId === absent ? (
          <p key={p.id}>{p.name}<span className="block text-sm text-[var(--app-muted)]">Absent, counted as a loss</span></p>
        ) : (
          // Changing who was absent changes the places on offer, so start those choices again.
          <label key={`${p.id}-${places.length}`} className="block">
            {p.name}
            <select required aria-label={`${p.name}’s place`} name={`place_${p.id}`} className={cn(filterSelectClass, "block w-full")}
              defaultValue={p.place && p.place <= places.length ? p.place : ""}>
              <option value="" disabled>Choose a place</option>
              {places.map((label, i) => <option key={label} value={i + 1}>{label}</option>)}
            </select>
          </label>
        ))}
      </div>
    </>
  );
}
