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

type Dispatch = (action: PlaytestHistoryAction) => void;
const button = cn(filterButtonClass, "min-h-9 px-2 py-1 text-xs");
const input = cn(filterInputClass, "w-full min-w-0 text-sm");
const labels: Record<PlaytestZone, string> = {
  library: "Library",
  hand: "Hand",
  battlefield: "Battlefield",
  graveyard: "Graveyard",
  exile: "Exile",
  commandZone: "Command zone",
  sideboard: "Sideboard",
};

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

export function PlaytestAdvancedControls({
  state,
  dispatch,
  selected,
  clearSelection,
  layout,
  setLayout,
  scale,
  setScale,
}: {
  state: PlaytestGameState;
  dispatch: Dispatch;
  selected: Set<string>;
  clearSelection: () => void;
  layout: string;
  setLayout: (value: string) => void;
  scale: number;
  setScale: (value: number) => void;
}) {
  const [token, setToken] = useState("");
  const [destination, setDestination] = useState<PlaytestZone>("battlefield");
  const [count, setCount] = useState(3);
  const [revealed, setRevealed] = useState<string[]>([]);
  const [mode, setMode] = useState("Reveal top");
  const [sides, setSides] = useState(6);
  const [player, setPlayer] = useState("");
  const validSelected = Object.values(state.zones)
    .flat()
    .filter((card) => selected.has(card.instanceId))
    .map((card) => card.instanceId);
  const lookedAt = state.zones.library.filter((card) =>
    revealed.includes(card.instanceId),
  );
  return (
    <section
      className="app-panel space-y-3 p-3"
      aria-label="Advanced playtest tools"
    >
      <div>
        <h2 className="text-sm font-semibold text-[var(--app-text)]">
          Battlefield workspace
        </h2>
        <div className="mt-2 flex flex-wrap items-end gap-3">
        <label className="text-xs">
          Battlefield layout
          <select
            value={layout}
            onChange={(event) => setLayout(event.target.value)}
            className={cn(filterSelectClass, "mt-1 block")}
          >
            <option value="grid">Grid</option>
            <option value="grouped">Group labels</option>
            <option value="free">Free positioning</option>
          </select>
        </label>
        <label className="text-xs">
          Card size
          <input
            aria-label="Card size"
            type="range"
            min={104}
            max={176}
            step={8}
            value={scale}
            onChange={(event) => setScale(Number(event.target.value))}
            className="mt-1 block"
          />
        </label>
        <p className="max-w-md text-xs text-[var(--app-muted)]">
          Select cards for bulk moves. Free layout: drag, use a focused
          card&apos;s arrow keys, or Counters and stats → position. The tabletop
          scrolls on small screens.
        </p>
        </div>
      </div>
      <div
        className="space-y-2 border-t border-[var(--app-border)] pt-3"
        aria-label="Selected card actions"
      >
        <h2 className="text-sm font-semibold text-[var(--app-text)]">
          Selected cards
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs">{validSelected.length} selected</span>
          <select
            aria-label="Move selected cards to"
            className={filterSelectClass}
            value={destination}
            onChange={(event) =>
              setDestination(event.target.value as PlaytestZone)
            }
          >
            {PLAYTEST_ZONES.map((zone) => (
              <option key={zone} value={zone}>
                {labels[zone]}
              </option>
            ))}
          </select>
          <button
          type="button"
          disabled={!validSelected.length}
          className={button}
          onClick={() => {
            dispatch({
              type: "MOVE_CARDS",
              cardIds: validSelected,
              to: destination,
            });
            clearSelection();
          }}
        >
          Move selected
          </button>
          <button
          type="button"
          disabled={!validSelected.length}
          className={button}
          onClick={() => {
            dispatch({ type: "SHUFFLE_SELECTED", cardIds: validSelected });
            clearSelection();
          }}
        >
          Shuffle selected into library
          </button>
          <button
          type="button"
          disabled={!validSelected.length}
          className={button}
          onClick={clearSelection}
        >
          Clear selection
          </button>
        </div>
      </div>
      <details>
        <summary className="cursor-pointer py-2 text-sm text-[var(--app-link)]">
          Tokens, library and random tools
        </summary>
        <div className="mt-2 grid min-w-0 gap-3 lg:grid-cols-2">
          <form
            className="space-y-2"
            onSubmit={(event) => {
              event.preventDefault();
              dispatch({ type: "CREATE_TOKEN", name: token });
              setToken("");
            }}
          >
            <label className="block text-xs">
              Token name
              <input
                value={token}
                maxLength={120}
                onChange={(event) => setToken(event.target.value)}
                className={input}
                placeholder="e.g. 1/1 Soldier"
              />
            </label>
            <button
              type="submit"
              disabled={
                !token.trim() ||
                Object.values(state.zones).flat().length >= 1000
              }
              className={button}
            >
              Create token
            </button>
            <p className="text-xs text-[var(--app-muted)]">
              Tokens and copies are temporary. Remove them from their card menu;
              no inventory is created. Maximum 1,000 runtime cards.
            </p>
            <div className="flex flex-wrap items-end gap-2">
              <button
                type="button"
                className={button}
                onClick={() => dispatch({ type: "RANDOM", sides: 2 })}
              >
                Flip coin
              </button>
              <label className="w-24 text-xs">
                Die sides
                <input
                  type="number"
                  min={3}
                  max={1000}
                  value={sides}
                  className={input}
                  onChange={(event) => setSides(Number(event.target.value))}
                />
              </label>
              <button
                type="button"
                className={button}
                disabled={!Number.isInteger(sides) || sides < 3 || sides > 1000}
                onClick={() => dispatch({ type: "RANDOM", sides })}
              >
                Roll die
              </button>
            </div>
            <p role="status" className="text-sm">
              {state.randomResult}
            </p>
          </form>
          <div className="space-y-2">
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
                  disabled={
                    !state.zones.library.length ||
                    !Number.isInteger(count) ||
                    count < 1 ||
                    count > 50
                  }
                  onClick={() => {
                    setMode(tool);
                    setRevealed(
                      state.zones.library
                        .slice(0, count)
                        .map((card) => card.instanceId),
                    );
                  }}
                >
                  {tool}
                </button>
              ))}
            </div>
            {!!revealed.length && (
              <div
                className="max-h-80 space-y-2 overflow-y-auto rounded border border-[var(--app-border)] p-2"
                aria-label="Revealed library cards"
              >
                <p className="text-xs">
                  {mode}: original looked-at cards still in the library, in
                  current order (top first). No new cards are revealed by moving
                  these.
                </p>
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
                <button
                  type="button"
                  className={button}
                  onClick={() => setRevealed([])}
                >
                  Done looking
                </button>
              </div>
            )}
          </div>
        </div>
      </details>
      <details>
        <summary className="cursor-pointer py-2 text-sm text-[var(--app-link)]">
          Players and commander damage ({state.opponents.length})
        </summary>
        <p className="my-2 text-xs text-[var(--app-muted)]">
          Manual opponent panels (up to 7). Add a Me panel if you want to track
          damage received. Damage does not automatically change life or declare
          a loss.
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
        <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {state.opponents.map((opponent) => (
            <PlayerPanel
              key={opponent.id}
              opponent={opponent}
              dispatch={dispatch}
            />
          ))}
        </div>
      </details>
    </section>
  );
}
