"use client";

import { createContext, Fragment, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CardLink } from "./CardLink";
import type { PlaytestCard, PlaytestGameState, PlaytestHistoryAction, PlaytestZone } from "@/lib/playtest";
import { searchPlaytestLibrary } from "@/lib/playtest";
import { boardSpots, cardHeight, isLand, type Spot } from "@/lib/playtest-layout";
import type { PlaytestCardCommand } from "./PlaytestCardMenu";
import { cardImage, displayedName, zoneLabels } from "./playtestCard";
import { cn, filterButtonClass, filterInputClass } from "./filterStyles";

type Dispatch = (action: PlaytestHistoryAction) => void;

export const TableContext = createContext({
  selected: new Set<string>(),
  toggle: (_id: string) => {},
  command: (_id: string, _command: PlaytestCardCommand) => {},
  menu: (_id: string, _x: number, _y: number) => {},
  layout: "grid",
  scale: 136,
  /** The table fills the screen. */
  full: false,
  dragged: null as string | null,
  over: null as PlaytestZone | null,
});

const cardWidth = (scale: number, full: boolean, compact: boolean) =>
  `min(${compact ? Math.min(112, scale) : scale}px, ${full ? "22vw, 17dvh" : "28vw"})`;

/** Marks an area cards can be dropped on, and lights it up while one is over it. */
function useDropZone(zone: PlaytestZone) {
  const { over } = useContext(TableContext);
  return { "data-playtest-zone": zone, className: over === zone ? "ring-2 ring-[var(--app-accent)]" : "" };
}

export function PlaytestCardPicture({ card }: { card: PlaytestCard }) {
  const image = cardImage(card);
  const [failed, setFailed] = useState(false);
  return image && !failed ? (
    <img
      src={image}
      alt=""
      className="aspect-[488/680] w-full rounded-md object-cover shadow-md shadow-black/30"
      draggable={false}
      decoding="async"
      width={244}
      height={340}
      onError={() => setFailed(true)}
    />
  ) : (
    <span className="flex aspect-[488/680] items-center justify-center rounded-md border border-[var(--app-border)] bg-[var(--app-control)] p-2 text-center text-xs">
      {displayedName(card)}
    </span>
  );
}

const clickVerb = (card: PlaytestCard, zone: PlaytestZone) =>
  zone === "battlefield" ? (card.tapped ? "Untap" : "Tap") : zone === "hand" || zone === "commandZone" ? "Play" : "View";

export function PlaytestCardView({
  card,
  zone,
  dispatch,
  compact = false,
  spot,
}: {
  card: PlaytestCard;
  zone: PlaytestZone;
  dispatch: (action: PlaytestHistoryAction) => void;
  compact?: boolean;
  /** Where the card is shown on the free table. */
  spot?: Spot;
}) {
  const table = useContext(TableContext);
  const name = displayedName(card);
  const free = zone === "battlefield" && table.layout === "free";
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
          x: (spot?.x ?? 0) + delta[0]!,
          y: (spot?.y ?? 0) + delta[1]!,
        });
      }}
      style={{
        width: free ? "100%" : cardWidth(table.scale, table.full, compact),
        // On the full table nothing scrolls under a card, so a finger can drag it straight away.
        touchAction: !table.full ? undefined : zone === "hand" ? "pan-x" : "none",
      }}
      className={cn(
        "group/card relative min-w-0 select-none rounded-md [-webkit-touch-callout:none]",
        table.selected.has(card.instanceId) && "ring-2 ring-cyan-400",
        table.dragged === card.instanceId && "opacity-30",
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
        <PlaytestCardPicture key={cardImage(card) ?? ""} card={card} />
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
        className={cn(
          "absolute right-0 top-0 flex h-7 min-w-7 items-center justify-center rounded bg-black/80 font-bold text-white opacity-0 focus:opacity-100 group-hover/card:opacity-100 [@media(hover:none)]:opacity-100",
          // Under the art line, so the name and cost of these smaller cards stay readable.
          table.full && "max-sm:top-1/3 max-sm:!min-h-0 max-sm:!h-6 max-sm:!min-w-6 max-sm:text-xs",
        )}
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

/** The free table. Places are shares of the board, so a saved game fits any screen. */
function FreeBoard({ cards, dispatch }: { cards: PlaytestCard[]; dispatch: Dispatch }) {
  const table = useContext(TableContext);
  const board = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 900, height: 600 });
  useEffect(() => {
    const element = board.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setSize({ width: element.clientWidth, height: element.clientHeight }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const width = Math.round(Math.min(table.scale, size.width * 0.24, size.height / 2.9));
  const height = cardHeight(width);
  const spots = boardSpots(cards, { ...size, card: width });
  return (
    <div ref={board} data-battlefield-board data-card-width={width}
      className={cn("relative mt-2 overflow-hidden rounded", table.full ? "min-h-0 flex-1" : "h-[600px] border border-[var(--app-border)]")}>
      {cards.map((card) => {
        const spot = spots.get(card.instanceId)!;
        return (
          <div key={card.instanceId} className="absolute hover:z-10 focus-within:z-10"
            style={{ width, left: `calc((100% - ${width}px) * ${spot.x / 100})`, top: `calc((100% - ${height}px) * ${spot.y / 100})` }}>
            <PlaytestCardView card={card} zone="battlefield" dispatch={dispatch} spot={spot} />
          </div>
        );
      })}
    </div>
  );
}

export function ZonePanel({ zone, cards, dispatch, children, className, compact = false }: {
  zone: PlaytestZone;
  cards: PlaytestCard[];
  dispatch: Dispatch;
  children?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  const table = useContext(TableContext);
  const drop = useDropZone(zone);
  const battlefield = zone === "battlefield";
  const free = battlefield && table.layout === "free";
  // On the full table the hand is one row, its cards overlapping when there are many.
  const row = table.full && zone === "hand";
  const shownCards = battlefield && table.layout === "grouped"
    ? [...cards].sort((a, b) => a.group.localeCompare(b.group))
    : battlefield
      // Lands sit in a row of their own, under everything else.
      ? [...cards].sort((a, b) => Number(isLand(a)) - Number(isLand(b)))
      : cards;
  const firstLand = battlefield && table.layout === "grid" ? shownCards.findIndex(isLand) : -1;
  const width = cardWidth(table.scale, table.full, compact);
  return (
    <section
      aria-label={zoneLabels[zone]}
      data-playtest-zone={zone}
      className={cn("app-panel min-w-0", table.full ? "p-1.5" : "p-2.5", battlefield && !table.full && "min-h-64",
        battlefield && table.full && (free ? "flex min-h-0 flex-col" : "min-h-0 overflow-y-auto"), drop.className, className)}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[var(--app-text)]">{zoneLabels[zone]}</h2>
        <span className="rounded-full border border-[var(--app-border)] bg-[var(--app-control)] px-2 py-0.5 text-[10px] text-[var(--app-muted)]">
          {cards.length}
        </span>
      </div>
      {children}
      {cards.length && free ? <FreeBoard cards={cards} dispatch={dispatch} /> : cards.length ? (
        <div
          className={cn("mt-2 flex min-w-0 items-start",
            row ? "overflow-x-auto pr-2" : "flex-wrap gap-2",
            zone === "hand" && !row && "flex-nowrap overflow-x-auto pb-1 sm:flex-wrap sm:justify-center sm:overflow-visible")}
        >
          {shownCards.map((card, index) => (
            <Fragment key={card.instanceId}>
              {index === firstLand && index > 0 && <div className="basis-full" />}
              <div
                className={row ? "relative hover:z-10 focus-within:z-10 first:ml-auto last:mr-auto" : "shrink-0"}
                style={row ? { flex: index === cards.length - 1 ? `0 0 ${width}` : `0 1 calc(${width} + 6px)`, minWidth: "4.5rem" } satisfies CSSProperties : undefined}
              >
                <PlaytestCardView card={card} zone={zone} dispatch={dispatch} compact={compact} />
              </div>
            </Fragment>
          ))}
        </div>
      ) : (
        <div {...(free ? { "data-battlefield-board": true, "data-card-width": Math.round(table.scale * 0.8) } : {})}
          className={cn("mt-2 flex min-h-20 items-center justify-center rounded border border-dashed border-[var(--app-border)] px-3 text-center text-xs text-[var(--app-muted)]", battlefield && table.full && "min-h-0 flex-1", row && "min-h-12")}>
          {battlefield ? "Click a card in your hand to play it, or drag it here." : "No cards."}
        </div>
      )}
    </section>
  );
}

/** One zone on the full table: its top card, a count, and a button that opens all of it. */
export function ZonePile({ zone, cards, dispatch, open, onOpen }: {
  zone: PlaytestZone; cards: PlaytestCard[]; dispatch: Dispatch; open: boolean; onOpen: () => void;
}) {
  const drop = useDropZone(zone);
  return (
    <section aria-label={zoneLabels[zone]} data-playtest-zone={zone} className={cn("app-panel flex min-w-0 flex-1 flex-col items-center p-1 sm:flex-none", drop.className)}>
      <button type="button" aria-expanded={open} onClick={onOpen} className="flex min-h-8 w-full min-w-0 items-center justify-center gap-1 text-xs max-sm:text-[10px] max-sm:tracking-tight text-[var(--app-link)]">
        <span className="truncate">{zone === "commandZone" ? "Command" : zoneLabels[zone]}</span> <span className="font-bold">{cards.length}</span>
      </button>
      <div className="w-[min(4.5rem,14vw)] sm:w-[min(6.5rem,8.5dvh)]">
        {zone === "library" ? (
          <button type="button" aria-label="Draw a card" disabled={!cards.length} onClick={() => dispatch({ type: "DRAW" })}
            className="flex aspect-[488/680] w-full items-center justify-center rounded-md border-2 border-cyan-950 bg-gradient-to-br from-cyan-950 to-stone-950 text-xs text-cyan-100 disabled:opacity-40">
            Draw
          </button>
        ) : cards.length ? (
          <div className="[&>article]:!w-full"><PlaytestCardView card={cards[0]!} zone={zone} dispatch={dispatch} compact /></div>
        ) : <div className="aspect-[488/680] w-full rounded-md border border-dashed border-[var(--app-border)]" />}
      </div>
    </section>
  );
}

export function LibrarySearch({ library, dispatch }: { library: PlaytestCard[]; dispatch: Dispatch }) {
  const [search, setSearch] = useState("");
  const searchResults = searchPlaytestLibrary(library, search);
  return (
    <>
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
    </>
  );
}

export function CommanderTax({ state, dispatch }: { state: PlaytestGameState; dispatch: Dispatch }) {
  return (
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
  );
}
