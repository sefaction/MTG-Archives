"use client";

import type { PlaytestCard, PlaytestZone } from "@/lib/playtest";
import { mainCounter } from "@/lib/playtest-stats";
import { CardActionItem, CardActionMenu } from "./CardActionMenu";
import { displayedName, imagePair, zoneLabels } from "./playtestCard";

/** What a key does to the card under the pointer. The menu lists the same keys. */
export type PlaytestCardCommand =
  | { kind: "activate" | "flip" | "view" | "edit" | "select" | "copy" | "remove" | "tap" }
  | { kind: "counter"; delta: 1 | -1 }
  | { kind: "move"; to: PlaytestZone; position?: "top" | "bottom" };

export const CARD_KEYS: Record<string, PlaytestCardCommand> = {
  p: { kind: "activate" }, t: { kind: "tap" }, f: { kind: "flip" }, v: { kind: "view" },
  x: { kind: "edit" }, "+": { kind: "counter", delta: 1 }, "=": { kind: "counter", delta: 1 }, "-": { kind: "counter", delta: -1 },
  b: { kind: "move", to: "battlefield" }, h: { kind: "move", to: "hand" }, g: { kind: "move", to: "graveyard" },
  e: { kind: "move", to: "exile" }, c: { kind: "move", to: "commandZone" }, l: { kind: "move", to: "library", position: "top" },
};
const MOVES: [PlaytestZone, string][] = [["battlefield", "B"], ["hand", "H"], ["graveyard", "G"], ["exile", "E"], ["commandZone", "C"]];

export function PlaytestCardMenu({ card, zone, x, y, selected, onCommand, onClose }: {
  card: PlaytestCard; zone: PlaytestZone; x: number; y: number; selected: boolean;
  onCommand: (command: PlaytestCardCommand) => void; onClose: () => void;
}) {
  const run = (command: PlaytestCardCommand) => () => { onClose(); onCommand(command); };
  const name = displayedName(card), main = mainCounter(card);
  const count = main ? card.namedCounters[main] ?? 0 : card.counters;
  return (
    <CardActionMenu label={`${name} actions`} x={x} y={y} onClose={onClose}>
      <p className="truncate px-3 py-2 text-sm font-semibold">{name}</p>
      {(zone === "hand" || zone === "commandZone") && <CardActionItem shortcut="P" onClick={run({ kind: "activate" })}>Play</CardActionItem>}
      {zone === "battlefield" && <>
        <CardActionItem shortcut="T" onClick={run({ kind: "tap" })}>{card.tapped ? "Untap" : "Tap"}</CardActionItem>
        <CardActionItem shortcut="+" onClick={() => onCommand({ kind: "counter", delta: 1 })}>Add {main ?? "counter"} ({count})</CardActionItem>
        {count > 0 && <CardActionItem shortcut="−" onClick={() => onCommand({ kind: "counter", delta: -1 })}>Remove {main ?? "counter"}</CardActionItem>}
        <CardActionItem shortcut="X" onClick={run({ kind: "edit" })}>Counters, power, abilities…</CardActionItem>
      </>}
      {imagePair(card).back && <CardActionItem shortcut="F" onClick={run({ kind: "flip" })}>Turn over</CardActionItem>}
      {MOVES.filter(([to]) => to !== zone).map(([to, key]) => (
        <CardActionItem key={to} shortcut={key} onClick={run({ kind: "move", to })}>Move to {zoneLabels[to]}</CardActionItem>
      ))}
      <CardActionItem shortcut="L" onClick={run({ kind: "move", to: "library", position: "top" })}>Put on top of library</CardActionItem>
      <CardActionItem onClick={run({ kind: "move", to: "library", position: "bottom" })}>Put on bottom of library</CardActionItem>
      <CardActionItem shortcut="V" onClick={run({ kind: "view" })}>View larger</CardActionItem>
      <CardActionItem onClick={run({ kind: "select" })}>{selected ? "Unselect" : "Select"}</CardActionItem>
      <CardActionItem onClick={run({ kind: "copy" })}>Make a copy</CardActionItem>
      {zone !== "battlefield" && <CardActionItem shortcut="X" onClick={run({ kind: "edit" })}>Counters, power, abilities…</CardActionItem>}
      {card.origin !== "deck" && <CardActionItem danger onClick={run({ kind: "remove" })}>Remove {card.origin}</CardActionItem>}
    </CardActionMenu>
  );
}
