"use client";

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
import { PlaytestAdvancedControls } from "./PlaytestAdvancedControls";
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
  const [helpOpen, setHelpOpen] = useState(false);
  const [full, setFull] = useState(false);
  const [more, setMore] = useState(false);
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
    setMore(false);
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="rounded-md border border-red-900 bg-red-950/30 px-3 py-1.5 text-center">
                <p className="text-[9px] uppercase tracking-wide text-red-200">
                  Life
                </p>
                <p className="text-xl font-bold text-red-50">{state.life}</p>
              </div>
              {(full ? [-1, 1] : [-5, -1, 1, 5]).map((delta) => (
                <button
                  key={delta}
                  type="button"
                  aria-label={`${delta > 0 ? "Gain" : "Lose"} ${Math.abs(delta)} life`}
                  className={cn(filterButtonClass, "px-2 py-1.5 text-xs")}
                  onClick={() => dispatch({ type: "ADJUST_LIFE", delta })}
                >
                  {delta > 0 ? "+" : ""}
                  {delta}
                </button>
              ))}
              <div className="ml-1 rounded-md border border-[var(--app-border)] bg-[var(--app-control)] px-3 py-1.5 text-center">
                <p className="text-[9px] uppercase tracking-wide text-[var(--app-muted)]">
                  Turn
                </p>
                <p className="text-xl font-bold text-[var(--app-text)]">
                  {state.turn}
                </p>
              </div>
            </div>
            {full && <button type="button" aria-expanded={more} className={cn(filterButtonClass, "min-h-9 px-2 text-xs sm:hidden")} onClick={() => setMore(!more)}>More</button>}
            <div
              className={cn("flex flex-wrap gap-1.5", full && !more && "max-sm:hidden")}
              aria-label="Frequent playtest actions"
            >
              <button
                type="button"
                onClick={() => dispatch({ type: "DRAW", count: 1 })}
                disabled={Boolean(state.opening) || !state.zones.library.length}
                className={cn(
                  filterPrimaryButtonClass,
                  "px-2.5 py-1.5 text-xs max-sm:hidden",
                )}
              >
                Draw
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: "MILL", count: 1 })}
                disabled={Boolean(state.opening) || !state.zones.library.length}
                className={cn(filterButtonClass, "px-2.5 py-1.5 text-xs")}
              >
                Mill
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: "SHUFFLE_LIBRARY" })}
                disabled={Boolean(state.opening) || state.zones.library.length < 2}
                className={cn(filterButtonClass, "px-2.5 py-1.5 text-xs")}
              >
                Shuffle
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: "UNTAP_ALL" })}
                disabled={!state.zones.battlefield.some((card) => card.tapped)}
                className={cn(filterButtonClass, "px-2.5 py-1.5 text-xs max-sm:hidden")}
              >
                Untap all
              </button>
              <button
                type="button"
                onClick={nextTurn}
                disabled={Boolean(state.opening)}
                className={cn(
                  filterPrimaryButtonClass,
                  "px-2.5 py-1.5 text-xs max-sm:hidden",
                )}
              >
                Next turn
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: "UNDO" })}
                disabled={!history.past.length}
                className={cn(filterButtonClass, "px-2.5 py-1.5 text-xs max-sm:hidden")}
              >
                Undo
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: "REDO" })}
                disabled={!history.future.length}
                className={cn(filterButtonClass, "px-2.5 py-1.5 text-xs max-sm:hidden")}
              >
                Redo
              </button>
              <button
                type="button"
                onClick={() => newGame(randomSeed())}
                className={cn(filterButtonClass, "px-2.5 py-1.5 text-xs")}
              >
                New game
              </button>
              <button type="button" disabled={Boolean(state.opening)} onClick={() => setTokensOpen(true)} className={cn(filterButtonClass, "px-2.5 py-1.5 text-xs")}>
                Tokens
              </button>
              <button type="button" disabled={!state.zones.battlefield.length} onClick={() => setEditing({ scope: "creatures" })} className={cn(filterButtonClass, "px-2.5 py-1.5 text-xs")}>
                All creatures…
              </button>
              {full && <button type="button" disabled={!state.zones.battlefield.some((card) => card.position)} onClick={() => dispatch({ type: "LINE_UP" })} className={cn(filterButtonClass, "px-2.5 py-1.5 text-xs")}>
                Line up cards
              </button>}
              <button type="button" aria-pressed={full} onClick={() => enterTable(!full)} className={cn(full ? filterButtonClass : filterPrimaryButtonClass, "px-2.5 py-1.5 text-xs")}>
                {full ? "Close table" : "Full table"}
              </button>
            </div>
          </div>
          <div className={cn("mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--app-border)] pt-2", full && "mt-1 pt-1", full && !more && "max-sm:hidden")}>
            <p className="text-xs text-[var(--app-muted)]" aria-live="polite">
              {message ||
                "Manual sandbox: no rules enforced; saved deck and inventory never change."}
            </p>
            <label className="flex min-h-6 items-center gap-2 text-xs">
              <input type="checkbox" checked={drawEachTurn} onChange={(event) => setDrawEachTurn(event.target.checked)} />
              Draw a card on Next turn
            </label>
            <button type="button" aria-expanded={helpOpen} className="text-xs text-[var(--app-link)]" onClick={() => setHelpOpen(!helpOpen)}>Shortcuts</button>
            <details className="relative">
              <summary
                role="button"
                className="cursor-pointer text-xs text-[var(--app-link)]"
              >
                Repeat a shuffle
              </summary>
              <form
                className="absolute right-0 top-full z-40 mt-1 w-72 space-y-2 rounded-md border border-[var(--app-border-strong)] bg-[var(--app-surface-2)] p-3 shadow-xl shadow-black/50"
                onSubmit={(event) => {
                  event.preventDefault();
                  const seed = seedInput.trim() || randomSeed();
                  newGame(seed);
                }}
              >
                <label className="block text-xs text-[var(--app-text)]">
                  Playtest seed
                  <input
                    value={seedInput}
                    maxLength={200}
                    onChange={(event) => setSeedInput(event.target.value)}
                    className={cn(filterInputClass, "mt-1 w-full text-xs")}
                  />
                </label>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className={cn(
                      filterPrimaryButtonClass,
                      "flex-1 px-2 py-1.5 text-xs",
                    )}
                  >
                    Restart
                  </button>
                  <button
                    type="button"
                    className={cn(
                      filterButtonClass,
                      "flex-1 px-2 py-1.5 text-xs",
                    )}
                    onClick={() => {
                      newGame(randomSeed());
                    }}
                  >
                    New shuffle
                  </button>
                </div>
              </form>
            </details>
          </div>
          {helpOpen && (
            <div className="mt-2 space-y-1 border-t border-[var(--app-border)] pt-2 text-sm">
              <p><kbd>D</kbd> draw · <kbd>N</kbd> next turn · <kbd>U</kbd> untap all · <kbd>S</kbd> shuffle · <kbd>A</kbd> change all creatures · <kbd>Z</kbd> undo · <kbd>Y</kbd> redo</p>
              <p>Point at a card, then: <kbd>P</kbd> play or tap · <kbd>B</kbd> battlefield · <kbd>H</kbd> hand · <kbd>G</kbd> graveyard · <kbd>E</kbd> exile ·
                <kbd>C</kbd> command zone · <kbd>L</kbd> top of library · <kbd>+</kbd> <kbd>−</kbd> loyalty or counters · <kbd>X</kbd> counters, power and abilities · <kbd>F</kbd> turn over · <kbd>V</kbd> view larger</p>
              <p>Click a card in your hand to play it, and a card on the battlefield to tap it. Drag any card to move it. Right-click or long-press it for its menu.</p>
            </div>
          )}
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
            {cardImage(viewed) ? <img src={cardImage(viewed)!} alt={displayedName(viewed)} className="mx-auto max-h-[75dvh] rounded-xl" />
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
              <details className="mt-3 rounded border border-[var(--app-border)] bg-[var(--app-control)]">
                <summary
                  role="button"
                  className="cursor-pointer px-2 py-1.5 text-xs text-[var(--app-link)]"
                >
                  Search library
                </summary>
                <div className="space-y-2 border-t border-[var(--app-border)] p-2">
                  <LibrarySearch library={state.zones.library} dispatch={dispatch} />
                </div>
              </details>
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
        {state.opening || full ? null : (
        <PlaytestAdvancedControls
          state={state}
          dispatch={dispatch}
          selected={selected}
          clearSelection={() => setSelected(new Set())}
          layout={layout}
          setLayout={setLayout}
          scale={scale}
          setScale={setScale}
        />
        )}
        {full ? null : (
        <section
          className="app-panel space-y-2 p-3"
          aria-label="Device session"
        >
          <p className="text-xs text-[var(--app-muted)]">
            {saving
              ? "Autosaving on this device only."
              : "Device saving paused."}{" "}
            Files and browser storage may reveal your deck on this device. Undo
            history is not saved.
          </p>
          <p role="status" className="text-xs">
            {saving ? storageMessage : ""}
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
              Clear saved session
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
              Export playtest
            </button>
            <label className="min-w-0 text-xs">
              Import playtest file
              <input
                aria-label="Import playtest file"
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
                      "Imported validated playtest. Undo returns to your previous state.",
                    );
                  } catch (error) {
                    setStorageMessage(
                      error instanceof Error ? error.message : "Import failed.",
                    );
                  }
                }}
              />
            </label>
          </div>
        </section>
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
