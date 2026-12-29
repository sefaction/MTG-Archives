"use client";

import { cardImageSrc } from "@/lib/card-image-url";
import { useState } from "react";
import { tokenImage, type DeckToken } from "@/lib/deck-tokens";
import { MAX_PLAYTEST_CARDS, type PlaytestHistoryAction } from "@/lib/playtest";
import { DeckWorkspaceDialog } from "./DeckWorkspaceDialog";
import { cn, filterButtonClass, filterInputClass } from "./filterStyles";

/** The deck's own tokens to put on the battlefield, and a box for any other. */
export function PlaytestTokens({ tokens, total, dispatch, onClose }: {
  tokens: DeckToken[]; total: number; dispatch: (action: PlaytestHistoryAction) => void; onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [made, setMade] = useState<Record<string, number>>({});
  const full = total >= MAX_PLAYTEST_CARDS;
  function make(key: string, action: PlaytestHistoryAction) {
    dispatch(action);
    setMade((current) => ({ ...current, [key]: (current[key] ?? 0) + 1 }));
  }
  return (
    <DeckWorkspaceDialog title="Tokens" closeOnBackdrop onClose={onClose}>
      <p className="mb-2 text-sm text-[var(--app-muted)]">
        {full ? "The table is full. Remove a token to add another."
          : tokens.length ? "Click a token to put it on the battlefield. Click again for another."
          : "No card in this deck lists a token. You can still add one by name."}
      </p>
      <ul className="flex flex-wrap gap-2">
        {tokens.map((token) => {
          const key = `${token.name}|${token.type}`;
          return (
            <li key={key} className="w-[min(8.5rem,28vw)]">
              <button type="button" disabled={full} aria-label={`Add ${token.name}`} title={`${token.type} · from ${token.makers.join(", ")}`} className="relative block w-full rounded-md"
                onClick={() => make(key, { type: "CREATE_TOKEN", name: token.name, token })}>
                <TokenPicture token={token} />
                {made[key] ? <span role="status" className="absolute right-1 top-1 rounded-full bg-black/85 px-2 py-1 text-xs font-bold text-white">+{made[key]}</span> : null}
              </button>
              <p className="truncate text-xs text-[var(--app-muted)]">{token.makers.join(", ")}</p>
            </li>
          );
        })}
      </ul>
      <form className="mt-3 flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); make("", { type: "CREATE_TOKEN", name }); setName(""); }}>
        <label className="min-w-0 flex-1 text-xs">
          Another token
          <input value={name} maxLength={120} onChange={(event) => setName(event.target.value)} className={cn(filterInputClass, "mt-1 w-full")} placeholder="e.g. 1/1 Soldier" />
        </label>
        <button type="submit" disabled={full || !name.trim()} className={filterButtonClass}>Add token</button>
      </form>
    </DeckWorkspaceDialog>
  );
}

function TokenPicture({ token }: { token: DeckToken }) {
  const image = tokenImage(token.scryfallId);
  const [failed, setFailed] = useState(false);
  return image && !failed
    ? <img src={cardImageSrc(image)} alt="" width={244} height={340} loading="lazy" onError={() => setFailed(true)} className="aspect-[488/680] w-full rounded-md object-cover" />
    : <span className="flex aspect-[488/680] items-center justify-center rounded-md border border-[var(--app-border)] bg-[var(--app-control)] p-2 text-center text-xs">{token.name}</span>;
}
