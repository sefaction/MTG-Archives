import type { DeckOverviewData } from "@/lib/deck-overview";
import { formatMoney } from "@/lib/format-money";
import { ManaCost } from "./mtg/ManaCost";

const decimal = (value: number | null) => (value === null ? "—" : value.toFixed(2));

/** Curve, colors, types, rules and tokens, under the cards. */
export function DeckOverview({ data, deckId }: { data: DeckOverviewData; deckId: string }) {
  const { curve, colors, types, rules, tokens } = data;
  const tallest = Math.max(1, ...curve.buckets.map((bucket) => bucket.totalQuantity));
  return (
    <section id="deck-stats" aria-label="Deck stats" className="grid scroll-mt-4 gap-3 md:grid-cols-2 xl:grid-cols-4">
      <div className="app-panel p-3 md:col-span-2">
        <h2 className="text-sm font-semibold">Mana curve</h2>
        <p className="text-xs text-[var(--app-muted)]">
          Average {decimal(curve.averageWithoutLands)} without lands · {decimal(curve.averageWithLands)} with lands · {curve.landQuantity} lands
        </p>
        <ol className="mt-3 flex h-36 items-end gap-2">
          {curve.buckets.map((bucket) => (
            <li key={bucket.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end text-xs"
              aria-label={`${bucket.label} mana: ${bucket.permanentQuantity} permanents, ${bucket.spellQuantity} spells`}>
              <span aria-hidden="true">{bucket.totalQuantity || ""}</span>
              <span aria-hidden="true" className="w-full rounded-t bg-amber-300" style={{ height: `${(bucket.spellQuantity / tallest) * 75}%` }} />
              <span aria-hidden="true" className="w-full bg-emerald-400" style={{ height: `${(bucket.permanentQuantity / tallest) * 75}%` }} />
              <span aria-hidden="true" className="mt-1 text-[var(--app-muted)]">{bucket.label}</span>
            </li>
          ))}
        </ol>
        <p className="mt-2 flex flex-wrap gap-4 text-xs text-[var(--app-muted)]">
          <span><span aria-hidden="true" className="mr-1 inline-block h-2 w-2 bg-emerald-400" />Permanents</span>
          <span><span aria-hidden="true" className="mr-1 inline-block h-2 w-2 bg-amber-300" />Instants and sorceries</span>
          <a href={`/decks/${deckId}/analysis`} className="underline">Full analysis</a>
        </p>
      </div>
      <div className="app-panel p-3">
        <h2 className="text-sm font-semibold">Colors</h2>
        {colors.length ? (
          <table className="mt-2 w-full text-sm">
            <thead className="text-left text-xs text-[var(--app-muted)]"><tr><th>Color</th><th className="text-right">In costs</th><th className="text-right">Lands making it</th></tr></thead>
            <tbody>{colors.map((color) => (
              <tr key={color.color}><td className="py-1"><ManaCost value={`{${color.color}}`} /></td>
                <td className="text-right">{Math.round(color.demandPercent)}%</td><td className="text-right">{color.sourceCount}</td></tr>
            ))}</tbody>
          </table>
        ) : <p className="mt-2 text-sm text-[var(--app-muted)]">No colored costs yet.</p>}
      </div>
      <div className="app-panel p-3">
        <h2 className="text-sm font-semibold">Card types and price</h2>
        <table className="mt-2 w-full text-sm">
          <tbody>
            {types.map((row) => <tr key={row.type}><td>{row.type}</td><td className="text-right">{row.count}</td><td className="text-right">{formatMoney(row.price)}</td></tr>)}
            <tr className="border-t border-[var(--app-border)] font-semibold"><td>Total</td>
              <td className="text-right">{types.reduce((total, row) => total + row.count, 0)}</td>
              <td className="text-right">{formatMoney(types.reduce((total, row) => total + row.price, 0))}</td></tr>
          </tbody>
        </table>
        {data.unpriced > 0 && <p className="mt-1 text-xs text-[var(--app-muted)]">{data.unpriced} cards have no price.</p>}
      </div>
      {rules && (
        <div className="app-panel p-3 md:col-span-2">
          <h2 className="text-sm font-semibold">{rules.label} rules</h2>
          {rules.problems.length ? (
            <ul className="mt-2 list-inside list-disc text-sm">
              {rules.problems.slice(0, 8).map((problem) => <li key={problem}>{problem}</li>)}
              {rules.problems.length > 8 && <li>And {rules.problems.length - 8} more.</li>}
            </ul>
          ) : <p className="mt-2 text-sm">No problems found.</p>}
          {rules.unchecked > 0 && <p className="mt-1 text-xs text-[var(--app-muted)]">{rules.unchecked} cards could not be fully checked.</p>}
        </div>
      )}
      {tokens.length > 0 && (
        <div className="app-panel p-3 md:col-span-2">
          <h2 className="text-sm font-semibold">Tokens this deck makes ({tokens.length})</h2>
          <ul className="mt-2 flex flex-wrap gap-2 text-sm">
            {tokens.map((token) => (
              <li key={`${token.name}|${token.type}`} title={`${token.type} · from ${token.makers.join(", ")}`}
                className="rounded border border-[var(--app-border)] px-2 py-1">{token.name}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
