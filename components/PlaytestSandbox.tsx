"use client";

import { confirmAction } from "./feedback/confirmAction";
import { CardLink } from "./CardLink";
import {
  Fragment,
  useMemo,
  useRef,
  useReducer,
  useState,
  useEffect,
  createContext,
  useContext,
  type DragEvent,
  type ReactNode,
} from "react";
import type { DeckSnapshotEntry } from "@/lib/deck-snapshot";
import {
  PLAYTEST_ZONES,
  cardsToBottom,
  createPlaytestHistory,
  playsToGraveyard,
  playtestHistoryReducer,
  searchPlaytestLibrary,
  type PlaytestCard,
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
import { PlaytestOpeningHand } from "./PlaytestOpeningHand";
import { cardImage, displayedName, imagePair, zoneLabels } from "./playtestCard";
import {
  PlaytestAdvancedControls,
  PlaytestCardEditor,
} from "./PlaytestAdvancedControls";
import {
  cn,
  filterButtonClass,
  filterInputClass,
  filterPrimaryButtonClass,
} from "./filterStyles";

const isLand = (card: PlaytestCard) => /\bland\b/i.test(card.entry.card?.cardFaces[card.faceIndex]?.typeLine || card.entry.card?.typeLine || "");
const DRAG_TYPE = "application/x-mtg-archives-playtest-card";
const TableContext = createContext({
  selected: new Set<string>(),
  toggle: (_id: string) => {},
  command: (_id: string, _command: PlaytestCardCommand) => {},
  menu: (_id: string, _x: number, _y: number) => {},
  layout: "grid",
  scale: 136,
});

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

const clickVerb = (card: PlaytestCard, zone: PlaytestZone) =>
  zone === "battlefield" ? (card.tapped ? "Untap" : "Tap") : zone === "hand" || zone === "commandZone" ? "Play" : "View";

function PlaytestCardView({
  card,
  zone,
  dispatch,
  compact = false,
}: {
  card: PlaytestCard;
  zone: PlaytestZone;
  dispatch: (action: PlaytestHistoryAction) => void;
  compact?: boolean;
}) {
  const image = cardImage(card);
  const table = useContext(TableContext);
  const name = displayedName(card);
  const free = zone === "battlefield" && table.layout === "free";
  const width = compact ? Math.min(112, table.scale) : table.scale;
  return (
    <article
      data-playtest-card={card.instanceId}
      tabIndex={free ? 0 : undefined}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget || !free) return;
        const delta = {
          ArrowLeft: [-5, 0],
          ArrowRight: [5, 0],
          ArrowUp: [0, -5],
          ArrowDown: [0, 5],
        }[event.key];
        if (!delta) return;
        event.preventDefault();
        dispatch({
          type: "POSITION_CARD",
          cardId: card.instanceId,
          x: (card.position?.x ?? 0) + delta[0]!,
          y: (card.position?.y ?? 0) + delta[1]!,
        });
      }}
      style={{ width: free ? width : `min(${width}px, 28vw)` }}
      draggable
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData(
          DRAG_TYPE,
          JSON.stringify({ cardId: card.instanceId, from: zone }),
        );
      }}
      className={cn(
        "group/card relative min-w-0 select-none rounded-md [-webkit-touch-callout:none]",
        table.selected.has(card.instanceId) && "ring-2 ring-cyan-400",
      )}
      aria-label={`${name} in ${zoneLabels[zone]}`}
    >
      <button
        type="button"
        aria-label={`${clickVerb(card, zone)} ${name}`}
        title={name}
        // The second click of a double-click would act on whichever card slid into this place.
        onClick={(event) => { if (event.detail < 2) table.command(card.instanceId, { kind: "activate" }); }}
        className={cn(
          "relative block w-full rounded-md transition-transform duration-150 motion-reduce:transition-none",
          card.tapped && "rotate-90 scale-[0.72]",
        )}
      >
        {image ? (
          <img
            src={image}
            alt=""
            className="aspect-[488/680] w-full rounded-md object-cover shadow-md shadow-black/30"
            draggable={false}
            loading="lazy"
            decoding="async"
            width={244}
            height={340}
          />
        ) : (
          <span className="flex aspect-[488/680] items-center justify-center rounded-md border border-[var(--app-border)] bg-[var(--app-control)] p-2 text-center text-xs">
            {name}
          </span>
        )}
        {card.counters > 0 ? (
          <span aria-label={`${card.counters} counters`} className="absolute inset-x-0 top-1/2 mx-auto w-fit rounded-full border border-cyan-300 bg-cyan-950 px-2 py-0.5 text-sm font-bold text-cyan-50">
            {card.counters}
          </span>
        ) : null}
      </button>
      <input
        type="checkbox"
        aria-label={`Select ${name}`}
        checked={table.selected.has(card.instanceId)}
        onChange={() => table.toggle(card.instanceId)}
        className={cn("absolute left-1 top-1 h-5 w-5", !table.selected.size && "opacity-0 focus:opacity-100 group-hover/card:opacity-100 [@media(hover:none)]:hidden")}
      />
      <button
        type="button"
        aria-label={`Card actions for ${name}`}
        aria-haspopup="menu"
        onClick={(event) => { const box = event.currentTarget.getBoundingClientRect(); table.menu(card.instanceId, box.left, box.bottom); }}
        className="absolute right-0 top-0 flex h-7 min-w-7 items-center justify-center rounded bg-black/80 font-bold text-white opacity-0 focus:opacity-100 group-hover/card:opacity-100 [@media(hover:none)]:opacity-100"
      >
        ⋯
      </button>
      {card.origin !== "deck" ? <p className="truncate text-xs text-amber-200">{card.origin}</p> : null}
      {card.group ? (
        <p className="truncate text-xs text-cyan-200">{card.group}</p>
      ) : null}
      {card.powerModifier || card.toughnessModifier ? (
        <p className="text-xs">
          {card.powerModifier >= 0 ? "+" : ""}
          {card.powerModifier}/{card.toughnessModifier >= 0 ? "+" : ""}
          {card.toughnessModifier}
        </p>
      ) : null}
      {Object.entries(card.namedCounters).map(([counter, value]) => (
        <p key={counter} className="truncate text-xs text-amber-200">
          {counter}: {value}
        </p>
      ))}
    </article>
  );
}

function ZonePanel({
  zone,
  cards,
  dispatch,
  children,
  className,
  compact = false,
}: {
  zone: PlaytestZone;
  cards: PlaytestCard[];
  dispatch: (action: PlaytestHistoryAction) => void;
  children?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  const table = useContext(TableContext);
  const free = zone === "battlefield" && table.layout === "free";
  const shownCards =
    zone === "battlefield" && table.layout === "grouped"
      ? [...cards].sort((a, b) => a.group.localeCompare(b.group))
      : zone === "battlefield" && !free
        // Lands sit in a row of their own, under everything else.
        ? [...cards].sort((a, b) => Number(isLand(a)) - Number(isLand(b)))
        : cards;
  const firstLand = zone === "battlefield" && table.layout === "grid" ? shownCards.findIndex(isLand) : -1;
  function acceptDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }

  function dropCard(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    try {
      const data = JSON.parse(event.dataTransfer.getData(DRAG_TYPE)) as {
        cardId?: string;
        from?: PlaytestZone;
      };
      if (
        data.cardId &&
        data.from &&
        PLAYTEST_ZONES.includes(data.from) &&
        (data.from !== zone || free)
      ) {
        dispatch({
          type: "MOVE_CARD",
          cardId: data.cardId,
          from: data.from,
          to: zone,
        });
        if (free) {
          const board = event.currentTarget.querySelector<HTMLElement>(
            "[data-battlefield-board]",
          );
          if (board) {
            const rect = board.getBoundingClientRect();
            dispatch({
              type: "POSITION_CARD",
              cardId: data.cardId,
              x:
                ((event.clientX - rect.left - table.scale / 2) /
                  (rect.width - table.scale)) *
                100,
              y: ((event.clientY - rect.top - 40) / (rect.height - 400)) * 100,
            });
          }
        }
      }
    } catch {
      // Ignore drag data from outside the sandbox.
    }
  }

  return (
    <section
      aria-label={zoneLabels[zone]}
      onDragOver={acceptDrop}
      onDrop={dropCard}
      className={cn(
        "app-panel min-w-0 p-2.5",
        zone === "battlefield" && "min-h-64",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[var(--app-text)]">
          {zoneLabels[zone]}
        </h2>
        <span className="rounded-full border border-[var(--app-border)] bg-[var(--app-control)] px-2 py-0.5 text-[10px] text-[var(--app-muted)]">
          {cards.length}
        </span>
      </div>
      {children}
      {cards.length ? (
        <div
          className={
            free
              ? "mt-2 max-w-full overflow-auto rounded border border-[var(--app-border)]"
              : undefined
          }
        >
          <div
            data-battlefield-board={free ? "true" : undefined}
            style={
              free
                ? { width: 960, height: 900, position: "relative" }
                : undefined
            }
            className={cn(
              "mt-2 flex min-w-0 flex-wrap items-start gap-2",
              zone === "hand" && "flex-nowrap overflow-x-auto pb-1 sm:flex-wrap sm:justify-center sm:overflow-visible",
            )}
          >
            {shownCards.map((card, index) => (
              <Fragment key={card.instanceId}>
              {index === firstLand && index > 0 && <div className="basis-full" />}
              <div
                className="shrink-0"
                style={
                  free
                    ? {
                        position: "absolute",
                        left: `${((card.position?.x ?? (index % 5) * 20) / 100) * (960 - table.scale)}px`,
                        top: `${((card.position?.y ?? Math.min(100, Math.floor(index / 5) * 25)) / 100) * 500}px`,
                      }
                    : undefined
                }
              >
                <PlaytestCardView
                  key={card.instanceId}
                  card={card}
                  zone={zone}
                  dispatch={dispatch}
                  compact={compact}
                />
              </div>
              </Fragment>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-2 flex min-h-20 items-center justify-center rounded border border-dashed border-[var(--app-border)] px-3 text-center text-xs text-[var(--app-muted)]">
          {zone === "battlefield" ? "Click a card in your hand to play it." : "No cards."}
        </div>
      )}
    </section>
  );
}

export function PlaytestSandbox({
  cards,
  initialSeed,
  storageKey,
}: {
  cards: DeckSnapshotEntry[];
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
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(new Set<string>());
  const [editing, setEditing] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [drawEachTurn, setDrawEachTurn] = useState(true);
  const [helpOpen, setHelpOpen] = useState(false);
  const pointed = useRef<string | null>(null);
  const press = useRef<{ timer?: number; x: number; y: number; opened: boolean; touch: boolean }>({ x: 0, y: 0, opened: false, touch: false });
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
          const restored = restorePlaytest(text, cards);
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
  }, [cards, storageKey]);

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
    else if (action.kind === "counter") { if (zone === "battlefield") dispatch({ type: "ADJUST_COUNTER", cardId: id, delta: action.delta }); }
    else if (action.kind === "flip") { if (imagePair(card).back) dispatch({ type: "FLIP_CARD", cardId: id, zone }); }
    else if (action.kind === "view") setViewing(id);
    else if (action.kind === "edit") setEditing(id);
    else if (action.kind === "select") toggle(id);
    else if (action.kind === "copy") dispatch({ type: "COPY_CARD", cardId: id });
    else if (action.kind === "remove") dispatch({ type: "REMOVE_TEMPORARY", cardId: id });
    else if (action.kind === "move") {
      // Moving a selected card moves everything selected with it.
      const cardIds = selected.has(id) ? [...selected] : [id];
      baseDispatch({ type: "MOVE_CARDS", cardIds, to: action.to, position: action.position });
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
      else return;
      event.preventDefault();
    };
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey.current(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  const cardAt = (target: EventTarget) => (target as HTMLElement).closest<HTMLElement>("[data-playtest-card]")?.dataset.playtestCard ?? null;
  const cancelPress = () => window.clearTimeout(press.current.timer);
  // Right-click, the keyboard's menu key, or a long press on a touch screen.
  const gestures = {
    onPointerOver: (event: React.PointerEvent) => { pointed.current = event.pointerType === "touch" ? null : cardAt(event.target); },
    onPointerLeave: () => { pointed.current = null; },
    onContextMenu: (event: React.MouseEvent) => {
      const id = cardAt(event.target);
      if (!id) return;
      event.preventDefault();
      cancelPress();
      if (press.current.opened) return;
      const box = (event.target as HTMLElement).getBoundingClientRect();
      const keyboard = !event.clientX && !event.clientY;
      setMenu({ id, x: keyboard ? box.left : event.clientX, y: keyboard ? box.bottom : event.clientY });
    },
    onPointerDown: (event: React.PointerEvent) => {
      cancelPress();
      const id = cardAt(event.target);
      const { clientX: x, clientY: y } = event;
      const touch = event.pointerType === "touch";
      press.current = { x, y, touch, opened: false };
      if (touch && id) press.current.timer = window.setTimeout(() => { press.current.opened = true; setMenu({ id, x, y }); }, 450);
    },
    onPointerMove: (event: React.PointerEvent) => {
      if (Math.hypot(event.clientX - press.current.x, event.clientY - press.current.y) > 10) cancelPress();
    },
    onPointerUp: cancelPress,
    onPointerCancel: cancelPress,
    onDragStartCapture: (event: DragEvent) => {
      // On a touch screen a long press opens the menu, so it must not start a drag.
      if (press.current.touch) { event.preventDefault(); event.stopPropagation(); }
    },
    onClickCapture: (event: React.MouseEvent) => {
      // Lifting the finger after a long press must not also play the card.
      if (!press.current.opened) return;
      press.current.opened = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
  const menuCard = menu && find(menu.id);
  const viewed = viewing && find(viewing)?.card;

  const searchResults = useMemo(() => {
    return searchPlaytestLibrary(state.zones.library, search);
  }, [search, state.zones.library]);

  return (
    <TableContext.Provider
      value={{
        selected,
        toggle,
        command,
        menu: (id, x, y) => setMenu({ id, x, y }),
        layout,
        scale,
      }}
    >
      <fieldset disabled={!storageReady} className="min-w-0 space-y-3">
        <section className="app-panel p-3" aria-label="Playtest controls">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="rounded-md border border-red-900 bg-red-950/30 px-3 py-1.5 text-center">
                <p className="text-[9px] uppercase tracking-wide text-red-200">
                  Life
                </p>
                <p className="text-xl font-bold text-red-50">{state.life}</p>
              </div>
              {[-5, -1, 1, 5].map((delta) => (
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
            <div
              className="flex flex-wrap gap-1.5"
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
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--app-border)] pt-2">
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
              <p><kbd>D</kbd> draw · <kbd>N</kbd> next turn · <kbd>U</kbd> untap all · <kbd>S</kbd> shuffle · <kbd>Z</kbd> undo · <kbd>Y</kbd> redo</p>
              <p>Point at a card, then: <kbd>P</kbd> play or tap · <kbd>B</kbd> battlefield · <kbd>H</kbd> hand · <kbd>G</kbd> graveyard · <kbd>E</kbd> exile ·
                <kbd>C</kbd> command zone · <kbd>L</kbd> top of library · <kbd>+</kbd> <kbd>−</kbd> counters · <kbd>F</kbd> turn over · <kbd>V</kbd> view larger</p>
              <p>Click a card in your hand to play it, and a card on the battlefield to tap it. Right-click or long-press any card for its menu.</p>
            </div>
          )}
        </section>

        {editing ? (
          <PlaytestCardEditor
            card={Object.values(state.zones)
              .flat()
              .find((card) => card.instanceId === editing)}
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
          <PlaytestOpeningHand key={`${state.seed}:${state.opening.mulligans}`} state={state} dispatch={dispatch} />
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
              className="app-panel min-w-0 p-2.5"
              aria-label="Library"
              onDragOver={(event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
              }}
              onDrop={(event) => {
                event.preventDefault();
                try {
                  const data = JSON.parse(
                    event.dataTransfer.getData(DRAG_TYPE),
                  ) as { cardId?: string; from?: PlaytestZone };
                  if (
                    data.cardId &&
                    data.from &&
                    PLAYTEST_ZONES.includes(data.from) &&
                    data.from !== "library"
                  ) {
                    dispatch({
                      type: "MOVE_CARD",
                      cardId: data.cardId,
                      from: data.from,
                      to: "library",
                      position: "top",
                    });
                  }
                } catch {
                  // Ignore drag data from outside the sandbox.
                }
              }}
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
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Card name"
                    aria-label="Search library cards"
                    className={cn(filterInputClass, "w-full py-1 text-xs")}
                  />
                  <div className="max-h-56 space-y-1 overflow-y-auto">
                    <p className="text-[10px] text-[var(--app-muted)]">
                      Showing up to 50 matches from the entire library. Narrow
                      the search for more.
                    </p>
                    {searchResults.map((card) => (
                      <div
                        key={card.instanceId}
                        className="rounded border border-[var(--app-border)] bg-[var(--app-surface)] p-1.5"
                      >
                        <p className="truncate text-xs text-[var(--app-text)]">
                          <CardLink name={card.entry.cardName} cardId={card.entry.cardId ?? undefined} />
                        </p>
                        <div className="mt-1 flex gap-1">
                          {(["hand", "battlefield", "graveyard"] as const).map(
                            (to) => (
                              <button
                                key={to}
                                type="button"
                                className={cn(
                                  filterButtonClass,
                                  "flex-1 px-1 py-0.5 text-[10px]",
                                )}
                                onClick={() =>
                                  dispatch({
                                    type: "SEARCH_LIBRARY",
                                    cardId: card.instanceId,
                                    to,
                                  })
                                }
                              >
                                {zoneLabels[to]}
                              </button>
                            ),
                          )}
                        </div>
                      </div>
                    ))}
                    {!searchResults.length ? (
                      <p className="py-3 text-center text-xs text-[var(--app-muted)]">
                        No matching cards.
                      </p>
                    ) : null}
                  </div>
                </div>
              </details>
            </section>

            <ZonePanel
              zone="commandZone"
              cards={state.zones.commandZone}
              dispatch={dispatch}
              compact
            >
              {state.zones.commandZone.length ? (
                <div className="mt-2 space-y-1">
                  {state.zones.commandZone.map((card) => (
                    <div
                      key={card.instanceId}
                      className="flex items-center justify-between gap-2 rounded border border-[var(--app-border)] px-2 py-1"
                    >
                      <span className="truncate text-[10px] text-[var(--app-muted)]">
                        {card.entry.cardName}: tax{" "}
                        {state.commanderTax[card.instanceId] ?? 0}
                      </span>
                      <span className="flex gap-1">
                        <button
                          type="button"
                          aria-label={`Decrease commander tax for ${card.entry.cardName}`}
                          className={cn(
                            filterButtonClass,
                            "px-1.5 py-0 text-xs",
                          )}
                          onClick={() =>
                            dispatch({
                              type: "ADJUST_COMMANDER_TAX",
                              cardId: card.instanceId,
                              delta: -2,
                            })
                          }
                        >
                          -2
                        </button>
                        <button
                          type="button"
                          aria-label={`Increase commander tax for ${card.entry.cardName}`}
                          className={cn(
                            filterButtonClass,
                            "px-1.5 py-0 text-xs",
                          )}
                          onClick={() =>
                            dispatch({
                              type: "ADJUST_COMMANDER_TAX",
                              cardId: card.instanceId,
                              delta: 2,
                            })
                          }
                        >
                          +2
                        </button>
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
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
        {state.opening ? null : (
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
                    const restored = restorePlaytest(await file.text(), cards);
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
        {/* On a phone the board is taller than the screen, so the moves you make every turn stay in reach. */}
        <div role="group" aria-label="Turn actions" className="sticky bottom-0 z-30 -mx-1 grid grid-cols-5 gap-1 border-t border-[var(--app-border)] bg-[var(--app-surface)] p-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] sm:hidden">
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
