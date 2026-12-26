"use client";

import { useEffect, useRef, useState } from "react";
import type { PlaytestZone } from "@/lib/playtest";

export type PlaytestDrag = { id: string; width: number; left: number; top: number };
export type PlaytestDrop = { id: string; zone: PlaytestZone; /** Where the card's corner was let go, as shares of its size. */ x: number; y: number; grabX: number; grabY: number };

const cardAt = (target: EventTarget) => (target as HTMLElement).closest<HTMLElement>("[data-playtest-card]");
const zoneAt = (x: number, y: number) =>
  document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-playtest-zone]")?.dataset.playtestZone as PlaytestZone | undefined;

/**
 * Dragging, long press and right-click for playtest cards, with a mouse, pen or finger.
 * A finger drags at once where the page has nothing to scroll (`touch-action`). Elsewhere it holds first,
 * so scrolling still works. Holding without moving opens the card's menu.
 */
export function usePlaytestGestures({ onMenu, closeMenu, onDrop }: {
  onMenu: (id: string, x: number, y: number) => void;
  closeMenu: () => void;
  onDrop: (drop: PlaytestDrop) => void;
}) {
  const [drag, setDrag] = useState<PlaytestDrag | null>(null);
  const [over, setOver] = useState<PlaytestZone | null>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const pointed = useRef<string | null>(null);
  const press = useRef<{ id: string; pointer: number; x: number; y: number; touch: boolean; action: string; box: DOMRect; timer?: number } | null>(null);
  const held = useRef(false);
  const dragging = useRef<{ x: number; y: number; stop: () => void } | null>(null);
  const drop = useRef(onDrop);
  useEffect(() => { drop.current = onDrop; });

  useEffect(() => {
    // Once a card is picked up, the finger moves it and not the page.
    const hold = (event: TouchEvent) => { if ((held.current || dragging.current) && event.cancelable) event.preventDefault(); };
    window.addEventListener("touchmove", hold, { passive: false });
    return () => {
      window.removeEventListener("touchmove", hold);
      window.clearTimeout(press.current?.timer);
      dragging.current?.stop();
    };
  }, []);

  function release() {
    window.clearTimeout(press.current?.timer);
    press.current = null;
  }

  function begin(x: number, y: number) {
    const from = press.current!;
    const { id, pointer, box } = from;
    const grab = { x: from.x - box.left, y: from.y - box.top };
    window.clearTimeout(from.timer);
    held.current = true;
    closeMenu();
    setDrag({ id, width: box.width, left: x - grab.x, top: y - grab.y });
    const place = () => {
      const at = dragging.current!;
      if (ghost.current) { ghost.current.style.left = `${at.x - grab.x}px`; ghost.current.style.top = `${at.y - grab.y}px`; }
      setOver(zoneAt(at.x, at.y) ?? null);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerId !== pointer) return;
      dragging.current!.x = event.clientX;
      dragging.current!.y = event.clientY;
      place();
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId !== pointer) return;
      const zone = zoneAt(event.clientX, event.clientY);
      stop();
      if (zone) drop.current({ id, zone, x: event.clientX, y: event.clientY, grabX: grab.x / box.width, grabY: grab.y / box.width });
    };
    const cancel = (event: PointerEvent) => { if (event.pointerId === pointer) stop(); };
    const key = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Escape") stop();
    };
    // Near the top or bottom of the screen, scroll the page so every area can be reached.
    let frame = requestAnimationFrame(function scroll() {
      const at = dragging.current;
      if (!at) return;
      const by = at.y < 60 ? -12 : at.y > window.innerHeight - 90 ? 12 : 0;
      if (by && document.body.style.overflow !== "hidden") { window.scrollBy(0, by); place(); }
      frame = requestAnimationFrame(scroll);
    });
    function stop() {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key, true);
      dragging.current = null;
      press.current = null;
      setDrag(null);
      setOver(null);
      // The click that follows letting go must not also play the card.
      window.setTimeout(() => { held.current = false; }, 50);
    }
    dragging.current = { x, y, stop };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key, true);
  }

  function lift() {
    if (dragging.current) return;
    release();
    // Left set, the next touch anywhere could not scroll the page.
    window.setTimeout(() => { held.current = false; }, 50);
  }

  const gestures = {
    onPointerOver: (event: React.PointerEvent) => { pointed.current = event.pointerType === "touch" ? null : cardAt(event.target)?.dataset.playtestCard ?? null; },
    onPointerLeave: () => { pointed.current = null; },
    onContextMenu: (event: React.MouseEvent) => {
      const id = cardAt(event.target)?.dataset.playtestCard;
      if (!id) return;
      event.preventDefault();
      if (held.current) return;
      release();
      const box = (event.target as HTMLElement).getBoundingClientRect();
      const keyboard = !event.clientX && !event.clientY;
      onMenu(id, keyboard ? box.left : event.clientX, keyboard ? box.bottom : event.clientY);
    },
    onPointerDown: (event: React.PointerEvent) => {
      if (dragging.current) return;
      release();
      held.current = false;
      const card = cardAt(event.target);
      if (!card || event.button || (event.target as HTMLElement).closest("input, [aria-haspopup]")) return;
      const { clientX: x, clientY: y } = event;
      const id = card.dataset.playtestCard!;
      const touch = event.pointerType === "touch";
      press.current = { id, x, y, touch, pointer: event.pointerId, action: getComputedStyle(card).touchAction, box: card.getBoundingClientRect() };
      if (touch) press.current.timer = window.setTimeout(() => { held.current = true; onMenu(id, x, y); }, 450);
    },
    onPointerMove: (event: React.PointerEvent) => {
      const from = press.current;
      if (!from || dragging.current || event.pointerId !== from.pointer) return;
      const dx = Math.abs(event.clientX - from.x), dy = Math.abs(event.clientY - from.y);
      if (Math.hypot(dx, dy) <= (from.touch ? 10 : 5)) return;
      if (!from.touch || held.current || from.action === "none" || (from.action === "pan-x" && dy > dx)) {
        // Without this, a mouse let go outside the window would leave the card in the air.
        event.currentTarget.setPointerCapture(event.pointerId);
        begin(event.clientX, event.clientY);
      } else release();
    },
    onPointerUp: lift,
    onPointerCancel: lift,
    onClickCapture: (event: React.MouseEvent) => {
      // Lifting the finger after a long press must not also play the card.
      if (!held.current) return;
      held.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
  return { gestures, drag, over, ghost, pointed };
}
