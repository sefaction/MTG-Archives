"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { addDeckVersion, removeDeckVersion, saveDeckVersionName } from "@/app/decks/version-actions";
import type { DeckVersionOption } from "@/lib/deck-versions";
import { CardActionItem, cardActionItemClass } from "./CardActionMenu";
import { deckToolHref, type DeckToolPage } from "./DeckToolsNav";
import { DeckWorkspaceDialog } from "./DeckWorkspaceDialog";
import { ToolbarMenu } from "./ToolbarMenu";
import { ViewerTime } from "./ViewerTime";
import { cn, filterButtonClass, filterDangerButtonClass, filterInputClass, filterPrimaryButtonClass } from "./filterStyles";

export function DeckVersionMenu({ deckId, versions, tool, league }: {
  deckId: string; versions: DeckVersionOption[]; tool: DeckToolPage; league: boolean;
}) {
  const [dialog, setDialog] = useState<"new" | "manage" | null>(null);
  const current = versions.find((version) => version.id === deckId);
  const others = versions.filter((version) => !version.isMain);
  if (!current) return null;
  return <>
    <ToolbarMenu label={current.name}>{(run) => <>
      {versions.map((version) => (
        <Link key={version.id} role="menuitem" tabIndex={-1} href={deckToolHref(version.id, tool)} onClick={run(() => {})}
          aria-current={version.id === deckId ? "true" : undefined}
          className={cn(cardActionItemClass, "!gap-3 py-1.5 !text-[var(--app-text)]", version.id === deckId && "bg-[var(--app-accent-soft)]")}>
          <span className="min-w-0">
            <span className="block break-words font-medium">{version.name}</span>
            <span className="block text-xs text-[var(--app-muted)]">{version.detail}</span>
          </span>
          <span className="shrink-0 text-xs text-[var(--app-muted)]">{version.isMain ? (league ? "Submitted list" : "Real cards")
            : <ViewerTime value={version.changedAt} format="date" />}</span>
        </Link>
      ))}
      <div role="separator" className="my-1 border-t border-[var(--app-border)]" />
      {!current.isMain && <>
        <Link role="menuitem" tabIndex={-1} href={`/decks/${deckId}/compare`} onClick={run(() => {})} className={cn(cardActionItemClass, "!text-[var(--app-text)]")}>Compare with Main</Link>
        <Link role="menuitem" tabIndex={-1} href={`/decks/${deckId}/compare?switch=1`} onClick={run(() => {})} className={cn(cardActionItemClass, "!text-[var(--app-text)]")}>Make this the Main…</Link>
      </>}
      <CardActionItem onClick={run(() => setDialog("new"))}>New version from this…</CardActionItem>
      {others.length > 0 && <CardActionItem onClick={run(() => setDialog("manage"))}>Rename or delete…</CardActionItem>}
    </>}</ToolbarMenu>
    {dialog === "new" && <NewVersion from={current.name} count={others.length} deckId={deckId} tool={tool} onClose={() => setDialog(null)} />}
    {dialog === "manage" && others.length > 0 && <DeckWorkspaceDialog workspace title="Versions of this deck" onClose={() => setDialog(null)}>
      <ul className="space-y-3">{others.map((version) => <VersionRow key={version.id} version={version} viewing={deckId} tool={tool} />)}</ul>
    </DeckWorkspaceDialog>}
  </>;
}

function NewVersion({ from, count, deckId, tool, onClose }: { from: string; count: number; deckId: string; tool: DeckToolPage; onClose: () => void }) {
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name"));
    start(async () => setError((await addDeckVersion({ deckId, name, tool }))?.error ?? ""));
  };
  return (
    <DeckWorkspaceDialog workspace title="New version" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3 text-sm">
        <p>Starts with the same cards as {from}. Changes you make in it stay in it. It never moves your real cards, and only you can see it.</p>
        <label className="block text-xs font-medium">Name
          <input name="name" required maxLength={60} defaultValue={`Version ${count + 2}`} onFocus={(event) => event.target.select()}
            className={cn(filterInputClass, "mt-1 block w-full")} />
        </label>
        {error && <p role="alert" className="text-red-300">{error}</p>}
        <button type="submit" disabled={busy} className={filterPrimaryButtonClass}>{busy ? "Creating…" : "Create version"}</button>
      </form>
    </DeckWorkspaceDialog>
  );
}

function VersionRow({ version, viewing, tool }: { version: DeckVersionOption; viewing: string; tool: DeckToolPage }) {
  const [note, setNote] = useState<{ error?: string; saved?: boolean }>({});
  const [busy, start] = useTransition();
  return (
    <li className="space-y-1 border-b border-[var(--app-border)] pb-3 text-sm">
      <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
        event.preventDefault();
        const name = String(new FormData(event.currentTarget).get("name"));
        start(async () => { const result = await saveDeckVersionName({ id: version.id, name }); setNote(result.error ? result : { saved: true }); });
      }}>
        <label className="min-w-0 flex-1 text-xs font-medium">Name
          <input name="name" required maxLength={60} defaultValue={version.name} className={cn(filterInputClass, "mt-1 block w-full")} />
        </label>
        <button type="submit" disabled={busy} className={filterButtonClass}>Save name</button>
        <button type="button" disabled={busy} className={filterDangerButtonClass} aria-label={`Delete ${version.name}`} onClick={() => {
          if (!window.confirm(`Delete the version “${version.name}” and its history? This cannot be undone. Main and your real cards do not change.`)) return;
          start(async () => setNote((await removeDeckVersion({ id: version.id, viewing, tool })) ?? {}));
        }}>Delete</button>
      </form>
      <p className="text-xs text-[var(--app-muted)]">{version.detail}</p>
      {note.error && <p role="alert" className="text-red-300">{note.error}</p>}
      {note.saved && <p role="status">Name saved.</p>}
    </li>
  );
}
