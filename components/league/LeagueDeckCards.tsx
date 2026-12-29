"use client";

import { cardImageSrc } from "@/lib/card-image-url";
import { useMemo, useOptimistic, useState, useTransition } from "react";
import { addLeagueDeckCard } from "@/app/decks/actions";
import { CardLink } from "@/components/CardLink";
import { ManaCost } from "@/components/mtg/ManaCost";
import { cn, filterButtonClass, filterInputClass, filterPrimaryButtonClass, filterSelectClass } from "@/components/filterStyles";
import type { LeagueDeckCard, LeagueDeckLand } from "@/lib/league-deck-cards";

const colorNames = { W: "White", U: "Blue", B: "Black", R: "Red", G: "Green" } as const;
const types = ["Creature", "Planeswalker", "Artifact", "Enchantment", "Instant", "Sorcery", "Land", "Battle"];

/** Pick deck cards straight from the player's own League cards. */
export function LeagueDeckCards({ deckId, cards, lands, commanderColors, title, startOpen }: {
  deckId: string;
  cards: LeagueDeckCard[];
  lands: LeagueDeckLand[];
  /** Color identity of the chosen commander, or null before one is chosen. */
  commanderColors: string[] | null;
  title: string;
  startOpen: boolean;
}) {
  // Read once, so the list stays open while the first cards go in.
  const [open] = useState(startOpen);
  const [query, setQuery] = useState("");
  const [color, setColor] = useState<string | null>(null);
  const [type, setType] = useState("");
  const [hideUsed, setHideUsed] = useState(true);
  const [landCount, setLandCount] = useState(1);
  const [error, setError] = useState("");
  const [, start] = useTransition();
  // Counts go up on the tap; the saved deck replaces them when the page updates.
  const [adding, addOptimistic] = useOptimistic<Record<string, number>, { name: string; quantity: number }>(
    {}, (current, added) => ({ ...current, [added.name]: (current[added.name] ?? 0) + added.quantity }),
  );
  const inDeck = (row: { name: string; inDeck: number }) => row.inDeck + (adding[row.name] ?? 0);
  function add(cardId: string, name: string, quantity: number, commander = false) {
    setError("");
    start(async () => {
      addOptimistic({ name, quantity });
      try {
        const result = await addLeagueDeckCard({ deckId, cardId, quantity, commander });
        if (result.error) setError(`${name}: ${result.error}`);
      } catch {
        setError(`${name} may not have been added. Refresh to check.`);
      }
    });
  }
  // Until a color is picked, follow the commander.
  const colorChoice = commanderColors ? color ?? "commander" : color === "commander" ? "" : color ?? "";
  const matching = useMemo(() => {
    const text = query.trim().toLowerCase();
    return cards.filter((card) =>
      (!text || card.name.toLowerCase().includes(text) || card.typeLine.toLowerCase().includes(text)) &&
      (!type || card.typeLine.includes(type)) &&
      (!colorChoice ||
        (colorChoice === "commander" ? card.colors.every((c) => commanderColors?.includes(c))
          : colorChoice === "none" ? !card.colors.length : card.colors.includes(colorChoice))));
  }, [cards, query, type, colorChoice, commanderColors]);
  const shown = matching.filter((card) => !hideUsed || !inDeck(card));
  return (
    <details className="app-panel p-3" open={open}>
      <summary className="cursor-pointer font-semibold">{title} ({cards.length})</summary>
      <div className="mt-3 space-y-3">
        {!!lands.length && (
          <fieldset className="flex flex-wrap items-end gap-2">
            <legend className="mb-1 text-sm">Add basic lands</legend>
            <label className="text-sm">
              How many{" "}
              <input type="number" min={1} max={99} value={landCount} className={cn(filterInputClass, "w-20")}
                onChange={(event) => setLandCount(Math.min(99, Math.max(1, Math.trunc(Number(event.target.value)) || 1)))} />
            </label>
            {lands.map((land) => (
              <button key={land.name} type="button" className={filterButtonClass} aria-label={`Add ${landCount} ${land.name}`}
                onClick={() => add(land.cardId, land.name, landCount)}>
                {land.name} ({inDeck(land)})
              </button>
            ))}
          </fieldset>
        )}
        <div className="flex flex-wrap items-end gap-3">
          <label className="w-full text-sm sm:w-auto sm:flex-1">
            Find one of my cards
            <input type="search" value={query} maxLength={200} placeholder="Name or type" onChange={(event) => setQuery(event.target.value)}
              className={cn(filterInputClass, "mt-1 w-full")} />
          </label>
          <label className="text-sm">
            Color
            <select value={colorChoice} onChange={(event) => setColor(event.target.value)} className={cn(filterSelectClass, "mt-1 block")}>
              <option value="">Any color</option>
              {commanderColors && <option value="commander">Fits my commander</option>}
              {Object.entries(colorNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              <option value="none">Colorless</option>
            </select>
          </label>
          <label className="text-sm">
            Type
            <select value={type} onChange={(event) => setType(event.target.value)} className={cn(filterSelectClass, "mt-1 block")}>
              <option value="">Any type</option>
              {types.map((value) => <option key={value}>{value}</option>)}
            </select>
          </label>
          <label className="flex min-h-9 items-center gap-2 text-sm">
            <input type="checkbox" checked={hideUsed} onChange={(event) => setHideUsed(event.target.checked)} />
            Hide cards already in this deck
          </label>
        </div>
        <p className="text-sm text-[var(--app-muted)]" role="status">{shown.length} of {cards.length} cards</p>
        {error && <p role="alert" className="rounded border border-red-700 p-2">{error}</p>}
        <ul className="max-h-[28rem] divide-y divide-[var(--app-border)] overflow-auto" aria-label={title}>
          {shown.map((card) => {
            const used = inDeck(card);
            const canLead = !commanderColors && /\bLegendary\b.*\bCreature\b/.test(card.typeLine);
            return (
              <li key={card.name} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                {card.imageUri && <img src={cardImageSrc(card.imageUri)} alt="" loading="lazy" className="h-14 w-10 shrink-0 rounded object-cover" />}
                <span className="min-w-0 flex-1 basis-40">
                  <span className="flex flex-wrap items-center gap-2"><CardLink name={card.name} cardId={card.cardId} /> <ManaCost value={card.manaCost} /></span>
                  <span className="block text-xs text-[var(--app-muted)]">
                    {card.typeLine}{card.owned > 1 && ` · ${card.owned} copies`}
                  </span>
                </span>
                {used ? <span className="text-sm">In deck{used > 1 ? ` (${used})` : ""}</span> : <span className="flex gap-2">
                  {canLead && <button type="button" className={filterButtonClass} aria-label={`Use ${card.name} as commander`}
                    onClick={() => add(card.cardId, card.name, 1, true)}>Commander</button>}
                  <button type="button" className={filterPrimaryButtonClass} aria-label={`Add ${card.name}`}
                    onClick={() => add(card.cardId, card.name, 1)}>Add</button>
                </span>}
              </li>
            );
          })}
        </ul>
        {!cards.length ? <p>No League cards yet. Cards appear here after their packs are added.</p>
          : !shown.length && <p>No cards match. Clear a filter{hideUsed ? " or show cards already in the deck" : ""}.</p>}
      </div>
    </details>
  );
}
