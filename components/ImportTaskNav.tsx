import type { ReactNode } from "react";
import { cn, filterButtonClass } from "./filterStyles";

const methods = [
  { id: "scan", label: "Scan cards", href: "/imports/scan?input=scanner" },
  { id: "add", label: "Add one card", href: "/imports?view=add" },
  { id: "csv", label: "Import a file", href: "/imports?view=csv" },
];

const otherTasks = [
  { id: "batches", label: "Scan batches", href: "/imports/batches" },
  { id: "history", label: "CSV import history", href: "/imports?view=history#import-history" },
  { id: "export", label: "Export inventory", href: "/imports?view=export" },
  { id: "camera", label: "Camera", href: "/imports/scan?input=camera" },
  { id: "photos", label: "Upload photos", href: "/imports/scan?input=photos" },
];

export function ImportTaskNav({ selected, children }: { selected: string; children?: ReactNode }) {
  if (selected === "home") {
    return (
      <nav aria-label="Import tasks" className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-3">
          {methods.map(({ id, label, href }) => (
            <a key={id} href={href} className="add-method">{label}<span aria-hidden="true">&rarr;</span></a>
          ))}
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {otherTasks.map(({ id, label, href }) => <a key={id} className="app-nav-link" href={href}>{label}</a>)}
        </div>
      </nav>
    );
  }
  return (
    <nav aria-label="Import tasks" className="flex flex-wrap items-start gap-3">
      <a className={filterButtonClass} href="/imports">All add methods</a>
      <details>
        <summary className={cn(filterButtonClass, "cursor-pointer")}>Change task</summary>
        <div className="mt-2 flex max-w-2xl flex-wrap gap-2">
          {[...methods, ...otherTasks].map(({ id, label, href }) => (
            <a key={id} href={href} aria-current={selected === id ? "page" : undefined} className="app-nav-link">{label}</a>
          ))}
          {children}
        </div>
      </details>
    </nav>
  );
}
