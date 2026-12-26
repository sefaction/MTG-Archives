"use client";

import { DeckSection } from "@prisma/client";
import { useRef, useState } from "react";
import { deckSectionLabel } from "@/lib/decks";
import type { DeckCardSearch } from "@/lib/deck-quick-add";
import { parseQuickAdd, type QuickAddition, type QuickAddOption } from "@/lib/deck-quick-add-rows";
import { CardNameSearch, cardSearchUrl, useCardSearch } from "./CardNameSearch";
import { cn, filterInputClass, filterPrimaryButtonClass, filterSelectClass } from "./filterStyles";

/** Type a card name, press Enter, repeat. */
export function DeckQuickAdd({ deckId, limits, sections, onAdd }: {
  deckId: string;
  /** Which cards fit the deck, or empty when any card does. */
  limits: string;
  sections: DeckSection[];
  onAdd: (addition: QuickAddition) => void;
}) {
  const [text, setText] = useState("");
  const [section, setSection] = useState<DeckSection>(DeckSection.MAINBOARD);
  // What the box holds now, for an Enter pressed before its matches arrived.
  const latest = useRef("");
  const [unclear, setUnclear] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const { quantity, name } = parseQuickAdd(text);
  const [fits, setFits] = useState(true);
  // "t:" is a filter still being typed.
  const url = name.length >= 2 && !/[:=<>]$/.test(name)
    ? cardSearchUrl("deckQuickAdd", name, new URLSearchParams({ deckId, section, ...(limits && fits ? { fits: "1" } : {}) })) : null;
  const search = useCardSearch<DeckCardSearch>(url);
  const filtered = Boolean(search.data?.filtered);
  const options = search.data?.options ?? [];

  function change(value: string) {
    latest.current = value;
    setUnclear("");
    setText(value);
  }
  function add(option: QuickAddOption) {
    // A filter stays, to add several of its cards.
    if (!filtered) change("");
    onAdd({ option, quantity, section });
    input.current?.focus();
  }
  async function submit() {
    if (options.length) return add(options[0]);
    if (!url || !search.loading) return;
    const asked = latest.current;
    const found: QuickAddOption[] = await fetch(url, { cache: "no-store" })
      .then(async (response) => (response.ok ? (await response.json()).options : [])).catch(() => []);
    if (latest.current !== asked) return;
    // Add it only if there is no doubt which card was meant.
    const exact = found.find((option) => option.name.toLowerCase() === name.toLowerCase()) ?? (found.length === 1 ? found[0] : null);
    if (exact) add(exact);
    else if (found.length) setUnclear("Choose a card from the list.");
  }

  return (
    <form
      aria-label="Quick add"
      className="app-panel p-3"
      // With nothing typed, Escape leaves the box so the card shortcuts work.
      onKeyDown={(event) => { if (event.key === "Escape" && !text) input.current?.blur(); }}
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div><div className="flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1 basis-full text-sm sm:basis-52">
          Add a card
          <CardNameSearch
            ref={input}
            value={text}
            onValue={change}
            options={options.map((option) => ({
              key: option.cardId,
              label: option.name,
              description: [option.outside ? "Does not fit this deck" : "", option.card.typeLine, option.owned ? `${option.owned} owned` : ""].filter(Boolean).join(" · "),
              item: option,
            }))}
            onPick={add}
            keepOpen={filtered}
            maxLength={200}
            placeholder="Type a name, or filters such as t:elf cmc<=3"
            className={cn(filterInputClass, "mt-1 w-full")}
          />
        </label>
        <label className="text-sm">
          To
          <select aria-label="Add to section" value={section} onChange={(event) => setSection(event.target.value as DeckSection)} className={cn(filterSelectClass, "mt-1 block")}>
            {sections.map((value) => <option key={value} value={value}>{deckSectionLabel(value)}</option>)}
          </select>
        </label>
        <button type="submit" className={filterPrimaryButtonClass} disabled={name.length < 2}>Add</button>
      </div></div>
      <div className="mt-2 flex flex-wrap items-start gap-x-6 gap-y-1 text-sm">
        {limits && <label className="flex min-h-6 items-center gap-2">
          <input type="checkbox" checked={fits} onChange={(event) => setFits(event.target.checked)} />
          Only cards that fit this deck <span className="text-[var(--app-muted)]">({limits})</span>
        </label>}
        <details>
          <summary className="min-h-6 cursor-pointer">Search tips</summary>
          <ul className="mt-1 space-y-1 text-[var(--app-muted)]">
            <li><code>4 Forest</code> adds four copies.</li>
            <li><code>t:elf cmc&lt;=3</code> finds Elves with mana value 3 or less.</li>
            <li><code>o:&quot;draw a card&quot; id:bg</code> finds rules text on cards that fit in black and green.</li>
            <li><code>c:g</code> color · <code>r:rare</code> rarity · <code>s:cmm</code> set · <code>pow&gt;=4</code> power · <code>kw:flying</code> keyword · <code>usd&lt;1</code> price</li>
            <li>Put <code>-</code> in front of a filter to leave those cards out. Put <code>or</code> between two filters to match either one.</li>
          </ul>
        </details>
      </div>
      {search.error ? <p role="alert" className="mt-2 text-sm text-red-300">{search.error}</p> : null}
      <p role="status" className="mt-1 text-sm text-[var(--app-muted)] empty:hidden">
        {unclear || search.data?.error || (search.data?.hidden ? "Matching cards do not fit this deck. Untick “Only cards that fit this deck” to see them."
          : search.data?.more ? `Showing the first ${options.length} cards. Add a filter to narrow them down.`
          : search.data && !options.length ? (filtered ? "No cards match these filters." : `No card called “${name}” can be added here. Try Add exact printing.`) : "")}
      </p>
    </form>
  );
}
