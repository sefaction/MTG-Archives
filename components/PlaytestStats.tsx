"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PlaytestCard, PlaytestHistoryAction } from "@/lib/playtest";
import { currentStrength, isCreature, LOYALTY, mainCounter, MINUS, PLUS } from "@/lib/playtest-stats";
import { displayedName } from "./playtestCard";
import { cn, filterButtonClass, filterInputClass, filterSelectedClass } from "./filterStyles";

type Dispatch = (action: PlaytestHistoryAction) => void;
const pill = "pointer-events-auto flex h-6 max-w-full items-center rounded-full border border-white bg-black text-xs font-bold text-white";
const pillStep = "h-full px-2 hover:bg-white/25 focus-visible:bg-white/25 opacity-0 focus-visible:opacity-100 group-hover/card:opacity-100 max-sm:hidden";

/** What a card has on it, drawn over its picture: counters, abilities, and its size once that changed. */
export function PlaytestCardMarks({ card, onBattlefield, dispatch, onEdit }: {
  card: PlaytestCard; onBattlefield: boolean; dispatch: Dispatch; onEdit: () => void;
}) {
  const id = card.instanceId, name = displayedName(card);
  const main = mainCounter(card), strength = onBattlefield ? currentStrength(card) : null;
  const abilities = [...(card.abilities ?? []).map((text) => ({ text, turn: false })), ...(card.turn?.abilities ?? []).map((text) => ({ text, turn: true }))];
  const counters = Object.entries(card.namedCounters);
  const change = (counter: string, delta: number) => () => dispatch({ type: "NAMED_COUNTER", cardIds: [id], name: counter, delta });
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[488/680]">
      <div className="absolute inset-x-1 top-[14%] flex flex-wrap gap-0.5">
        {abilities.map(({ text, turn }) => (
          <span key={`${text}${turn}`} title={turn ? `${text} until end of turn` : text}
            className={cn("max-w-full truncate rounded bg-black px-1 text-[10px] text-amber-100", turn && "border border-dashed border-amber-300")}>{text}</span>
        ))}
      </div>
      <div className="absolute inset-x-0.5 top-[44%] flex flex-col items-center gap-0.5">
        {card.counters > 0 && <span aria-label={`${card.counters} counters`} className={cn(pill, "px-2")}>{card.counters}</span>}
        {counters.map(([counter, value]) => (
          <span key={counter} role="group" aria-label={`${value} ${counter} on ${name}`} className={pill}>
            <button type="button" className={cn(pillStep, "rounded-l-full")} aria-label={`Remove one ${counter} from ${name}`} onClick={change(counter, -1)}>−</button>
            <span className="truncate max-sm:px-2">{counter === PLUS || counter === MINUS ? `${value} × ${counter}` : `${counter} ${value}`}</span>
            <button type="button" className={cn(pillStep, "rounded-r-full")} aria-label={`Add one ${counter} to ${name}`} onClick={change(counter, 1)}>+</button>
          </span>
        ))}
        {onBattlefield && main && !(main in card.namedCounters) && (
          <button type="button" className={cn(pill, "px-2 opacity-0 hover:underline focus-visible:opacity-100 group-hover/card:opacity-100 max-sm:hidden")} onClick={change(main, 1)}
            aria-label={`Add one ${main} to ${name}`}>Add {main}</button>
        )}
      </div>
      {strength && (strength.change !== 0 || !card.entry.card) && (
        <button type="button" onClick={onEdit} aria-label={`${name} is ${strength.text}. Change it`}
          className={cn("pointer-events-auto absolute bottom-0.5 right-0.5 rounded border px-1.5 text-sm font-bold text-white", strength.change < 0 ? "border-red-300 bg-red-900" : strength.change > 0 ? "border-emerald-300 bg-emerald-900" : "border-stone-300 bg-stone-900")}>
          {strength.text}
        </button>
      )}
    </div>
  );
}

const small = cn(filterButtonClass, "min-h-9 px-2.5 py-1 text-xs");
const ABILITIES = ["Flying", "Trample", "Haste", "Vigilance", "Lifelink", "Deathtouch", "First strike", "Double strike", "Menace", "Reach", "Hexproof", "Indestructible"];
const COUNTERS = [PLUS, MINUS, LOYALTY, "Charge", "Shield", "Stun"];

function Part({ title, children }: { title: string; children: ReactNode }) {
  return <section aria-label={title} className="space-y-2 border-t border-[var(--app-border)] pt-3"><h3 className="text-sm font-semibold">{title}</h3>{children}</section>;
}

export type StatsScope = "card" | "selected" | "creatures";

/** Counters, power and toughness, and abilities, for one card, the selected cards or every creature. */
export function PlaytestStatsPanel({ card, startScope, selected, battlefield, dispatch, close }: {
  card?: PlaytestCard; startScope: StatsScope; selected: PlaytestCard[]; battlefield: PlaytestCard[]; dispatch: Dispatch; close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [scope, setScope] = useState(startScope);
  const [lasts, setLasts] = useState<"turn" | "stay">("turn");
  const [ability, setAbility] = useState("");
  const [counter, setCounter] = useState("");
  const [size, setSize] = useState({ power: "", toughness: "" });
  useEffect(() => { dialog.current?.showModal(); }, []);
  const creatures = battlefield.filter(isCreature);
  const scopes = [
    ...(card ? [{ id: "card" as const, label: "This card", cards: [card] }] : []),
    ...(selected.length ? [{ id: "selected" as const, label: `Selected cards (${selected.length})`, cards: selected }] : []),
    { id: "creatures" as const, label: `All your creatures (${creatures.length})`, cards: creatures },
  ];
  const current = scopes.find((item) => item.id === scope) ?? scopes[0]!;
  const cards = current.cards, cardIds = cards.map((item) => item.instanceId);
  const one = current.id === "card" ? card : undefined;
  const none = !cards.length;
  const title = one ? displayedName(one) : current.label;
  const has = (text: string) => !none && cards.every((item) => [...(item.abilities ?? []), ...(item.turn?.abilities ?? [])].some((known) => known.toLowerCase() === text.toLowerCase()));
  const effect = (power: number, toughness: number) => dispatch({ type: "EFFECT", cardIds, lasts, power, toughness });
  const toggle = (text: string) => dispatch(has(text) ? { type: "REMOVE_ABILITY", cardIds, ability: text } : { type: "EFFECT", cardIds, lasts, ability: text });
  const count = (name: string, delta: number) => dispatch({ type: "NAMED_COUNTER", cardIds, name, delta });
  const extra = [...new Set(cards.flatMap((item) => [...(item.abilities ?? []), ...(item.turn?.abilities ?? [])]))].filter((text) => !ABILITIES.includes(text));
  const present = [...new Set(cards.flatMap((item) => Object.keys(item.namedCounters)))];
  const main = one && mainCounter(one);
  const offered = [...(main ? [main] : []), ...COUNTERS.filter((name) => name !== main)].filter((name) => !present.includes(name));
  const strength = one && currentStrength(one);

  return (
    <dialog ref={dialog} onClose={close} aria-label={`Counters and stats for ${title}`}
      onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
      className="app-panel m-auto max-h-[90dvh] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto p-0 text-[var(--app-text)] backdrop:bg-black/50">
      <div className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <h2 className="min-w-0 break-words text-lg font-semibold">{title}{strength ? ` · ${strength.text}` : ""}</h2>
          <button type="button" className={small} onClick={() => dialog.current?.close()}>Close</button>
        </div>
        {scopes.length > 1 && (
          <div role="group" aria-label="Change" className="flex flex-wrap gap-1.5">
            {scopes.map((item) => (
              <button key={item.id} type="button" aria-pressed={item.id === current.id} className={cn(small, item.id === current.id && filterSelectedClass)} onClick={() => setScope(item.id)}>{item.label}</button>
            ))}
          </div>
        )}
        {none ? <p className="text-sm">You have no creatures on the battlefield.</p> : <>
          <Part title="Power, toughness and abilities">
            <div role="group" aria-label="How long it lasts" className="flex flex-wrap gap-1.5">
              {([["turn", "Until end of turn"], ["stay", "While on the battlefield"]] as const).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={lasts === id} className={cn(small, lasts === id && filterSelectedClass)} onClick={() => setLasts(id)}>{label}</button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[1, 2, 3, -1].map((by) => <button key={by} type="button" className={small} onClick={() => effect(by, by)}>{by > 0 ? `+${by}/+${by}` : "−1/−1"}</button>)}
              {([["power", 1, 0], ["toughness", 0, 1]] as const).map(([stat, power, toughness]) => (
                <span key={stat} className="flex items-center gap-1 text-xs capitalize">
                  <button type="button" className={small} aria-label={`${stat} −1`} onClick={() => effect(-power, -toughness)}>−</button>{stat}
                  <button type="button" className={small} aria-label={`${stat} +1`} onClick={() => effect(power, toughness)}>+</button>
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[...ABILITIES, ...extra].map((text) => (
                <button key={text} type="button" aria-pressed={has(text)} className={cn(small, has(text) && filterSelectedClass)} onClick={() => toggle(text)}>{text}</button>
              ))}
            </div>
            <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); if (ability.trim() && !has(ability.trim())) toggle(ability.trim()); setAbility(""); }}>
              <input aria-label="Another ability" placeholder="Another ability" maxLength={40} value={ability} onChange={(event) => setAbility(event.target.value)} className={cn(filterInputClass, "min-w-0 flex-1 text-sm")} />
              <button type="submit" disabled={!ability.trim()} className={small}>Add ability</button>
            </form>
            <form className="flex flex-wrap items-center gap-2 text-xs" onSubmit={(event) => {
              event.preventDefault();
              dispatch({ type: "SET_BASE_PT", cardIds, power: Number(size.power), toughness: Number(size.toughness) });
              setSize({ power: "", toughness: "" });
            }}>
              Make it exactly
              {(["power", "toughness"] as const).map((stat) => (
                <input key={stat} type="number" required min={-9999} max={9999} aria-label={`Exact ${stat}`} placeholder={stat === "power" ? "Power" : "Toughness"} value={size[stat]}
                  onChange={(event) => setSize({ ...size, [stat]: event.target.value })} className={cn(filterInputClass, "w-24 text-sm")} />
              ))}
              <button type="submit" className={small}>Set</button>
              <span className="text-[var(--app-muted)]">Counters and this turn&apos;s effects still add to it.</span>
            </form>
            {battlefield.some((item) => item.turn) && (
              <p className="flex flex-wrap items-center gap-2 text-xs text-[var(--app-muted)]">This turn&apos;s effects end when you press Next turn.
                <button type="button" className={small} onClick={() => dispatch({ type: "END_TURN_EFFECTS" })}>End them now</button></p>
            )}
          </Part>
          <Part title="Counters">
            {present.map((name) => (
              <div key={name} className="flex items-center gap-2 text-sm">
                <button type="button" className={small} aria-label={`Remove ${name}`} onClick={() => count(name, -1)}>−</button>
                <span className="min-w-0 break-words">{one ? `${name}: ${one.namedCounters[name] ?? 0}` : `${name} on ${cards.filter((item) => item.namedCounters[name]).length}`}</span>
                <button type="button" className={small} aria-label={`Add ${name}`} onClick={() => count(name, 1)}>+</button>
              </div>
            ))}
            <div className="flex flex-wrap gap-1.5">
              {offered.map((name) => <button key={name} type="button" className={small} onClick={() => count(name, 1)}>Add {name}</button>)}
            </div>
            <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); count(counter, 1); setCounter(""); }}>
              <input aria-label="Another counter" placeholder="Another counter" maxLength={40} value={counter} onChange={(event) => setCounter(event.target.value)} className={cn(filterInputClass, "min-w-0 flex-1 text-sm")} />
              <button type="submit" disabled={!counter.trim()} className={small}>Add counter</button>
            </form>
          </Part>
        </>}
        {one && (
          <details className="border-t border-[var(--app-border)] pt-3">
            <summary className="cursor-pointer text-sm text-[var(--app-link)]">Group label and position</summary>
            <div className="mt-2 space-y-2">
              <label className="block text-xs">Group label
                <input className={cn(filterInputClass, "w-full text-sm")} maxLength={60} value={one.group} onChange={(event) => dispatch({ type: "GROUP_CARD", cardId: one.instanceId, group: event.target.value })} />
              </label>
              {(["x", "y"] as const).map((axis) => (
                <label key={axis} className="block text-xs">{axis.toUpperCase()} position
                  <input className="block w-full" type="range" min={0} max={100} value={one.position?.[axis] ?? 0}
                    onChange={(event) => dispatch({ type: "POSITION_CARD", cardId: one.instanceId, x: one.position?.x ?? 0, y: one.position?.y ?? 0, [axis]: Number(event.target.value) })} />
                </label>
              ))}
            </div>
          </details>
        )}
      </div>
    </dialog>
  );
}
