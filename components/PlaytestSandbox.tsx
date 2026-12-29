"use client";

import { cardImageSrc } from "@/lib/card-image-url";
import { confirmAction } from "./feedback/confirmAction";
import {
  useRef,
  useReducer,
  useState,
  useEffect,
} from "react";
import type { DeckSnapshotEntry } from "@/lib/deck-snapshot";
import type { DeckToken } from "@/lib/deck-tokens";
import { spotAt } from "@/lib/playtest-layout";
import { mainCounter } from "@/lib/playtest-stats";
import {
  PLAYTEST_ZONES,
  cardsToBottom,
  createPlaytestHistory,
  playsToGraveyard,
  playtestHistoryReducer,
  type PlaytestHistoryAction,
  type PlaytestZone,
} from "@/lib/playtest";
import {
  PLAYTEST_FILE_LIMIT,
  restorePlaytest,
  serializePlaytest,
} from "@/lib/playtest-storage";
import { DeckWorkspaceDialog } from "./DeckWorkspaceDialog";
import { CARD_KEYS, PlaytestCardMenu, type PlaytestCardCommand } from "./PlaytestCardMenu";
import { PlaytestTokens } from "./PlaytestTokens";
import { CommanderTax, LibrarySearch, PlaytestCardPicture, TableContext, ZonePanel, ZonePile } from "./PlaytestZones";
import { usePlaytestGestures, type PlaytestDrop } from "./usePlaytestGestures";
import { PlaytestOpeningHand } from "./PlaytestOpeningHand";
import { cardImage, displayedName, imagePair, zoneLabels } from "./playtestCard";
import { CardActionItem } from "./CardActionMenu";
import { PlaytestDice, PlaytestLayout, PlaytestPlayers, PlaytestSelection, PlaytestTopCards } from "./PlaytestTools";
import { ToolbarMenu } from "./ToolbarMenu";
import { PlaytestStatsPanel, type StatsScope } from "./PlaytestStats";
import {
  cn,
  filterButtonClass,
  filterInputClass,
  filterPrimaryButtonClass,
} from "./filterStyles";

function randomSeed() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function dispatchMessage(action: PlaytestHistoryAction) {
  switch (action.type) {
    case "DRAW":
      return `Drew ${action.count ?? 1} card${(action.count ?? 1) === 1 ? "" : "s"}.`;
    case "MILL":
      return `Milled ${action.count ?? 1} card${(action.count ?? 1) === 1 ? "" : "s"}.`;
    case "SHUFFLE_LIBRARY":
      return "Shuffled the library.";
    case "UNTAP_ALL_AND_ADVANCE":
      return `Next turn: untapped${action.draw ? " and drew a card" : ""}.`;
    case "UNTAP_ALL":
      return "Untapped everything.";
    case "NEW_GAME":
      return "Started a new game.";
    case "MULLIGAN":
      return "Shuffled and drew a new hand.";
    case "KEEP_HAND":
      return "Kept your hand. Press D to draw, N for the next turn.";
    case "UNDO":
      return "Undid the previous action.";
    case "REDO":
      return "Redid the next action.";
    default:
      return "";
  }
}

/** Each tool that opens in its own window, and its title. */
const TOOLS = {
  search: "Search library",
  top: "Scry, surveil or reveal",
  layout: "Layout and card size",
  players: "Players and commander damage",
  dice: "Coin and dice",
  shuffle: "Repeat a shuffle",
  save: "Save or load",
  shortcuts: "Shortcuts",
};

/** Life, with − and +, or type a new total. */
function LifeTotal({ life, onChange }: { life: number; onChange: (delta: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const finish = () => {
    const next = Math.round(Number(typed));
    if (typed?.trim() && Number.isFinite(next) && Math.abs(next) <= 99999 && next !== life) onChange(next - life);
    setTyped(null);
  };
  const step = cn(filterButtonClass, "min-h-9 min-w-9 px-2 text-base");
  return (
    <div role="group" aria-label="Life" className="flex items-center gap-1">
      <span className="text-xs text-[var(--app-muted)]">Life</span>
      <button type="button" aria-label="Lose 1 life" className={step} onClick={() => onChange(-1)}>−</button>
      <input aria-label="Life total" inputMode="numeric" value={typed ?? String(life)} className={cn(filterInputClass, "min-h-9 w-14 px-1 text-center text-xl font-bold")}
        onFocus={(event) => event.target.select()} onChange={(event) => setTyped(event.target.value)} onBlur={finish}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") { event.preventDefault(); setTyped(null); }
        }} />
      <button type="button" aria-label="Gain 1 life" className={step} onClick={() => onChange(1)}>+</button>
    </div>
  );
}

export function PlaytestSandbox({
  cards,
  tokens,
  initialSeed,
  storageKey,
}: {
  cards: DeckSnapshotEntry[];
  tokens: DeckToken[];
  initialSeed: string;
  storageKey: string;
}) {
  const [history, baseDispatch] = useReducer(
    playtestHistoryReducer,
    undefined,
    () => createPlaytestHistory(cards, initialSeed),
  );
  const [message, setMessage] = useState("");
  const [seedInput, setSeedInput] = useState(initialSeed);
  const [selected, setSelected] = useState(new Set<string>());
  const [editing, setEditing] = useState<{ id?: string; scope: StatsScope } | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [drawEachTurn, setDrawEachTurn] = useState(true);
  const [tool, setTool] = useState<keyof typeof TOOLS | null>(null);
  const [full, setFull] = useState(false);
  const [openZone, setOpenZone] = useState<PlaytestZone | null>(null);
  const [tokensOpen, setTokensOpen] = useState(false);
  const [layout, setLayout] = useState("grid");
  const [scale, setScale] = useState(136);
  const [storageReady, setStorageReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [storageMessage, setStorageMessage] = useState("");
  const state = history.present;
  const untouched = !history.past.length && !history.future.length;

  useEffect(() => {
    // Read browser-only storage after hydration; cancel on navigation/unmount.
    const frame = requestAnimationFrame(() => {
      try {
        const text = localStorage.getItem(storageKey);
        if (text) {
          const restored = restorePlaytest(text, cards, tokens);
          baseDispatch({ type: "RESTORE", state: restored, fresh: true });
          setSeedInput(restored.seed);
          setStorageMessage("Restored this device's saved playtest.");
        }
        setSaving(true);
      } catch (error) {
        setStorageMessage(
          error instanceof Error
            ? error.message
            : "Device storage is unavailable.",
        );
        setSaving(false);
      }
      setStorageReady(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [cards, tokens, storageKey]);

  useEffect(() => {
    // An untouched game is not worth keeping, and would go stale with the next change to the deck.
    if (!storageReady || !saving || untouched) return;
    try {
      localStorage.setItem(storageKey, serializePlaytest(state, cards));
    } catch (error) {
      queueMicrotask(() => {
        setSaving(false);
        setStorageMessage(
          error instanceof Error
            ? error.message
            : "Unable to save on this device.",
        );
      });
    }
  }, [state, cards, storageKey, storageReady, saving, untouched]);

  function clearSession() {
    try {
      localStorage.removeItem(storageKey);
      setSaving(false);
      baseDispatch({ type: "NEW_GAME", entries: cards, seed: initialSeed });
      setSelected(new Set());
      setStorageMessage(
        "Saved session cleared.",
      );
      setTool(null);
    } catch {
      setStorageMessage("Device storage could not be cleared.");
    }
  }

  function dispatch(action: PlaytestHistoryAction) {
    baseDispatch(action);
    setMessage(dispatchMessage(action));
  }

  function newGame(seed: string) {
    setSeedInput(seed);
    setSelected(new Set());
    dispatch({ type: "NEW_GAME", entries: cards, seed });
  }

  function find(id: string) {
    for (const zone of PLAYTEST_ZONES) {
      const card = state.zones[zone].find((item) => item.instanceId === id);
      if (card) return { card, zone };
    }
  }

  /** A click, a key or a menu choice on one card. */
  function command(id: string, action: PlaytestCardCommand) {
    const found = find(id);
    if (!found) return;
    const { card, zone } = found;
    const name = displayedName(card);
    if (action.kind === "activate") {
      if (zone === "battlefield") return dispatch({ type: "SET_TAPPED", cardId: id });
      if (zone !== "hand" && zone !== "commandZone") return setViewing(id);
      baseDispatch({ type: "PLAY_CARD", cardId: id });
      return setMessage(zone === "commandZone" && id in state.commanderTax ? `Played ${name}. It costs 2 more next time.`
        : playsToGraveyard(card) ? `Played ${name}. It went to the graveyard.` : `Played ${name}.`);
    }
    if (action.kind === "tap") { if (zone === "battlefield") dispatch({ type: "SET_TAPPED", cardId: id }); }
    else if (action.kind === "counter") {
      const counter = mainCounter(card);
      if (zone === "battlefield") dispatch(counter ? { type: "NAMED_COUNTER", cardIds: [id], name: counter, delta: action.delta } : { type: "ADJUST_COUNTER", cardId: id, delta: action.delta });
    }
    else if (action.kind === "flip") { if (imagePair(card).back) dispatch({ type: "FLIP_CARD", cardId: id, zone }); }
    else if (action.kind === "view") setViewing(id);
    else if (action.kind === "edit") setEditing({ id, scope: selected.size > 1 && selected.has(id) ? "selected" : "card" });
    else if (action.kind === "select") toggle(id);
    else if (action.kind === "copy") dispatch({ type: "COPY_CARD", cardId: id });
    else if (action.kind === "remove") dispatch({ type: "REMOVE_TEMPORARY", cardId: id });
    else if (action.kind === "move") {
      // Moving a selected card moves everything selected with it.
      const cardIds = selected.has(id) ? [...selected] : [id];
      baseDispatch({ type: "MOVE_CARDS", cardIds, to: action.to, position: action.position ?? (action.to === "battlefield" || action.to === "hand" ? "bottom" : "top") });
      if (cardIds.length > 1) setSelected(new Set());
      setMessage(`Moved ${cardIds.length > 1 ? `${cardIds.length} cards` : name} to ${zoneLabels[action.to]}.`);
    }
  }
  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }
  const nextTurn = () => dispatch({ type: "UNTAP_ALL_AND_ADVANCE", draw: drawEachTurn });

  function drop({ id, zone, x, y, grabX, grabY }: PlaytestDrop) {
    const found = find(id);
    if (!found) return;
    const board = zone === "battlefield" && layout === "free" ? document.querySelector<HTMLElement>("[data-battlefield-board]") : null;
    const box = board?.getBoundingClientRect(), card = Number(board?.dataset.cardWidth);
    const at = box && card ? spotAt(x - box.left - grabX * card, y - box.top - grabY * card, { width: box.width, height: box.height, card }) : undefined;
    if (found.zone === zone) {
      if (at) baseDispatch({ type: "POSITION_CARD", cardId: id, ...at });
      return;
    }
    const cardIds = selected.has(id) ? [...selected] : [id];
    if (found.zone === "commandZone" && zone === "battlefield" && cardIds.length === 1) {
      baseDispatch({ type: "PLAY_CARD", cardId: id, at });
      return setMessage(`Played ${displayedName(found.card)}.${id in state.commanderTax ? " It costs 2 more next time." : ""}`);
    }
    baseDispatch({ type: "MOVE_CARDS", cardIds, to: zone, position: zone === "battlefield" || zone === "hand" ? "bottom" : "top", at });
    if (cardIds.length > 1) setSelected(new Set());
    setMessage(`Moved ${cardIds.length > 1 ? `${cardIds.length} cards` : displayedName(found.card)} to ${zoneLabels[zone]}.`);
  }
  const { gestures, drag, over, ghost, pointed } = usePlaytestGestures({
    onMenu: (id, x, y) => setMenu({ id, x, y }), closeMenu: () => setMenu(null), onDrop: drop,
  });
  const dragged = drag && find(drag.id)?.card;

  const onKey = useRef<(event: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    onKey.current = (event) => {
      if (!storageReady || event.defaultPrevented || event.altKey || document.querySelector("dialog[open]") ||
        (event.target as HTMLElement).closest("input:not([type=checkbox]), select, textarea")) return;
      const key = event.key.toLowerCase();
      if (key === "z" || key === "y") {
        event.preventDefault();
        return dispatch({ type: key === "y" || event.shiftKey ? "REDO" : "UNDO" });
      }
      if (event.ctrlKey || event.metaKey) return;
      if (key === "escape" && full) {
        event.preventDefault();
        if (openZone) setOpenZone(null);
        else enterTable(false);
        return;
      }
      if (state.opening) {
        if (event.repeat) return;
        if (key === "m") dispatch({ type: "MULLIGAN" });
        // With cards to put back, they have to be chosen first.
        else if (key === "k" && !cardsToBottom(state.opening)) dispatch({ type: "KEEP_HAND" });
        return;
      }
      const id = menu?.id ?? (event.target as HTMLElement).closest<HTMLElement>("[data-playtest-card]")?.dataset.playtestCard ?? pointed.current;
      if (Object.hasOwn(CARD_KEYS, key)) {
        if (!id || event.repeat) return;
        event.preventDefault();
        setMenu(null);
        return command(id, CARD_KEYS[key]);
      }
      if (event.repeat && key !== "d") return;
      if (key === "d") dispatch({ type: "DRAW" });
      else if (key === "n") nextTurn();
      else if (key === "u") dispatch({ type: "UNTAP_ALL" });
      else if (key === "s") dispatch({ type: "SHUFFLE_LIBRARY" });
      else if (key === "a") { if (state.zones.battlefield.length) setEditing({ scope: "creatures" }); }
      else return;
      event.preventDefault();
    };
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey.current(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  function enterTable(on: boolean) {
    setFull(on);
    setOpenZone(null);
    setLayout(on ? "free" : "grid");
  }
  useEffect(() => {
    if (!full) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [full]);
  const piles: PlaytestZone[] = ["library", "commandZone", "graveyard", "exile", ...(state.zones.sideboard.length ? ["sideboard" as const] : [])];
  const menuCard = menu && find(menu.id);
  const viewed = viewing && find(viewing)?.card;
  const selectedIds = PLAYTEST_ZONES.flatMap((zone) => state.zones[zone]).filter((card) => selected.has(card.instanceId)).map((card) => card.instanceId);
  const opening = Boolean(state.opening);
  const barButton = "min-h-9 px-3 py-1.5 text-sm max-sm:hidden";
  const menuButton = cn(filterButtonClass, "min-h-9 px-3 py-1.5 text-sm");

  return (
    <TableContext.Provider
      value={{
        selected,
        toggle,
        command,
        menu: (id, x, y) => setMenu({ id, x, y }),
        layout,
        scale,
        full,
        dragged: drag?.id ?? null,
        over: drag ? over : null,
      }}
    >
      <fieldset disabled={!storageReady} className={full
        ? "fixed inset-0 z-50 !m-0 flex min-w-0 flex-col gap-1.5 bg-[var(--app-bg)] p-1.5"
        : "min-w-0 space-y-3"}>
        <section className={cn("app-panel", full ? "relative z-40 shrink-0 p-1.5" : "p-3")} aria-label="Playtest controls">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <LifeTotal life={state.life} onChange={(delta) => dispatch({ type: "ADJUST_LIFE", delta })} />
            <p className="text-sm text-[var(--app-muted)]">Turn <strong className="text-xl text-[var(--app-text)]">{state.turn}</strong></p>
            <div className="ml-auto flex flex-wrap gap-1.5" role="group" aria-label="Frequent playtest actions">
              <button type="button" onClick={nextTurn} disabled={opening} className={cn(filterPrimaryButtonClass, barButton)}>Next turn</button>
              <button type="button" onClick={() => dispatch({ type: "DRAW", count: 1 })} disabled={opening || !state.zones.library.length} className={cn(filterButtonClass, barButton)}>Draw</button>
              <button type="button" onClick={() => dispatch({ type: "UNDO" })} disabled={!history.past.length} className={cn(filterButtonClass, barButton)}>Undo</button>
              <button type="button" onClick={() => dispatch({ type: "REDO" })} disabled={!history.future.length} className={cn(filterButtonClass, barButton)}>Redo</button>
              <ToolbarMenu label="Library" disabled={opening} className={menuButton}>{(run) => <>
                <CardActionItem disabled={!state.zones.library.length} onClick={run(() => full ? setOpenZone("library") : setTool("search"))}>Search…</CardActionItem>
                <CardActionItem shortcut="S" disabled={state.zones.library.length < 2} onClick={run(() => dispatch({ type: "SHUFFLE_LIBRARY" }))}>Shuffle</CardActionItem>
                <CardActionItem disabled={!state.zones.library.length} onClick={run(() => dispatch({ type: "MILL", count: 1 }))}>Mill 1 card</CardActionItem>
                <CardActionItem disabled={!state.zones.library.length} onClick={run(() => setTool("top"))}>Scry, surveil or reveal…</CardActionItem>
              </>}</ToolbarMenu>
              <ToolbarMenu label="Battlefield" disabled={opening} className={menuButton}>{(run) => <>
                <CardActionItem onClick={run(() => setTokensOpen(true))}>Tokens…</CardActionItem>
                <CardActionItem shortcut="A" disabled={!state.zones.battlefield.length} onClick={run(() => setEditing({ scope: "creatures" }))}>All creatures…</CardActionItem>
                <CardActionItem shortcut="U" disabled={!state.zones.battlefield.some((card) => card.tapped)} onClick={run(() => dispatch({ type: "UNTAP_ALL" }))}>Untap all</CardActionItem>
                {full ? <CardActionItem disabled={!state.zones.battlefield.some((card) => card.position)} onClick={run(() => dispatch({ type: "LINE_UP" }))}>Line up cards</CardActionItem>
                  : <CardActionItem onClick={run(() => setTool("layout"))}>Layout and card size…</CardActionItem>}
              </>}</ToolbarMenu>
              <ToolbarMenu label="Game" className={menuButton}>{(run) => <>
                <CardActionItem onClick={run(() => newGame(randomSeed()))}>New game</CardActionItem>
                <CardActionItem onClick={run(() => setTool("shuffle"))}>Repeat a shuffle…</CardActionItem>
                <CardActionItem onClick={run(() => { setDrawEachTurn(!drawEachTurn); setMessage(drawEachTurn ? "Next turn no longer draws a card." : "Next turn draws a card."); })}>Draw each turn: {drawEachTurn ? "on" : "off"}</CardActionItem>
                <CardActionItem onClick={run(() => setTool("players"))}>Players and commander damage…</CardActionItem>
                <CardActionItem onClick={run(() => setTool("dice"))}>Coin and dice…</CardActionItem>
                <CardActionItem onClick={run(() => setTool("save"))}>Save or load…</CardActionItem>
                <CardActionItem onClick={run(() => setTool("shortcuts"))}>Shortcuts</CardActionItem>
                {full && <CardActionItem shortcut="Esc" onClick={run(() => enterTable(false))}>Close table</CardActionItem>}
              </>}</ToolbarMenu>
              {!full && <button type="button" onClick={() => enterTable(true)} className={cn(filterPrimaryButtonClass, "min-h-9 px-3 py-1.5 text-sm")}>Full table</button>}
            </div>
          </div>
          <div className={cn("flex min-h-9 items-center", full ? "mt-1" : "mt-2")}>
            {selectedIds.length && !opening ? <PlaytestSelection cardIds={selectedIds} dispatch={dispatch} clear={() => setSelected(new Set())} /> : (
              <p className="text-xs text-[var(--app-muted)]" aria-live="polite">
                {message || (saving && storageMessage) || "Nothing here changes your saved deck or Inventory. You apply the rules yourself."}
              </p>
            )}
          </div>
        </section>

        {editing ? (
          <PlaytestStatsPanel
            card={editing.id ? find(editing.id)?.card : undefined}
            startScope={editing.scope}
            selected={state.zones.battlefield.filter((card) => selected.has(card.instanceId))}
            battlefield={state.zones.battlefield}
            dispatch={dispatch}
            close={() => setEditing(null)}
          />
        ) : null}

        {storageReady && !saving ? (
          <div role="group" aria-label="Saving is paused" className="app-panel flex flex-wrap items-center justify-between gap-2 border-amber-400 p-3 text-sm">
            <p>This game is not being saved on this device.{storageMessage ? ` ${storageMessage}` : ""}</p>
            <button
              type="button"
              className={filterButtonClass}
              onClick={() => {
                if (confirmAction("Replace any existing device save with the current playtest?")) {
                  setSaving(true);
                  setStorageMessage("Device saving resumed.");
                }
              }}
            >
              Resume device saving
            </button>
          </div>
        ) : null}
        {tool ? (
          <DeckWorkspaceDialog title={TOOLS[tool]} onClose={() => setTool(null)}>
            {tool === "search" ? <div className="space-y-2">
              <LibrarySearch library={state.zones.library} dispatch={dispatch} />
              <button type="button" className={cn(filterPrimaryButtonClass, "px-3")} onClick={() => { dispatch({ type: "SHUFFLE_LIBRARY" }); setTool(null); }}>Shuffle and close</button>
            </div>
              : tool === "top" ? <PlaytestTopCards state={state} dispatch={dispatch} done={() => setTool(null)} />
              : tool === "layout" ? <PlaytestLayout layout={layout} setLayout={setLayout} scale={scale} setScale={setScale} />
              : tool === "players" ? <PlaytestPlayers state={state} dispatch={dispatch} />
              : tool === "dice" ? <PlaytestDice result={state.randomResult} dispatch={dispatch} />
              : tool === "shuffle" ? (
              <form className="space-y-3" onSubmit={(event) => {
                event.preventDefault();
                newGame(seedInput.trim() || randomSeed());
                setTool(null);
              }}>
                <p className="text-sm text-[var(--app-muted)]">The same code always deals the same cards in the same order. Copy this one to play this shuffle again.</p>
                <label className="block text-sm">
                  Shuffle code
                  <input value={seedInput} maxLength={200} onChange={(event) => setSeedInput(event.target.value)} className={cn(filterInputClass, "mt-1 w-full")} />
                </label>
                <button type="submit" className={cn(filterPrimaryButtonClass, "px-3")}>Start again with this shuffle</button>
              </form>
            ) : tool === "shortcuts" ? (
              <div className="space-y-2 text-sm">
                <p><kbd>D</kbd> draw · <kbd>N</kbd> next turn · <kbd>U</kbd> untap all · <kbd>S</kbd> shuffle · <kbd>A</kbd> change all creatures · <kbd>Z</kbd> undo · <kbd>Y</kbd> redo</p>
                <p>Point at a card, then: <kbd>P</kbd> play or tap · <kbd>B</kbd> battlefield · <kbd>H</kbd> hand · <kbd>G</kbd> graveyard · <kbd>E</kbd> exile ·
                <kbd>C</kbd> command zone · <kbd>L</kbd> top of library · <kbd>+</kbd> <kbd>−</kbd> loyalty or counters · <kbd>X</kbd> counters, power and abilities · <kbd>F</kbd> turn over · <kbd>V</kbd> view larger</p>
                <p>Click a card in your hand to play it, and a card on the battlefield to tap it. Drag any card to move it. Right-click or long-press it for its menu.</p>
              </div>
            ) : (
              <div className="space-y-3">
          <p className="text-xs text-[var(--app-muted)]">
            {saving
              ? "Autosaving on this device only."
              : "Device saving paused."}{" "}
            Undo steps are not saved.
          </p>
          <p role="status" className="text-xs">
            {storageMessage}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={filterButtonClass}
              onClick={() => {
                if (
                  confirmAction("Clear this saved playtest and start fresh?")
                )
                  clearSession();
              }}
            >
              Clear and start fresh
            </button>
            <button
              type="button"
              className={filterButtonClass}
              onClick={() => {
                try {
                  const url = URL.createObjectURL(
                    new Blob([serializePlaytest(state, cards)], {
                      type: "application/json",
                    }),
                  );
                  const link = document.createElement("a");
                  link.href = url;
                  link.download = "playtest-v1.json";
                  link.click();
                  setTimeout(() => URL.revokeObjectURL(url), 1000);
                } catch (error) {
                  setStorageMessage(
                    error instanceof Error ? error.message : "Export failed.",
                  );
                }
              }}
            >
              Save to a file
            </button>
            <label className="min-w-0 text-xs">
              Load from a file
              <input
                aria-label="Load from a file"
                type="file"
                accept=".json,application/json"
                className="mt-1 block w-full max-w-64"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (!file) return;
                  try {
                    if (file.size > PLAYTEST_FILE_LIMIT)
                      throw new Error("Playtest file exceeds the 1 MB limit.");
                    const restored = restorePlaytest(await file.text(), cards, tokens);
                    dispatch({ type: "RESTORE", state: restored });
                    setSeedInput(restored.seed);
                    setSelected(new Set());
                    setStorageMessage(
                      "Loaded the saved game. Undo goes back to the one before.",
                    );
                    setTool(null);
                  } catch (error) {
                    setStorageMessage(
                      error instanceof Error ? error.message : "Import failed.",
                    );
                  }
                }}
              />
            </label>
          </div>
              </div>
            )}
          </DeckWorkspaceDialog>
        ) : null}
        {tokensOpen ? (
          <PlaytestTokens tokens={tokens} total={Object.values(state.zones).flat().length} dispatch={dispatch} onClose={() => setTokensOpen(false)} />
        ) : null}
        {drag && dragged ? (
          <div ref={ghost} aria-hidden="true" className="pointer-events-none fixed z-[60] rotate-2 opacity-90" style={{ left: drag.left, top: drag.top, width: drag.width }}>
            <PlaytestCardPicture card={dragged} />
          </div>
        ) : null}
        {menu && menuCard ? (
          <PlaytestCardMenu key={menu.id} {...menuCard} x={menu.x} y={menu.y} selected={selected.has(menu.id)}
            onCommand={(action) => command(menu.id, action)} onClose={() => setMenu(null)} />
        ) : null}
        {viewed ? (
          <DeckWorkspaceDialog title={displayedName(viewed)} closeOnBackdrop onClose={() => setViewing(null)}>
            {cardImage(viewed) ? <img src={cardImageSrc(cardImage(viewed)!)} alt={displayedName(viewed)} className="mx-auto max-h-[75dvh] rounded-xl" />
              : <p>No picture for this card.</p>}
          </DeckWorkspaceDialog>
        ) : null}
        {state.opening ? (
          <div className={full ? "min-h-0 flex-1 overflow-y-auto" : undefined}>
            <PlaytestOpeningHand key={`${state.seed}:${state.opening.mulligans}`} state={state} dispatch={dispatch} />
          </div>
        ) : full ? (
          <div {...gestures} className="relative grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)_auto_auto] gap-1.5 sm:grid-cols-[minmax(0,1fr)_8.5rem] sm:grid-rows-[minmax(0,1fr)_auto]">
            <ZonePanel zone="battlefield" cards={state.zones.battlefield} dispatch={dispatch} />
            <aside aria-label="Other zones" className="flex min-w-0 gap-1 sm:row-span-2 sm:min-h-0 sm:flex-col sm:overflow-y-auto">
              {piles.map((zone) => (
                <ZonePile key={zone} zone={zone} cards={state.zones[zone]} dispatch={dispatch} open={openZone === zone} onOpen={() => setOpenZone(openZone === zone ? null : zone)} />
              ))}
            </aside>
            <ZonePanel zone="hand" cards={state.zones.hand} dispatch={dispatch} />
            {openZone ? (
              <div role="group" aria-label={`All of ${zoneLabels[openZone]}`} className="absolute inset-x-0 top-0 z-20 max-h-[70%] overflow-y-auto rounded-lg border border-[var(--app-border-strong)] bg-[var(--app-surface)] p-2 shadow-2xl shadow-black sm:left-auto sm:right-[9rem] sm:w-[min(38rem,70%)]">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <p className="text-xs text-[var(--app-muted)]">{openZone === "library" ? "Looking through the library does not shuffle it." : "Top card first."}</p>
                  <button type="button" className={cn(filterButtonClass, "min-h-9 px-3 text-xs")} onClick={() => setOpenZone(null)}>Close {zoneLabels[openZone].toLowerCase()}</button>
                </div>
                {openZone === "library" ? <div className="space-y-2"><LibrarySearch library={state.zones.library} dispatch={dispatch} /></div> : (
                  <ZonePanel zone={openZone} cards={state.zones[openZone]} dispatch={dispatch} compact>
                    {openZone === "commandZone" && state.zones.commandZone.length ? <CommanderTax state={state} dispatch={dispatch} /> : null}
                  </ZonePanel>
                )}
              </div>
            ) : null}
          </div>
        ) : (
        <div {...gestures} className="space-y-3">
        <div className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0 space-y-3">
            <ZonePanel
              zone="battlefield"
              cards={state.zones.battlefield}
              dispatch={dispatch}
            />
            <ZonePanel
              zone="hand"
              cards={state.zones.hand}
              dispatch={dispatch}
            />
          </div>

          <aside className="grid min-w-0 content-start gap-3 sm:grid-cols-2 xl:grid-cols-1">
            <section
              className={cn("app-panel min-w-0 p-2.5", drag && over === "library" && "ring-2 ring-[var(--app-accent)]")}
              aria-label="Library"
              data-playtest-zone="library"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--app-text)]">
                  Library
                </h2>
                <span className="text-xs text-[var(--app-muted)]">
                  {state.zones.library.length} cards
                </span>
              </div>
              <div className="mx-auto mt-3 flex aspect-[488/680] w-24 items-center justify-center rounded-lg border-2 border-cyan-950 bg-gradient-to-br from-cyan-950 to-stone-950 text-center text-xs text-cyan-100 shadow-lg shadow-black/40">
                {state.zones.library.length}
                <br />
                remaining
              </div>
              <button type="button" disabled={!state.zones.library.length} className={cn(filterButtonClass, "mt-3 w-full px-2 py-1.5 text-xs")} onClick={() => setTool("search")}>Search library</button>
            </section>

            <ZonePanel
              zone="commandZone"
              cards={state.zones.commandZone}
              dispatch={dispatch}
              compact
            >
              {state.zones.commandZone.length ? <CommanderTax state={state} dispatch={dispatch} /> : null}
            </ZonePanel>
          </aside>
        </div>

        <div className="grid min-w-0 gap-3 md:grid-cols-3">
          <ZonePanel
            zone="graveyard"
            cards={state.zones.graveyard}
            dispatch={dispatch}
            compact
          />
          <ZonePanel
            zone="exile"
            cards={state.zones.exile}
            dispatch={dispatch}
            compact
          />
          {state.zones.sideboard.length ? <ZonePanel
            zone="sideboard"
            cards={state.zones.sideboard}
            dispatch={dispatch}
            compact
          /> : null}
        </div>
        </div>
        )}
        {/* On a phone the board is taller than the screen, so the moves you make every turn stay in reach. */}
        <div role="group" aria-label="Turn actions" className="sticky bottom-0 z-30 -mx-1 grid shrink-0 grid-cols-5 gap-1 border-t border-[var(--app-border)] bg-[var(--app-surface)] p-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] sm:hidden">
          {([
            ["Draw", { type: "DRAW" }, Boolean(state.opening) || !state.zones.library.length],
            ["Untap all", { type: "UNTAP_ALL" }, !state.zones.battlefield.some((card) => card.tapped)],
            ["Next turn", { type: "UNTAP_ALL_AND_ADVANCE", draw: drawEachTurn }, Boolean(state.opening)],
            ["Undo", { type: "UNDO" }, !history.past.length],
            ["Redo", { type: "REDO" }, !history.future.length],
          ] satisfies [string, PlaytestHistoryAction, boolean][]).map(([label, action, disabled]) => (
            <button key={label} type="button" disabled={disabled} onClick={() => dispatch(action)} className={cn(filterButtonClass, "min-h-11 px-1 text-xs")}>{label}</button>
          ))}
        </div>
      </fieldset>
    </TableContext.Provider>
  );
}
