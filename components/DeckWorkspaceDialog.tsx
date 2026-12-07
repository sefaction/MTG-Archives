"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

/** Native modal keeps keyboard focus and scrolling inside the active task. */
export function DeckWorkspaceDialog({
  title,
  onClose,
  children,
  dismissible = true,
  closeOnBackdrop = false,
  workspace = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  dismissible?: boolean;
  closeOnBackdrop?: boolean;
  workspace?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const backdropPointer = useRef(false);
  function isOutside(event: { clientX: number; clientY: number }) {
    const bounds = ref.current?.getBoundingClientRect();
    return Boolean(
      bounds &&
        (event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom),
    );
  }
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog?.close();
      document.body.style.overflow = previousOverflow;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (dismissible) onClose();
      }}
      onPointerDown={(event) => {
        backdropPointer.current =
          event.target === event.currentTarget && isOutside(event);
      }}
      onClick={(event) => {
        if (
          closeOnBackdrop &&
          dismissible &&
          backdropPointer.current &&
          event.target === event.currentTarget &&
          isOutside(event)
        )
          onClose();
        backdropPointer.current = false;
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            "a[href], button, input, select, textarea, summary, [tabindex]",
          ),
        ).filter(
          (node) =>
            node.tabIndex >= 0 &&
            !node.matches(":disabled") &&
            node.getClientRects().length > 0,
        );
        const first = controls[0];
        const last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
      className={`deck-task-dialog overflow-y-auto border border-[var(--app-border)] bg-[var(--app-surface)] p-4 text-[var(--app-text)] backdrop:bg-black/60 ${workspace
        ? "m-auto max-h-[94dvh] w-[min(56rem,96vw)] max-w-none rounded-lg sm:p-6"
        : "m-0 ml-auto h-dvh max-h-dvh w-full max-w-2xl"}`}
    >
      <header className="mb-4 flex items-start justify-between gap-3">
        <h2 id={titleId} className="min-w-0 break-words text-lg font-semibold">
          {title}
        </h2>
        <button
          type="button"
          autoFocus
          disabled={!dismissible}
          onClick={onClose}
          className="deck-workspace-button shrink-0"
        >
          Close
        </button>
      </header>
      {children}
    </dialog>
  );
}
