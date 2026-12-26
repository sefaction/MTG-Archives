"use client";

import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import type { CardDrawerTarget } from "@/lib/card-drawer-row";
import type { InventoryRow } from "./InventoryBrowser";
import { CardDetailDrawer } from "./CardDetailDrawer";
import { filterButtonClass } from "./filterStyles";

type DetailsProps = { row: InventoryRow; onClose: () => void; subtitle?: ReactNode; actions?: ReactNode;
  context?: ReactNode; bare?: boolean; headless?: boolean; personalDetails?: boolean };
// Inventory's drawer body is large: load it once, when someone first opens a card.
let detailsModule: Promise<ComponentType<DetailsProps>> | undefined;
const loadDetails = () => detailsModule ??= import("./InventoryBrowser").then(module => module.InventoryCardDetails);

type DrawerExtras = {
  /** One line under the card name: why the card is shown on this page. */
  subtitle?: ReactNode;
  /** This page's own actions, shown beside Close. */
  actions?: ReactNode;
  /** This page's own details, shown in place of the Inventory block. */
  context?: ReactNode;
  /** Full-width sections under the card: this page's own forms and lists. Shown at once, while the card loads. */
  below?: ReactNode;
};

/**
 * The one card drawer (#1437). Pass a loaded `row` when the page already has
 * Inventory's card data, otherwise a `target` and the drawer loads it.
 */
export function CardDrawer({ row, target, onClose, personal, below, header, showCard = true, ...extras }: DrawerExtras & {
  row?: InventoryRow; target?: CardDrawerTarget; onClose: () => void;
  /** Hide the viewer's own collection details (league pools). */
  personal?: boolean;
  /** The page's own top of the drawer, with its own title and Close, in place of the usual one. */
  header?: ReactNode;
  /** False keeps the card loaded but hidden, for a page whose header has tabs. */
  showCard?: boolean;
}) {
  const query = target ? new URLSearchParams(Object.entries({
    name: target.name, cardId: target.cardId ?? "", scryfallId: target.scryfallId ?? "", oracleId: target.oracleId ?? "",
    setCode: target.setCode ?? "", collectorNumber: target.collectorNumber ?? "", finish: target.finish ?? "",
  }).filter(([, value]) => value)).toString() : "";
  const [loaded, setLoaded] = useState<{ query: string; row?: InventoryRow; personal?: boolean }>();
  const [attempt, setAttempt] = useState(0);
  const [Details, setDetails] = useState<ComponentType<DetailsProps>>();
  useEffect(() => { void loadDetails().then(component => setDetails(() => component)); }, []);
  useEffect(() => {
    if (row || !query) return;
    const controller = new AbortController();
    fetch("/api/cards/drawer?" + query, { signal: controller.signal })
      .then(response => response.ok ? response.json() : Promise.reject())
      .then((data: { row: InventoryRow; personal: boolean }) => setLoaded({ query, row: data.row, personal: data.personal }))
      .catch(() => { if (!controller.signal.aborted) setLoaded({ query }); });
    return () => controller.abort();
  }, [row, query, attempt]);
  const shown = row ?? (loaded?.query === query ? loaded.row : undefined);
  const name = shown?.cardName ?? target?.name ?? "Card";
  // One drawer for the whole time it is open, so `below` keeps its state when the card arrives.
  return <CardDetailDrawer label={name} onClose={onClose} className="inventory-card-detail">
    {header}
    <div hidden={!showCard} className={header ? "mt-4" : undefined}>
    {shown && Details ? <Details row={shown} onClose={onClose} bare headless={Boolean(header)}
      personalDetails={personal ?? (row ? true : loaded?.personal ?? true)} {...extras} /> : <>
      {header ? null : <div className="mb-4 flex items-start justify-between gap-3">
        <h2 className="min-w-0 break-words text-xl font-bold">{name}</h2>
        <div className="flex flex-wrap justify-end gap-2">
          {extras.actions}
          <button type="button" className={filterButtonClass} onClick={onClose}>Close</button>
        </div>
      </div>}
      {loaded?.query === query && !shown
        ? <p role="alert">Could not load this card. <button type="button" className="underline" onClick={() => { setLoaded(undefined); setAttempt(n => n + 1); }}>Retry</button></p>
        : <p role="status">Loading card details…</p>}
    </>}
    </div>
    {below ? <div className="mt-4 space-y-4 text-sm">{below}</div> : null}
  </CardDetailDrawer>;
}

/**
 * A card name that opens the shared drawer. Use it wherever a card is shown;
 * clicking a card should always open its details.
 */
export function CardLink({ name, cardId, scryfallId, oracleId, setCode, collectorNumber, finish, row, children,
  className = "card-link", "aria-label": label, ...extras }: DrawerExtras & Partial<CardDrawerTarget> & {
  name: string; row?: InventoryRow; children?: ReactNode; className?: string; "aria-label"?: string;
}) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className={className} onClick={() => setOpen(true)} aria-haspopup="dialog"
      aria-label={label}>{children ?? name}</button>
    {open && <CardDrawer row={row} target={{ name, cardId, scryfallId, oracleId, setCode, collectorNumber, finish }} onClose={() => setOpen(false)} {...extras} />}
  </>;
}

/**
 * A page's own facts about the card (a trade line, a wish), in the drawer's
 * block style. Empty values are left out.
 */
export function CardDrawerFacts({ title, facts, note, children }: {
  title: string; facts: [label: string, value: ReactNode][]; note?: ReactNode; children?: ReactNode;
}) {
  const shown = facts.filter(([, value]) => value !== undefined && value !== null && value !== "");
  return <section className="rounded border border-[var(--app-border)] bg-[var(--app-surface)]">
    <div className="border-b border-[var(--app-border)] bg-[var(--app-surface-2)] px-3 py-2 text-xs font-semibold uppercase">{title}</div>
    <div className="space-y-3 p-3">
      {shown.length ? <dl className="grid grid-cols-2 gap-3">
        {shown.map(([label, value]) => <div key={label}><dt className="text-xs uppercase app-muted">{label}</dt><dd>{value}</dd></div>)}
      </dl> : null}
      {note ? <p className="app-muted">{note}</p> : null}
      {children}
    </div>
  </section>;
}
