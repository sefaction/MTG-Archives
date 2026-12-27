"use client";

import { useState, useTransition } from "react";
import { switchMainVersion, wishForVersionCards } from "@/app/decks/version-actions";
import type { ComparedCard, VersionSwitch } from "@/lib/deck-version-switch";
import { formatMoney } from "@/lib/format-money";
import type { StorageLocation } from "@/lib/storage-sections";
import { CardLink } from "./CardLink";
import { DeckStorageDestination } from "./DeckStorageDestination";
import { DeckWorkspaceDialog } from "./DeckWorkspaceDialog";
import { cn, filterButtonClass, filterPrimaryButtonClass } from "./filterStyles";

const count = (rows: { quantity: number }[]) => rows.reduce((sum, row) => sum + row.quantity, 0);
const cards = (quantity: number) => `${quantity} ${quantity === 1 ? "card" : "cards"}`;
const line = "flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-[var(--app-border)] py-2 text-sm";
const muted = "text-xs text-[var(--app-muted)]";

/** What a version changes, and the way to make it the Main list. */
export function DeckVersionCompare({ plan, locations, blocked, startSwitch, canWish }: {
  plan: VersionSwitch; locations: StorageLocation[]; blocked: string; startSwitch: boolean; canWish: boolean;
}) {
  const [switching, setSwitching] = useState(startSwitch && !blocked && !plan.sameList);
  const [wish, setWish] = useState<{ error?: string; added?: number }>({});
  const [busy, start] = useTransition();
  const { main, version } = plan.totals;
  const added = count(plan.added), missing = plan.added.reduce((sum, card) => sum + card.missing, 0);
  const signed = (value: number, text: string) => value > 0 ? `+${text}` : value < 0 ? `−${text}` : "No change";
  const price = main.price !== null && version.price !== null ? version.price - main.price : null;
  const mana = main.average !== null && version.average !== null ? Number(version.average.toFixed(2)) - Number(main.average.toFixed(2)) : null;
  const facts: [string, string, string, string][] = [
    ["Cards", String(main.cards), String(version.cards), signed(version.cards - main.cards, String(Math.abs(version.cards - main.cards)))],
    ["Price", formatMoney(main.price), formatMoney(version.price), price === null ? "—" : signed(Math.round(price * 100), formatMoney(Math.abs(price)))],
    ["Average mana value, without lands", main.average?.toFixed(2) ?? "—", version.average?.toFixed(2) ?? "—", mana === null ? "—" : signed(Math.round(mana * 100), Math.abs(mana).toFixed(2))],
    ["Lands", String(main.lands), String(version.lands), signed(version.lands - main.lands, String(Math.abs(version.lands - main.lands)))],
  ];
  const labels = (main.curve.length > version.curve.length ? main : version).curve.map((bucket) => bucket.label);
  const at = (list: typeof main, label: string) => list.curve.find((bucket) => bucket.label === label)?.count ?? 0;
  const tallest = Math.max(1, ...[...main.curve, ...version.curve].map((bucket) => bucket.count));
  return <>
    <section className="app-panel flex flex-wrap items-center justify-between gap-3 p-3">
      <p className="text-sm">{plan.sameList ? "This version is the same as Main." : !plan.added.length && !plan.cut.length
        ? "Same cards as Main. Only sections, printings, notes or tags differ."
        : `${cards(added)} added and ${count(plan.cut)} cut compared with Main.`}
        {blocked && <span className="mt-1 block text-amber-200">{blocked}</span>}</p>
      {!plan.sameList && <button type="button" disabled={Boolean(blocked)} className={filterPrimaryButtonClass} onClick={() => setSwitching(true)}>Make this the Main…</button>}
    </section>
    <div className="grid gap-3 lg:grid-cols-2">
      <CardList title="Added" rows={plan.added} empty="No cards added.">
        {added > 0 && <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-sm">
          <p>You own {added - missing} of {added} added</p>
          {canWish && missing > 0 && <button type="button" disabled={busy || wish.added !== undefined} className={filterButtonClass}
            onClick={() => start(async () => setWish(await wishForVersionCards({ id: plan.versionId })))}>
            {busy ? "Adding…" : `Add ${missing === 1 ? "the missing card" : `${missing} missing cards`} to Wishlist`}</button>}
          {wish.added !== undefined && <p role="status">On your Wishlist now.</p>}
          {wish.error && <p role="alert" className="text-red-300">{wish.error}</p>}
        </div>}
      </CardList>
      <CardList title="Cut" rows={plan.cut} empty="No cards cut." />
      <section className="app-panel p-3">
        <h2 className="font-semibold">Totals</h2>
        <table className="mt-2 w-full text-sm">
          <thead className={cn(muted, "text-left")}><tr><td /><th scope="col">Main</th><th scope="col">{plan.versionName}</th><th scope="col">Change</th></tr></thead>
          <tbody>{facts.map(([label, before, after, change]) => <tr key={label} className="border-t border-[var(--app-border)]">
            <th scope="row" className="py-1.5 pr-3 text-left font-normal">{label}</th><td>{before}</td><td>{after}</td><td>{change}</td></tr>)}</tbody>
        </table>
      </section>
      <section className="app-panel p-3">
        <h2 className="font-semibold">Mana curve</h2>
        <ol className="mt-3 flex h-36 items-end gap-3">{labels.map((label) => (
          <li key={label} className="flex h-full min-w-0 flex-1 flex-col justify-end text-center text-xs"
            aria-label={`${label} mana: ${at(main, label)} in Main, ${at(version, label)} in ${plan.versionName}`}>
            <span aria-hidden="true" className="flex h-full items-end gap-1">
              {[main, version].map((list, index) => <span key={index} className="flex h-full flex-1 flex-col justify-end">
                <span>{at(list, label) || ""}</span>
                <span className={cn("rounded-t", index ? "bg-amber-300" : "bg-slate-400")} style={{ height: `${(at(list, label) / tallest) * 80}%` }} />
              </span>)}
            </span>
            <span aria-hidden="true" className="mt-1 text-[var(--app-muted)]">{label}</span>
          </li>))}</ol>
        <p className={cn(muted, "mt-2 flex flex-wrap gap-4")}>
          <span><span aria-hidden="true" className="mr-1 inline-block h-2 w-2 bg-slate-400" />Main</span>
          <span><span aria-hidden="true" className="mr-1 inline-block h-2 w-2 bg-amber-300" />{plan.versionName}</span></p>
      </section>
    </div>
    {switching && <MainSwitch plan={plan} locations={locations} onClose={() => setSwitching(false)} />}
  </>;
}

function CardList({ title, rows, empty, children }: { title: string; rows: ComparedCard[]; empty: string; children?: React.ReactNode }) {
  return (
    <section className="app-panel p-3" aria-label={title}>
      <h2 className="mb-2 font-semibold">{title}{rows.length > 0 && ` (${count(rows)})`}</h2>
      {rows.length ? <ul>{rows.map((row) => <li key={row.key} className={line}>
        <span className="min-w-0">{row.quantity > 1 && `${row.quantity} `}<CardLink name={row.name} cardId={row.cardId ?? undefined} setCode={row.setCode ?? undefined} collectorNumber={row.collectorNumber ?? undefined} /></span>
        <span className={cn("text-xs", row.missing ? "text-amber-200" : "text-[var(--app-muted)]")}>{row.note}</span></li>)}</ul>
        : <p className={muted}>{empty}</p>}
      {children}
    </section>
  );
}

type Place = { locationId: string; section: string };
const nowhere: Place = { locationId: "", section: "" };

function MainSwitch({ plan, locations, onClose }: { plan: VersionSwitch; locations: StorageLocation[]; onClose: () => void }) {
  const [day] = useState(() => new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }));
  const [everything, setEverything] = useState<Place>(nowhere);
  const [own, setOwn] = useState<Record<string, Place>>({});
  const [ticked, setTicked] = useState(() => new Set(plan.putIn.map((copy) => copy.key)));
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const placeOf = (id: string) => own[id]?.locationId ? own[id] : everything;
  const label = (place: Place) => [locations.find((location) => location.id === place.locationId)?.name, place.section].filter(Boolean).join(" / ");
  const unticked = plan.putIn.filter((copy) => !ticked.has(copy.key));
  const needs = [
    ...plan.stays.map((copy) => ({ name: copy.name, quantity: copy.quantity, note: `Stays in ${copy.place}` })),
    ...unticked.map((copy) => ({ name: copy.name, quantity: copy.quantity, note: `Stays in ${copy.from}` })),
    ...plan.added.filter((card) => card.missing > 0).map((card) => ({ name: card.name, quantity: card.missing, note: "Not owned" })),
  ];
  const submit = () => {
    const homeless = plan.takeOut.filter((copy) => !placeOf(copy.id).locationId).map((copy) => copy.name);
    if (homeless.length) {
      const names = homeless.length > 4 ? `${homeless.slice(0, 3).join(", ")} and ${homeless.length - 3} more` : homeless.length > 1 ? `${homeless.slice(0, -1).join(", ")} and ${homeless.at(-1)}` : homeless[0];
      setError(`Choose where ${names} should go first.`);
      return;
    }
    setError("");
    start(async () => setError((await switchMainVersion({ id: plan.versionId, choices: {
      revision: plan.revision, day, putIn: [...ticked], takeOut: Object.fromEntries(plan.takeOut.map((copy) => [copy.id, placeOf(copy.id)])),
    } }))?.error ?? ""));
  };
  return (
    <DeckWorkspaceDialog workspace title={`Make “${plan.versionName}” the Main`} onClose={onClose} dismissible={!busy}>
      <div className="space-y-5 text-sm">
        <p>Main gets this version’s list. {plan.alreadyKeptAs ? `The current Main is already kept as “${plan.alreadyKeptAs}”.`
          : `The current Main is kept as a version named “Main before ${day}”.`} {plan.isLeague ? "No real cards move." : "Real cards move only as shown here."}</p>

        {plan.takeOut.length > 0 && <section aria-label="Take out of the deck box">
          <h3 className="text-base font-semibold">Take out of the deck box ({count(plan.takeOut)})</h3>
          <p className={cn(muted, "mb-2")}>These are not in the new list. Choose one place for all of them, or a place of its own for any card.</p>
          <DeckStorageDestination locations={locations} incomingQuantity={count(plan.takeOut)} required={false} locationId={everything.locationId} sectionName={everything.section}
            onLocationChange={(locationId) => { setError(""); setEverything({ locationId, section: "" }); }} onSectionChange={(section) => setEverything((place) => ({ ...place, section }))} />
          <ul className="mt-2">{plan.takeOut.map((copy) => <li key={copy.id} className="border-t border-[var(--app-border)] py-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{copy.quantity > 1 && `${copy.quantity} `}{copy.name} <span className={muted}>{copy.printing}</span></span>
              <span className="flex items-center gap-3">
                <span className={placeOf(copy.id).locationId ? "" : "text-amber-200"}>{placeOf(copy.id).locationId ? `To ${label(placeOf(copy.id))}` : "Choose a place"}</span>
                <button type="button" className={filterButtonClass} aria-expanded={Boolean(own[copy.id])} aria-label={own[copy.id] ? `Send ${copy.name} with the others` : `Choose another place for ${copy.name}`}
                  onClick={() => setOwn((places) => { const next = { ...places }; if (next[copy.id]) delete next[copy.id]; else next[copy.id] = nowhere; return next; })}>
                  {own[copy.id] ? "With the others" : "Another place…"}</button>
              </span>
            </div>
            {own[copy.id] && <DeckStorageDestination locations={locations} incomingQuantity={copy.quantity} required={false} locationId={own[copy.id].locationId} sectionName={own[copy.id].section}
              onLocationChange={(locationId) => { setError(""); setOwn((places) => ({ ...places, [copy.id]: { locationId, section: "" } })); }}
              onSectionChange={(section) => setOwn((places) => ({ ...places, [copy.id]: { ...places[copy.id], section } }))} />}
          </li>)}</ul>
        </section>}

        {plan.putIn.length > 0 && <section aria-label="Put in the deck box">
          <h3 className="text-base font-semibold">Put in the deck box ({count(plan.putIn.filter((copy) => ticked.has(copy.key)))})</h3>
          <p className={cn(muted, "mb-2")}>Untick a card to leave it where it is.</p>
          <ul>{plan.putIn.map((copy) => <li key={copy.key} className="border-t border-[var(--app-border)]">
            <label className="flex flex-wrap items-center gap-3 py-2">
              <input type="checkbox" checked={ticked.has(copy.key)} onChange={() => setTicked((keys) => { const next = new Set(keys); if (!next.delete(copy.key)) next.add(copy.key); return next; })} />
              <span className="min-w-0 flex-1">{copy.quantity > 1 && `${copy.quantity} `}{copy.name} <span className={muted}>{copy.printing}</span></span>
              <span className={muted}>From {copy.from}</span>
            </label></li>)}</ul>
        </section>}

        {!plan.isLeague && needs.length > 0 && <section aria-label="Still missing">
          <h3 className="text-base font-semibold">Still missing ({count(needs)})</h3>
          <p className={cn(muted, "mb-2")}>These go on the list and show up in your deck needs.</p>
          <ul>{needs.map((need, index) => <li key={index} className={line}><span>{need.quantity > 1 && `${need.quantity} `}{need.name}</span><span className={muted}>{need.note}</span></li>)}</ul>
        </section>}

        {plan.clearedProxies > 0 && <p>{plan.clearedProxies === 1 ? "One cut card has proxies marked. The mark is" : `${plan.clearedProxies} cut cards have proxies marked. The marks are`} cleared.</p>}
        {error && <p role="alert" className="text-red-300">{error}</p>}
        <div className="flex flex-wrap justify-end gap-3 border-t border-[var(--app-border)] pt-3">
          <button type="button" disabled={busy} className={filterButtonClass} onClick={onClose}>Keep the current Main</button>
          <button type="button" disabled={busy} className={filterPrimaryButtonClass} onClick={submit}>{busy ? "Switching…" : "Make this the Main"}</button>
        </div>
      </div>
    </DeckWorkspaceDialog>
  );
}
