"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FoilStatus } from "@prisma/client";
import { addRealCopyToDeck, movePhysicalDeckCopy, removeDeckCard, setDeckProxyCount } from "@/app/decks/actions";
import type { DeckCardSearchResult } from "@/lib/deck-search";
import type { StorageLocation } from "@/lib/storage-sections";
import type { DeckEditorRow } from "./DeckListEditor";
import { DeckPrintingChooser } from "./DeckPrintingChooser";
import { DeckStorageDestination } from "./DeckStorageDestination";
import { SubmitButton } from "./feedback/SubmitButton";
import { cn, filterButtonClass, filterFieldClass, filterInputClass, filterPrimaryButtonClass, filterSelectClass } from "./filterStyles";

/** Where the real copies of this entry stand. The words match the My copies tab. */
export function commitmentStatus(row: DeckEditorRow) {
  const inDeck = row.committedToThisDeck;
  if (row.isBasicLand && inDeck < row.quantity) return "Basic land";
  if (row.commitmentMissing <= 0 || inDeck >= row.quantity) return "In deck";
  if (inDeck > 0) return `${inDeck} of ${row.quantity} in deck`;
  if (row.available > 0) return "Ready to put in";
  return row.committedToOtherDecks > 0 ? "In another deck" : "Missing";
}

export function commitmentBadge(row: DeckEditorRow) {
  const status = commitmentStatus(row);
  const color = status === "In deck" || status === "Basic land" ? "border-emerald-700 bg-emerald-950/40 text-emerald-100"
    : status === "Ready to put in" ? "border-sky-700 bg-sky-950/40 text-sky-100"
    : status === "Missing" ? "border-red-800 bg-red-950/30 text-red-100"
    : "border-amber-700 bg-amber-950/40 text-amber-100";
  return <span className={cn("inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium", color)}>{status}</span>;
}

const finishes: Record<FoilStatus, string> = { NONFOIL: "Nonfoil", FOIL: "Foil", ETCHED: "Etched" };
const printing = (copy: { setCode: string; collectorNumber: string; foilStatus: FoilStatus }) =>
  `${copy.setCode.toUpperCase()} #${copy.collectorNumber} · ${finishes[copy.foilStatus]}`;
const copies = (count: number) => `${count} ${count === 1 ? "copy" : "copies"}`;
const line = "flex flex-wrap items-center justify-between gap-3 border-t border-[var(--app-border)] py-2";

export function sortedCommitOptions(row: DeckEditorRow) {
  return [...row.commitOptions]
    .filter((option) => option.quantity > 0)
    .sort((a, b) => {
      if (a.matchType !== b.matchType) return a.matchType === "exact" ? -1 : 1;
      return (
        a.locationName.localeCompare(b.locationName) ||
        a.setCode.localeCompare(b.setCode) ||
        a.collectorNumber.localeCompare(b.collectorNumber)
      );
    });
}

/** Everything about the owner's real copies of one deck entry: put in, take out, proxies and new copies. */
export function DeckMyCopies({ deckId, row, returnLocations, panel, onPanel }: {
  deckId: string;
  row: DeckEditorRow;
  returnLocations: StorageLocation[];
  /** The form that is open: "add", "remove", or a copy's id to take it out. */
  panel: string;
  onPanel: (panel: string) => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [notice, setNotice] = useState({ done: "", error: "" });
  const [showAll, setShowAll] = useState(false);
  const available = sortedCommitOptions(row);
  const inDeck = row.returnOptions.filter((option) => option.quantity > 0);
  const needed = Math.max(0, row.commitmentMissing);

  function move(direction: "pull" | "return", fd: FormData, done: string) {
    fd.set("deckId", deckId);
    fd.set("deckCardId", row.id);
    setNotice({ done: "", error: "" });
    start(async () => {
      const result = await movePhysicalDeckCopy(direction, fd)
        .catch(() => ({ error: "The move may not have been saved. Refresh to check." }));
      setNotice({ done: result.error ? "" : done, error: result.error ?? "" });
      if (result.error) return;
      if (direction === "return") onPanel("");
      router.refresh();
    });
  }

  return (
    <div className="space-y-5" aria-busy={pending}>
      <p role="status" className="empty:hidden">{pending ? "Moving…" : notice.done}</p>
      <p role="alert" className="rounded border border-red-800 p-2 empty:hidden">{notice.error}</p>

      <section aria-label="In this deck">
        <h3 className="mb-2 font-semibold">In this deck: {row.committedQuantity} of {row.quantity}</h3>
        {inDeck.map((copy) => (
          <div key={copy.inventoryItemId} className={line}>
            <div><p>{copies(copy.quantity)}</p><p className="app-muted">{printing(copy)}</p></div>
            <button type="button" className={filterButtonClass} aria-expanded={panel === copy.inventoryItemId} disabled={pending}
              onClick={() => onPanel(panel === copy.inventoryItemId ? "" : copy.inventoryItemId)}>Take out…</button>
            {panel === copy.inventoryItemId && (
              <form className="w-full space-y-3 rounded border border-[var(--app-border)] p-3" action={(fd) => {
                const place = returnLocations.find((location) => location.id === fd.get("destinationLocationId"))?.name ?? "storage";
                move("return", fd, `Took out ${fd.get("quantity")}. Now in ${[place, fd.get("destinationLocationSection")].filter(Boolean).join(" / ")}.`);
              }}>
                <input type="hidden" name="inventoryItemId" value={copy.inventoryItemId} />
                <input type="hidden" name="sourceRevision" value={copy.revision} />
                <label className={filterFieldClass}>How many
                  <input name="quantity" type="number" required min={1} max={copy.quantity} defaultValue={copy.quantity}
                    className={cn(filterInputClass, "ml-2 w-20")} />
                </label>
                <DeckStorageDestination locations={returnLocations} />
                <button className={filterPrimaryButtonClass} disabled={pending}>Take out of deck</button>
              </form>
            )}
          </div>
        ))}
        {!inDeck.length && <p className="app-muted">{row.committedQuantity
          ? "These copies are being held, for example for a trade, so they cannot be taken out right now."
          : row.isBasicLand ? "Basic lands count as covered, so you do not have to put any in." : "No real copies are in the deck yet."}</p>}
      </section>

      <section aria-label="Copies you can put in">
        <h3 className="mb-2 font-semibold">Copies you can put in</h3>
        {!needed && <p className="app-muted">The deck already has {row.quantity === 1 ? "its copy" : `all ${row.quantity}`}.</p>}
        {needed > 0 && (showAll ? available : available.slice(0, 6)).map((copy) => (
          <AvailableCopy key={`${copy.inventoryItemId}:${copy.revision}:${needed}`} copy={copy} needed={needed} pending={pending}
            onPut={(quantity) => {
              const fd = new FormData();
              fd.set("inventoryItemId", copy.inventoryItemId);
              fd.set("sourceRevision", copy.revision);
              fd.set("quantity", String(quantity));
              move("pull", fd, `Put ${quantity} in the deck from ${copy.locationName}.`);
            }} />
        ))}
        {needed > 0 && !showAll && available.length > 6 && (
          <button type="button" className={cn(filterButtonClass, "mt-2")} onClick={() => setShowAll(true)}>Show all {available.length} places</button>
        )}
        {needed > 0 && !available.length && <p className="app-muted">You have no free copies.</p>}
        {row.committedToOtherDecks > 0 && <p className="app-muted mt-2">{copies(row.committedToOtherDecks)} in your other decks.</p>}
      </section>

      {row.proxyQuantity !== undefined && (row.proxyQuantity > 0 || needed > 0) && (
        <form action={setDeckProxyCount} className={line}>
          <input type="hidden" name="deckId" value={deckId} />
          <input type="hidden" name="deckCardId" value={row.id} />
          <input type="hidden" name="previous" value={row.proxyQuantity} />
          <input type="hidden" name="realNeeded" value={row.commitmentMissing} />
          <div><h3 className="font-semibold">Proxies</h3>
            <p className="app-muted">Only you see this. Putting in a real copy replaces a proxy.</p></div>
          <div className="flex items-center gap-2">
            <input type="number" name="quantity" aria-label="Proxies in this deck" required min={0} max={row.commitmentMissing}
              defaultValue={row.proxyQuantity} key={row.proxyQuantity} className={cn(filterInputClass, "w-20")} />
            <SubmitButton className={filterButtonClass} pendingLabel="Saving…">Save</SubmitButton>
          </div>
        </form>
      )}

      {needed > 0 && <section aria-label="Add a new copy" className="border-t border-[var(--app-border)] pt-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h3 className="font-semibold">Have one that is not listed?</h3>
            <p className="app-muted">Adds it to your Inventory and puts it in this deck.</p></div>
          <button type="button" className={filterButtonClass} aria-expanded={panel === "add"}
            onClick={() => onPanel(panel === "add" ? "" : "add")}>Add a new copy…</button>
        </div>
        {panel === "add" && <AddRealCopyToDeck deckId={deckId} row={row} />}
      </section>}

      {row.committedQuantity > 0 && <section aria-label="Remove from deck" className="border-t border-[var(--app-border)] pt-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h3 className="font-semibold">Remove this card from the deck</h3>
            <p className="app-muted">Takes out {row.committedQuantity === 1 ? "your copy" : `all ${row.committedQuantity} copies`} first. You keep the cards.</p></div>
          <button type="button" className={filterButtonClass} aria-expanded={panel === "remove"}
            onClick={() => onPanel(panel === "remove" ? "" : "remove")}>Take out and remove…</button>
        </div>
        {panel === "remove" && <form action={removeDeckCard} className="mt-3 space-y-3 rounded border border-[var(--app-border)] p-3">
          <input type="hidden" name="deckId" value={deckId} />
          <input type="hidden" name="deckCardId" value={row.id} />
          <DeckStorageDestination locations={returnLocations} incomingQuantity={row.committedQuantity} />
          <SubmitButton pendingLabel="Removing…" className="rounded border border-red-800 px-3 py-2 text-red-200">
            Take out {row.committedQuantity} and remove from deck
          </SubmitButton>
        </form>}
      </section>}
    </div>
  );
}

function AvailableCopy({ copy, needed, pending, onPut }: {
  copy: DeckEditorRow["commitOptions"][number]; needed: number; pending: boolean; onPut: (quantity: number) => void;
}) {
  const most = Math.min(copy.quantity, needed);
  const [quantity, setQuantity] = useState(String(most));
  const count = Number(quantity);
  const place = [copy.locationName, copy.locationSection?.trim()].filter(Boolean).join(" / ");
  return (
    <div className={line}>
      <div className="min-w-0"><p className="break-words">{place}</p>
        <p className="app-muted">{copies(copy.quantity)} · {printing(copy)}{copy.matchType === "other" ? " · other printing" : ""}</p></div>
      <div className="flex items-center gap-2">
        {most > 1 && <input type="number" aria-label={`How many from ${place}`} min={1} max={most} value={quantity}
          onChange={(event) => setQuantity(event.target.value)} className={cn(filterInputClass, "w-20")} />}
        <button type="button" className={filterPrimaryButtonClass} aria-label={`Put ${quantity} in deck from ${place}, ${printing(copy)}`}
          disabled={pending || !Number.isInteger(count) || count < 1 || count > most} onClick={() => onPut(count)}>
          Put {quantity || 0} in deck
        </button>
      </div>
    </div>
  );
}

function AddRealCopyToDeck({ deckId, row }: { deckId: string; row: DeckEditorRow }) {
  const [selected, setSelected] = useState<DeckCardSearchResult | null>(null);
  const cardId = selected?.cardId ?? row.card?.id ?? "";
  const shown = selected ?? row.card;
  return (
    <div className="mt-3 space-y-3 rounded border border-[var(--app-border)] p-3">
      <DeckPrintingChooser cardName={row.cardName} selectedCardId={selected?.cardId} onSelect={setSelected} />
      <form action={addRealCopyToDeck} className="grid gap-2 md:grid-cols-4">
        <input type="hidden" name="deckId" value={deckId} />
        <input type="hidden" name="deckCardId" value={row.id} />
        <input type="hidden" name="cardId" value={cardId} />
        <p className="md:col-span-4">Printing: {shown ? `${shown.setCode.toUpperCase()} #${shown.collectorNumber}` : "choose one above"}</p>
        <label className={filterFieldClass}>Quantity
          <input name="quantity" type="number" min={1} max={Math.max(1, row.commitmentMissing)} defaultValue={1}
            className={cn(filterInputClass, "mt-1 w-full")} />
        </label>
        <label className={filterFieldClass}>Finish
          <select name="foilStatus" defaultValue={FoilStatus.NONFOIL} className={cn(filterSelectClass, "mt-1 w-full")}>
            {Object.entries(finishes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className={filterFieldClass}>Condition
          <input name="condition" defaultValue="NM" className={cn(filterInputClass, "mt-1 w-full")} />
        </label>
        <label className={filterFieldClass}>Language
          <input name="language" defaultValue="EN" className={cn(filterInputClass, "mt-1 w-full")} />
        </label>
        <SubmitButton pendingLabel="Adding…" disabled={!cardId} className={cn(filterPrimaryButtonClass, "md:col-span-4")}>
          Add to Inventory and this deck
        </SubmitButton>
      </form>
    </div>
  );
}
