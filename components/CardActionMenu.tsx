"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { cn } from "./filterStyles";

/** The menu a right-click, long press or ⋯ button opens on a card. Its items use role="menuitem". */
export function CardActionMenu({ label, x, y, onClose, children }: {
  label: string; x: number; y: number; onClose: () => void; children: ReactNode;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const pressed = useRef(false);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useLayoutEffect(() => {
    const element = menu.current;
    if (!element) return;
    element.style.left = `${Math.max(8, Math.min(x, window.innerWidth - element.offsetWidth - 8))}px`;
    element.style.top = `${Math.max(8, Math.min(y, window.innerHeight - element.offsetHeight - 8))}px`;
  }, [x, y]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const element = menu.current;
    element?.querySelector<HTMLElement>("[role=menuitem]:not(:disabled)")?.focus({ preventScroll: true });
    const outside = (event: Event) => { if (!element?.contains(event.target as Node)) close.current(); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("wheel", outside, { passive: true });
    document.addEventListener("touchmove", outside, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("wheel", outside);
      document.removeEventListener("touchmove", outside);
      if ((!document.activeElement || document.activeElement === document.body) && opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div
      ref={menu}
      role="menu"
      aria-label={label}
      className="fixed z-50 max-h-[calc(100dvh-1rem)] w-60 overflow-y-auto rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] p-1 shadow-xl"
      onContextMenu={(event) => event.preventDefault()}
      onPointerDownCapture={() => { pressed.current = true; }}
      onClickCapture={(event) => {
        // A long press opens the menu under the finger. Lifting it is not a choice.
        if (!event.detail || pressed.current) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" || event.key === "Tab") {
          event.preventDefault();
          event.stopPropagation();
          onClose();
          return;
        }
        const items = [...event.currentTarget.querySelectorAll<HTMLElement>("[role=menuitem]:not(:disabled)")];
        const at = items.indexOf(document.activeElement as HTMLElement);
        const next = event.key === "ArrowDown" ? (at + 1) % items.length : event.key === "ArrowUp" ? (at - 1 + items.length) % items.length
          : event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : -1;
        if (next < 0) return;
        event.preventDefault();
        items[next].focus();
      }}
    >
      {children}
    </div>
  );
}

export const cardActionItemClass = "flex min-h-10 w-full items-center justify-between gap-6 rounded px-3 text-left text-sm hover:bg-[var(--app-surface-2)] focus:bg-[var(--app-surface-2)] focus:outline-none";

export function CardActionItem({ onClick, shortcut, danger, disabled, children }: {
  onClick: () => void; shortcut?: string; danger?: boolean; disabled?: boolean; children: ReactNode;
}) {
  return (
    <button type="button" role="menuitem" onClick={onClick} disabled={disabled}
      className={cn(cardActionItemClass, danger && "text-red-300", disabled && "opacity-50")}>
      {children}{shortcut && <kbd>{shortcut}</kbd>}
    </button>
  );
}
