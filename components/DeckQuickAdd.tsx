"use client";

import { DeckSection } from "@prisma/client";
import { useRef, useState } from "react";
import { deckSectionLabel } from "@/lib/decks";
import { parseQuickAdd, type QuickAddition, type QuickAddOption } from "@/lib/deck-quick-add-rows";
import { CardNameSearch, cardSearchUrl, useCardSearch } from "./CardNameSearch";
import { cn, filterInputClass, filterPrimaryButtonClass, filterSelectClass } from "./filterStyles";

/** Type a card name, press Enter, repeat. */
export function DeckQuickAdd({ deckId, sections, onAdd }: {
  deckId: string;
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
  const url = name.length >= 2 ? cardSearchUrl("deckQuickAdd", name, new URLSearchParams({ deckId })) : null;
  const search = useCardSearch<{ options: QuickAddOption[] }>(url);
  const options = search.data?.options ?? [];

  function change(value: string) {
    latest.current = value;
    setUnclear("");
    setText(value);
  }
  function add(option: QuickAddOption) {
    change("");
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
              description: [option.card.typeLine, option.owned ? `${option.owned} owned` : ""].filter(Boolean).join(" · "),
              item: option,
            }))}
            onPick={add}
            maxLength={200}
            placeholder="Type a name and press Enter. 4 Forest adds four."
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
      {search.error ? <p role="alert" className="mt-2 text-sm text-red-300">{search.error}</p> : null}
      <p role="status" className="mt-1 text-sm text-[var(--app-muted)] empty:hidden">
        {unclear || (search.data && !options.length ? `No card called “${name}” can be added here. Try Add exact printing.` : "")}
      </p>
    </form>
  );
}
