"use client";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { filterButtonClass, filterPanelClass } from "./filterStyles";

export function ScanToolbar({ children, label = "Batch progress" }: { children: ReactNode; label?: string }) {
  const bar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const element = bar.current;
    if (!element) return;
    function measure() {
      if (!element) return;
      const height = Math.ceil(element.getBoundingClientRect().height);
      // Keep the review usable on a short screen or at high zoom.
      const tall = height > window.innerHeight * .4;
      element.toggleAttribute("data-tall", tall);
      element.parentElement?.style.setProperty("--scan-toolbar-offset", `${tall ? 8 : height + 8}px`);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      element.parentElement?.style.removeProperty("--scan-toolbar-offset");
    };
  }, []);
  return <section ref={bar} className={filterPanelClass + " scan-workspace-toolbar"} aria-label={label}>{children}</section>;
}

export function ScanSectionButton({ target, children }: { target: string; children: ReactNode }) {
  return <button type="button" className={filterButtonClass} onClick={() => {
    const section = document.getElementById(target);
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({ block: "start" });
  }}>{children}</button>;
}
