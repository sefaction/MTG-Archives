"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

const subscribeNothing = () => () => {};

export function CardDetailDrawer({ label, onClose, children, className = "" }: {
  label: string;
  className?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const backdropPointer = useRef(false);
  // The drawer is drawn at the end of the page, not where the card sits. Inside a
  // form, its buttons would otherwise submit that form (sending a trade, a card
  // request or an import choice when someone only meant to close the drawer).
  const host = useSyncExternalStore(subscribeNothing, () => document.body, () => null);
  function outside(event: React.MouseEvent<HTMLDialogElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    return event.target === event.currentTarget && (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom);
  }
  useEffect(() => {
    if (!host) return;
    const element = dialog.current;
    const opener = document.activeElement;
    const overflow = document.body.style.overflow;
    element?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      element?.close();
      document.body.style.overflow = overflow;
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [host]);
  if (!host) return null;
  // React still passes events up to the card's own parents; stop them here so a
  // click or form inside the drawer never reaches the row, draggable or form
  // the card was opened from.
  const stop = (event: React.SyntheticEvent) => event.stopPropagation();
  return createPortal(
    <dialog ref={dialog} aria-label={label} className={["card-detail-drawer task-workspace", className].join(" ")}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onPointerDown={event => { event.stopPropagation(); backdropPointer.current = outside(event); }}
      onClick={event => {
        event.stopPropagation();
        if (backdropPointer.current && outside(event)) onClose();
        backdropPointer.current = false;
      }}
      onSubmit={stop} onDoubleClick={stop} onDragStart={stop} onDrop={stop} onDragOver={stop}
      onMouseDown={stop} onKeyUp={stop}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key !== "Tab") return;
        const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
          "a[href], button, input, select, textarea, summary, [tabindex]",
        )).filter(node => node.tabIndex >= 0 && !node.matches(":disabled") && node.getClientRects().length);
        if (event.shiftKey && document.activeElement === controls[0]) {
          event.preventDefault();
          controls.at(-1)?.focus();
        } else if (!event.shiftKey && document.activeElement === controls.at(-1)) {
          event.preventDefault();
          controls[0]?.focus();
        }
      }}>
      {children}
    </dialog>,
    host,
  );
}
