"use client";

import { useState } from "react";
import {
  PLAYTEST_ZONES,
  type PlaytestGameState,
  type PlaytestHistoryAction,
  type PlaytestOpponent,
  type PlaytestZone,
} from "@/lib/playtest";
import {
  cn,
  filterButtonClass,
  filterInputClass,
  filterSelectClass,
} from "./filterStyles";
import { zoneLabels } from "./playtestCard";

type Dispatch = (action: PlaytestHistoryAction) => void;
const button = cn(filterButtonClass, "min-h-9 px-2 py-1 text-xs");
const input = cn(filterInputClass, "w-full min-w-0 text-sm");

function PlayerPanel({
  opponent,
  dispatch,
}: {
  opponent: PlaytestOpponent;
  dispatch: Dispatch;
}) {
  const [source, setSource] = useState("");
  return (
    <div className="app-card min-w-0 space-y-2 p-3">
      <label className="block text-xs">
        Player name
        <input
          className={input}
          maxLength={60}
          value={opponent.name}
          onChange={(event) =>
            dispatch({
              type: "UPDATE_OPPONENT",
              id: opponent.id,
              name: event.target.value,
            })
          }
        />
      </label>
      <div className="flex items-end gap-2">
        <label className="min-w-0 flex-1 text-xs">
          Player life
          <input
            className={input}
            type="number"
            min={-99999}
            max={99999}
            value={opponent.life}
            onChange={(event) =>
              dispatch({
                type: "UPDATE_OPPONENT",
                id: opponent.id,
                life: Number(event.target.value),
              })
            }
          />
        </label>
        {[-1, 1].map((delta) => (
          <button
            key={delta}
            type="button"
            className={button}
            aria-label={`${delta < 0 ? "Lose" : "Gain"} life for ${opponent.name}`}
            onClick={() =>
              dispatch({
                type: "UPDATE_OPPONENT",
                id: opponent.id,
                life: opponent.life + delta,
              })
            }
          >
            {delta > 0 ? "+1" : "−1"}
          </button>
        ))}
      </div>
      <form
        className="space-y-1"
        onSubmit={(event) => {
          event.preventDefault();
          dispatch({
            type: "COMMANDER_DAMAGE",
            id: opponent.id,
            source,
            delta: 1,
          });
        }}
      >
        <label className="block text-xs">
          Commander damage source
          <input
            className={input}
            maxLength={60}
            value={source}
            onChange={(event) => setSource(event.target.value)}
            placeholder="Commander name"
          />
        </label>
        <button type="submit" className={button} disabled={!source.trim()}>
          Add damage
        </button>
      </form>
      {Object.entries(opponent.damage).map(([name, value]) => (
        <div key={name} className="flex flex-wrap items-center gap-2 text-xs">
          <span className={value >= 21 ? "text-amber-200" : ""}>
            {name}: {value}
          </span>
          <button
            type="button"
            className={button}
            aria-label={`Remove damage from ${name}`}
            onClick={() =>
              dispatch({
                type: "COMMANDER_DAMAGE",
                id: opponent.id,
                source: name,
                delta: -1,
              })
            }
          >
            −1
          </button>
          <button
            type="button"
            className={button}
            aria-label={`Add damage from ${name}`}
            onClick={() =>
              dispatch({
                type: "COMMANDER_DAMAGE",
                id: opponent.id,
                source: name,
                delta: 1,
              })
            }
          >
            +1
          </button>
        </div>
      ))}
      <button
        type="button"
        className={button}
        onClick={() => dispatch({ type: "REMOVE_OPPONENT", id: opponent.id })}
      >
        Remove player panel
      </button>
    </div>
  );
}

/** What to do with the selected cards. Takes the place of the message line, so the table does not move. */
export function PlaytestSelection({ cardIds, dispatch, clear }: { cardIds: string[]; dispatch: Dispatch; clear: () => void }) {
  const [destination, setDestination] = useState<PlaytestZone>("graveyard");
  const act = (action: PlaytestHistoryAction) => () => { dispatch(action); clear(); };
  return (
    <div role="group" aria-label="Selected card actions" className="flex flex-wrap items-center gap-2 text-xs">
      <strong>{cardIds.length} selected</strong>
      <select aria-label="Move selected cards to" className={cn(filterSelectClass, "min-h-8 py-0.5 text-xs")} value={destination}
        onChange={(event) => setDestination(event.target.value as PlaytestZone)}>
        {PLAYTEST_ZONES.map((zone) => <option key={zone} value={zone}>{zoneLabels[zone]}</option>)}
      </select>
      <button type="button" className={cn(button, "min-h-8")} onClick={act({ type: "MOVE_CARDS", cardIds, to: destination })}>Move selected</button>
      <button type="button" className={cn(button, "min-h-8")} onClick={act({ type: "SHUFFLE_SELECTED", cardIds })}>Shuffle into library</button>
      <button type="button" className={cn(button, "min-h-8")} onClick={clear}>Clear selection</button>
    </div>
  );
}

export function PlaytestLayout({ layout, setLayout, scale, setScale }: {
  layout: string; setLayout: (value: string) => void; scale: number; setScale: (value: number) => void;
}) {
  return (
    <div className="space-y-3">
      <label className="block text-sm">
        Battlefield layout
        <select value={layout} onChange={(event) => setLayout(event.target.value)} className={cn(filterSelectClass, "mt-1 block w-full")}>
          <option value="grid">Grid</option>
          <option value="grouped">Group labels</option>
          <option value="free">Free positioning</option>
        </select>
      </label>
      <label className="block text-sm">
        Card size
        <input aria-label="Card size" type="range" min={104} max={176} step={8} value={scale}
          onChange={(event) => setScale(Number(event.target.value))} className="mt-1 block w-full" />
      </label>
      <p className="text-xs text-[var(--app-muted)]">With free positioning, drag a card or use the arrow keys on it. The full table always uses it.</p>
    </div>
  );
}

export function PlaytestDice({ result, dispatch }: { result: string; dispatch: Dispatch }) {
  const [sides, setSides] = useState(6);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <button type="button" className={button} onClick={() => dispatch({ type: "RANDOM", sides: 2 })}>Flip coin</button>
        <label className="w-24 text-xs">
          Die sides
          <input type="number" min={3} max={1000} value={sides} className={input} onChange={(event) => setSides(Number(event.target.value))} />
        </label>
        <button type="button" className={button} disabled={!Number.isInteger(sides) || sides < 3 || sides > 1000}
          onClick={() => dispatch({ type: "RANDOM", sides })}>Roll die</button>
      </div>
      <p role="status" className="min-h-8 text-xl font-semibold">{result}</p>
    </div>
  );
}

/** Scry, surveil or reveal: the same cards stay listed while they are moved. */
export function PlaytestTopCards({ state, dispatch, done }: { state: PlaytestGameState; dispatch: Dispatch; done: () => void }) {
  const [count, setCount] = useState(1);
  const [revealed, setRevealed] = useState<string[]>([]);
  const [mode, setMode] = useState("Reveal top");
  const lookedAt = state.zones.library.filter((card) => revealed.includes(card.instanceId));
  return (
    <div className="space-y-3">
            <div className="flex flex-wrap items-end gap-2">
              <label className="w-24 text-xs">
                Top cards
                <input
                  className={input}
                  type="number"
                  min={1}
                  max={50}
                  value={count}
                  onChange={(event) => setCount(Number(event.target.value))}
                />
              </label>
              {["Scry", "Surveil", "Reveal top"].map((tool) => (
                <button
                  key={tool}
                  type="button"
                  className={button}
                  aria-pressed={Boolean(revealed.length) && mode === tool}
                  disabled={!state.zones.library.length || !Number.isInteger(count) || count < 1 || count > 50}
                  onClick={() => {
                    setMode(tool);
                    setRevealed(state.zones.library.slice(0, count).map((card) => card.instanceId));
                  }}
                >
                  {tool}
                </button>
              ))}
            </div>
            {!!revealed.length && (
              <div className="space-y-2 rounded border border-[var(--app-border)] p-2" aria-label="Revealed library cards">
                <p className="text-xs text-[var(--app-muted)]">{mode}: top card first. Moving these does not reveal more.</p>
                {lookedAt.map((card) => (
                  <div key={card.instanceId} className="space-y-1 text-xs">
                    <p>{card.entry.cardName}</p>
                    <div className="flex flex-wrap gap-1">
                      {(["top", "bottom"] as const).map((position) => (
                        <button
                          type="button"
                          key={position}
                          className={button}
                          onClick={() =>
                            dispatch({
                              type: "MOVE_CARD",
                              cardId: card.instanceId,
                              from: "library",
                              to: "library",
                              position,
                            })
                          }
                        >
                          Put {position}
                        </button>
                      ))}
                      {mode === "Surveil" && (
                        <button
                          type="button"
                          className={button}
                          onClick={() =>
                            dispatch({
                              type: "MOVE_CARD",
                              cardId: card.instanceId,
                              from: "library",
                              to: "graveyard",
                            })
                          }
                        >
                          Put in graveyard
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
      <button type="button" className={button} onClick={done}>Done looking</button>
    </div>
  );
}

export function PlaytestPlayers({ state, dispatch }: { state: PlaytestGameState; dispatch: Dispatch }) {
  const [player, setPlayer] = useState("");
  return (
    <div>
        <p className="my-2 text-xs text-[var(--app-muted)]">
          Track up to 7 players. Add yourself to track damage you take. Damage
          does not change life or end the game.
        </p>
        <form
          className="mb-3 flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            dispatch({ type: "ADD_OPPONENT", name: player });
            setPlayer("");
          }}
        >
          <label className="text-xs">
            New player name
            <input
              value={player}
              maxLength={60}
              onChange={(event) => setPlayer(event.target.value)}
              className={input}
            />
          </label>
          <button
            type="submit"
            className={button}
            disabled={!player.trim() || state.opponents.length >= 7}
          >
            Add player panel
          </button>
        </form>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          {state.opponents.map((opponent) => (
            <PlayerPanel
              key={opponent.id}
              opponent={opponent}
              dispatch={dispatch}
            />
          ))}
        </div>
    </div>
  );
}
