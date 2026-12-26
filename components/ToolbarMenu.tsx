"use client";

import { useRef, useState, type ReactNode } from "react";
import { CardActionMenu } from "./CardActionMenu";

/** A toolbar button that opens a short menu. Items use role="menuitem", such as CardActionItem. */
export function ToolbarMenu({ label, disabled, className = "deck-workspace-button", children }: {
  label: ReactNode; disabled?: boolean; className?: string;
  /** The menu closes before an item's action runs, so a dialog it opens can hand focus back to the button. */
  children: (run: (action: () => void) => () => void) => ReactNode;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const [name, setName] = useState("");
  return <>
    <button ref={button} type="button" className={className} disabled={disabled} aria-haspopup="menu" aria-expanded={Boolean(at)}
      // Pressing anywhere outside closes the menu, so a press on this button must not open it again.
      onPointerDown={() => { wasOpen.current = Boolean(at); }}
      onClick={(event) => {
        if (event.detail && wasOpen.current) return;
        const box = event.currentTarget.getBoundingClientRect();
        setName(event.currentTarget.textContent ?? "");
        setAt({ x: box.left, y: box.bottom + 4 });
      }}>
      {label}<span aria-hidden="true" className="ml-1.5 text-xs">▾</span>
    </button>
    {at && <CardActionMenu label={name.replace("▾", "").trim()} x={at.x} y={at.y} onClose={() => setAt(null)}>
      {children((action) => () => { setAt(null); action(); })}
    </CardActionMenu>}
  </>;
}
