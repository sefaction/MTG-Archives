"use client";

import { cardImageSrc } from "@/lib/card-image-url";
import { useState } from "react";
import { cardsToBottom, type PlaytestGameState, type PlaytestHistoryAction } from "@/lib/playtest";
import { cardImage, displayedName } from "./playtestCard";
import { cn, filterButtonClass, filterPrimaryButtonClass } from "./filterStyles";

/** Keep or mulligan, before the first turn. Remount it for each new hand. */
export function PlaytestOpeningHand({ state, dispatch }: {
  state: PlaytestGameState; dispatch: (action: PlaytestHistoryAction) => void;
}) {
  const [bottom, setBottom] = useState<string[]>([]);
  const hand = state.zones.hand;
  const needed = Math.min(cardsToBottom(state.opening), hand.length);
  const next = cardsToBottom(state.opening && { ...state.opening, mulligans: state.opening.mulligans + 1 });
  const left = needed - bottom.length;
  return (
    <section aria-label="Opening hand" className="app-panel p-3 text-center">
      <h2 className="text-lg font-semibold">Opening hand</h2>
      <p role="status" className="text-sm text-[var(--app-muted)]">
        {!needed ? "Keep these cards, or mulligan for a new hand."
          : left > 0 ? `Choose ${left} ${left === 1 ? "card" : "cards"} to put on the bottom of your library, or mulligan again.`
          : "Ready to keep."}
      </p>
      <div className="my-3 flex flex-wrap justify-center gap-2">
        {hand.map((card) => {
          const at = bottom.indexOf(card.instanceId);
          const image = cardImage(card);
          const picture = image
            ? <img src={cardImageSrc(image)} alt={displayedName(card)} width={244} height={340} draggable={false} className="aspect-[488/680] w-full rounded-md object-cover" />
            : <span className="flex aspect-[488/680] items-center justify-center rounded-md border border-[var(--app-border)] p-2 text-xs">{displayedName(card)}</span>;
          return needed ? (
            <button key={card.instanceId} type="button" aria-pressed={at >= 0} disabled={at < 0 && !left}
              className={cn("relative w-[min(10rem,29vw)] rounded-md", at >= 0 && "opacity-50 ring-2 ring-amber-300")}
              onClick={() => setBottom(at >= 0 ? bottom.filter((id) => id !== card.instanceId) : [...bottom, card.instanceId])}>
              {picture}
              {at >= 0 && <span className="absolute inset-x-0 bottom-2 bg-black/80 text-xs text-white">Bottom</span>}
            </button>
          ) : <div key={card.instanceId} className="w-[min(10rem,29vw)]">{picture}</div>;
        })}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className={filterPrimaryButtonClass} disabled={left > 0} onClick={() => dispatch({ type: "KEEP_HAND", bottom })}>
          Keep {hand.length - needed} <kbd className="ml-1 text-xs">K</kbd>
        </button>
        <button type="button" className={filterButtonClass} disabled={next > hand.length} onClick={() => dispatch({ type: "MULLIGAN" })}>
          Mulligan{next ? ` to ${hand.length - next}` : " (free)"} <kbd className="ml-1 text-xs">M</kbd>
        </button>
      </div>
    </section>
  );
}
