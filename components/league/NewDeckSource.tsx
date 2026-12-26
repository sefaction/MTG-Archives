"use client";
import { useState } from "react";
import { cn, filterInputClass } from "../filterStyles";

type Player = { id: string; name: string; decks: { id: string; name: string }[] };

/** Whose deck this is, and an earlier deck of theirs to start from (newest first). */
export function NewDeckSource({ players, initialPlayer, canCopy }: { players: Player[]; initialPlayer: string; canCopy: boolean }) {
  const [playerId, setPlayerId] = useState(initialPlayer);
  const decks = players.find((player) => player.id === playerId)?.decks ?? [];
  return (
    <>
      {players.length > 1 ? (
        <label className="block text-sm">
          <span className="app-muted mb-1 block">Player</span>
          <select name="memberId" value={playerId} onChange={(event) => setPlayerId(event.target.value)} className={cn(filterInputClass, "w-full")}>
            {players.map((player) => <option key={player.id} value={player.id}>{player.name}</option>)}
          </select>
        </label>
      ) : <input type="hidden" name="memberId" value={playerId} />}
      {canCopy && decks.length > 0 && (
        <label className="block text-sm">
          <span className="app-muted mb-1 block">Start from</span>
          <select key={playerId} name="copyDeckId" defaultValue={decks[0].id} className={cn(filterInputClass, "w-full")}>
            {decks.map((deck) => <option key={deck.id} value={deck.id}>A copy of {deck.name}</option>)}
            <option value="">An empty deck</option>
          </select>
        </label>
      )}
    </>
  );
}
