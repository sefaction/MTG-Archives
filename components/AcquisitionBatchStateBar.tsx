import {acquisitionBatchSegments, type AcquisitionBatchStates} from "@/lib/acquisition-batch-state";

const format = (count: number) => count.toLocaleString("en-US");
// Keep literal classes in a scanned component so every stage ships its color.
const colors = {queued: "bg-blue-500", evaluated: "bg-amber-400", confirmed: "bg-violet-500",
  inventory: "bg-emerald-500", ignored: "bg-slate-400"} as const;

export function AcquisitionBatchStateBar({total, states}: {total: number; states: AcquisitionBatchStates}) {
  const segments = acquisitionBatchSegments(total, states).map(stage => ({...stage, color: colors[stage.key]}));
  const summary = segments.map(stage => `${format(stage.count)} ${stage.label.toLowerCase()}`).join(", ");
  return <figure aria-label="Batch card states" className="min-w-0 space-y-2" data-saved-total={total}>
    <figcaption className="text-sm"><span className="font-semibold tabular-nums">{format(total)}</span> saved cards</figcaption>
    <div className="flex h-2.5 overflow-hidden rounded bg-[var(--app-control)]" role="img"
      aria-label={`${format(total)} saved cards: ${summary}`}>
      {segments.map(stage => <span key={stage.key} data-state={stage.key} data-count={stage.count}
        className={`shrink-0 transition-[width] duration-300 ease-out motion-reduce:transition-none ${stage.color}`}
        style={{width: `${stage.width}%`}} title={`${stage.label}: ${format(stage.count)}`} />)}
    </div>
    {/* One compact legend line, like the batch view's chips. */}
    <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
      {segments.map(stage => <div key={stage.key} className="flex min-w-0 items-center gap-1.5" data-state-label={stage.key}>
        <dt className="flex items-center gap-1.5 text-[var(--app-muted)]">
          <span className={`h-2 w-2 shrink-0 rounded-sm ${stage.color}`} aria-hidden="true" />
          <span>{stage.label}</span>
        </dt>
        <dd className="font-semibold tabular-nums">{format(stage.count)}</dd>
      </div>)}
    </dl>
  </figure>;
}
