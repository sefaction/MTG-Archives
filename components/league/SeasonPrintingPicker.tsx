"use client";
import { useEffect, useState } from "react";

type Printing = {
  id: string;
  name: string;
  setCode: string;
  collectorNumber: string;
  lang: string | null;
};
export const printingLabel = (card: Printing) =>
  `${card.name} · ${card.setCode.toUpperCase()} #${card.collectorNumber} · ${card.lang ?? "EN"}`;
export function SeasonPrintingPicker({
  leagueId,
  onPick,
  initialQuery = "",
  name = "cardId",
}: {
  leagueId: string;
  initialQuery?: string;
  name?: string;
  onPick?: (printing: Printing) => void;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [focused, setFocused] = useState(false);
  const [cards, setCards] = useState<Printing[]>([]);
  const [selected, setSelected] = useState<Printing | null>(null);
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (!focused || selected || query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const result = await fetch(
          `/api/league/season-printings?${new URLSearchParams({ leagueId, q: query })}`,
          { signal: controller.signal },
        );
        if (!result.ok) throw new Error();
        const rows: Printing[] = await result.json();
        if (controller.signal.aborted) return;
        setCards(rows);
        setStatus(rows.length ? "" : "No matching printings in the catalog.");
      } catch {
        if (!controller.signal.aborted)
          setStatus("Catalog search unavailable.");
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, leagueId, selected, focused]);
  return (
    <div className="space-y-1">
      <label className="block">
        Find a printing
        <input
          className="block w-full"
          value={query}
          onFocus={() => setFocused(true)}
          placeholder="Card name | set | collector number"
          onChange={(e) => {
            setSelected(null);
            setCards([]);
            setStatus("");
            setQuery(e.target.value);
          }}
        />
      </label>
      {selected && <p>{printingLabel(selected)}</p>}
      <input type="hidden" name={name} value={selected?.id ?? ""} />
      {status && <p role="status">{status}</p>}
      {!!cards.length && (
        <ul className="max-h-52 space-y-1 overflow-auto rounded border p-2">
          {cards.map((card) => (
            <li key={card.id}>
              <button
                type="button"
                className="text-left underline"
                onClick={() => {
                  if (onPick) {
                    onPick(card);
                    setQuery("");
                  } else setSelected(card);
                  setCards([]);
                }}
              >
                {printingLabel(card)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type Entry = {
  cardId: string;
  quantity: number;
  finish: "NONFOIL" | "FOIL" | "ETCHED";
  label: string;
};
export function OpeningEntries({
  leagueId,
  initial,
}: {
  leagueId: string;
  initial: Entry[];
}) {
  const [rows, setRows] = useState(initial);
  return (
    <div className="space-y-2">
      <SeasonPrintingPicker
        leagueId={leagueId}
        onPick={(card) =>
          setRows([
            ...rows,
            {
              cardId: card.id,
              label: printingLabel(card),
              quantity: 1,
              finish: "NONFOIL",
            },
          ])
        }
      />
      {rows.map((row, index) => (
        <div key={index} className="flex flex-wrap items-center gap-2">
          <span>{row.label}</span>
          <label>
            Quantity{" "}
            <input
              type="number"
              min="1"
              max="999"
              className="w-20"
              required
              value={row.quantity}
              onChange={(e) =>
                setRows(
                  rows.map((r, i) =>
                    i === index
                      ? { ...r, quantity: Number(e.target.value) }
                      : r,
                  ),
                )
              }
            />
          </label>
          <label>
            Finish{" "}
            <select
              value={row.finish}
              onChange={(e) =>
                setRows(
                  rows.map((r, i) =>
                    i === index
                      ? { ...r, finish: e.target.value as Entry["finish"] }
                      : r,
                  ),
                )
              }
            >
              <option value="NONFOIL">Nonfoil</option>
              <option value="FOIL">Foil</option>
              <option value="ETCHED">Etched</option>
            </select>
          </label>
          <button
            type="button"
            onClick={() => setRows(rows.filter((_, i) => i !== index))}
          >
            Remove
          </button>
        </div>
      ))}
      <input
        type="hidden"
        name="entries"
        value={JSON.stringify(
          rows.map(({ cardId, finish, quantity }) => ({
            cardId,
            finish,
            quantity,
          })),
        )}
      />
    </div>
  );
}
