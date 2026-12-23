import { ScannerRecoveryPanel } from "@/components/ScannerRecoveryPanel";
import { acquisitionPhaseLabel } from "@/lib/acquisition-phase-label";
import { ScannerNoFeedForm } from "@/components/ScannerNoFeedForm";
import { ServerListPagination } from "@/components/ServerListPagination";
import { listPageInfo, listPageSize } from "@/lib/list-browse";
import { ViewerTime } from "@/components/ViewerTime";
import { Nav } from "@/components/Nav";
import { ImportTaskNav } from "@/components/ImportTaskNav";
import { AcquisitionBatchActions } from "@/components/AcquisitionBatchActions";
import { AcquisitionBatchRefresh } from "@/components/AcquisitionBatchRefresh";
import { AcquisitionRerunControl } from "@/components/AcquisitionRerunControl";
import {AcquisitionBatchStateBar} from "@/components/AcquisitionBatchStateBar";
import { requireLogin, isAdminModeEnabled } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { batchDashboardQuery, getAcquisitionBatchDashboard } from "@/lib/acquisition-batch-dashboard";
import { filterButtonClass as button, filterInputClass as input, filterPanelClass as panel, filterPrimaryButtonClass as primary } from "@/components/filterStyles";
import { SectionTabs } from "@/components/TradeViewTabs";
import { BrowseSubmitButton } from "@/components/feedback/BrowseSubmitButton";
export const dynamic = "force-dynamic";
const views = [{id: "pending", label: "Pending"}, {id: "all", label: "All batches"}, {id: "closed", label: "Closed"}, {id: "cancelled", label: "Cancelled"}, {id: "trash", label: "Trash"}];
const format = (count: number) => count.toLocaleString("en-US");

export default async function BatchDashboardPage({searchParams}: {searchParams: Promise<{view?: string; q?: string; page?: string; pageSize?: string}>}) {
  const user = await requireLogin(), params = await searchParams;
  const query = batchDashboardQuery.parse({ ...params, pageSize: listPageSize(params.pageSize, user.listPageSize ?? 25) });
  const data = await getAcquisitionBatchDashboard(prisma, {userId: user.id, adminMode: await isAdminModeEnabled(user)}, query);
  const href = (view: string, page = 1) => `/imports/batches?${new URLSearchParams({view, q: query.q, pageSize: String(query.pageSize), page: String(page)})}`;
  return <main className="min-w-0 p-3 sm:p-6 space-y-4">
    <Nav />
    <ImportTaskNav selected="batches" />
    <div className="flex flex-wrap justify-between items-start gap-3"><div><h1 className="collection-heading">Scan batches</h1>
      <p className="text-sm text-[var(--app-muted)]">{format(data.totals.pending)} {data.totals.pending === 1 ? "batch needs" : "batches need"} closing out · {format(data.totals.batches)} saved {data.totals.batches === 1 ? "batch" : "batches"}</p></div>
      <a className={primary} href="/imports/scan?input=scanner#new-scan-batch">New scanner batch</a></div>
    <AcquisitionBatchRefresh />
    <section aria-label="Card totals" className="grid grid-cols-2 lg:grid-cols-6 gap-3">
      {([ ["Saved cards", data.totals.captured], ["Evaluated", data.totals.evaluated], ["Assigned to storage", data.totals.assigned], ["Confirmed matches", data.totals.confirmed], ["Added to Inventory", data.totals.added], ["Ignored", data.totals.ignored] ] as const).map(([label, count]) =>
        <div key={label} className={`${panel} p-3`}><p className="text-xs text-[var(--app-muted)]">{label}</p><p className="text-2xl font-semibold tabular-nums">{format(count)}</p></div>)}
    </section>
    <details className="text-sm text-[var(--app-muted)]"><summary className="cursor-pointer">What the totals mean</summary>
      <p className="mt-2">These totals add up across steps: confirmed and added cards also count as evaluated, and assigned to storage means a batch destination was chosen. Each batch&apos;s bar counts every saved card once, as Checking, To review, Ready to add, Added or Ignored. Totals exclude Trash; retries do not count as more cards.</p></details>
    <section aria-label="Batch list" className="space-y-3">
      <SectionTabs label="Batch status" active={query.view} options={views.map(view => ({ value: view.id, label: view.label, href: href(view.id) }))} fullPage />
      <form className="flex flex-wrap items-end gap-2"><input type="hidden" name="view" value={query.view} />
        <label className="flex-1 min-w-0 text-sm">Find a batch<input name="q" defaultValue={query.q} maxLength={100} placeholder="Batch number, storage or owner" className={`${input} block w-full mt-1`} /></label>
        <BrowseSubmitButton className={button} pendingLabel="Searching…">Search</BrowseSubmitButton>{query.q && <a href={href(query.view).replace(/q=[^&]*/, "q=")} className={button}>Clear</a>}
      </form>
      <p className="text-sm text-[var(--app-muted)]">{format(data.total)} {query.view === "trash" ? data.total === 1 ? "batch in Trash" : "batches in Trash" : data.total === 1 ? "matching batch" : "matching batches"}</p>
      {query.view === "trash" && <p className={`${panel} p-3 text-sm`}>Trash normally keeps batches recoverable for seven days. When scan-photo storage approaches its limit, trashed batches may be permanently removed sooner. Inventory additions and their receipts are kept. A scanner load already accepted must finish saving before cleanup can run.</p>}
      {!data.rows.length && <div className={`${panel} p-5 space-y-2`}>
        <p>{query.q ? "No batches match this search." : query.view === "pending" ? "No batches need closing out." : "No batches found."}</p>
        {query.q ? <a className="underline text-sm" href={href(query.view).replace(/q=[^&]*/, "q=")}>Clear the search</a>
          : query.view !== "trash" ? <a className="underline text-sm" href="/imports/scan?input=scanner#new-scan-batch">Start a scanner batch</a> : null}
      </div>}
      {data.rows.map(batch => <article key={batch.id} aria-label={`Batch ${batch.batchNumber}`} className={`${panel} p-3 space-y-2`}>
        <div className="flex flex-wrap gap-2 items-start justify-between"><div className="min-w-0"><h2 className="font-semibold text-lg">Batch {batch.batchNumber}</h2>
          <p className="text-sm break-words">{batch.location ?? "Storage unavailable"}{batch.section ? ` / ${batch.section}` : ""} · {batch.owner}</p></div>
          <span className="rounded border border-[var(--app-border)] px-2 py-1 text-xs">{batch.trashed ? "In Trash" : batch.cancelled ? batch.draining ? "Cancelled · waiting for scanner" : "Cancelled" : !batch.pending ? "Closed" : ["PAUSED", "CAPTURING", "STOPPING"].includes(batch.phase) ? acquisitionPhaseLabel(batch.phase) : "Needs review"}</span></div>
        <AcquisitionBatchStateBar total={batch.captured} states={batch.states} />
        {/* The bar already counts each state; only processing problems need their own line. */}
        {!batch.cancelled && !batch.trashed && batch.pending && batch.failed ? <p className="text-sm">{format(batch.failed)} {batch.failed === 1 ? "card needs" : "cards need"} processing attention</p> : null}
        {batch.trashExpiresAt && batch.trashed && <p className="text-sm">Restore before <ViewerTime value={batch.trashExpiresAt} />.</p>}
        <div className="flex flex-wrap items-start gap-3">{!batch.trashed && <a href={`/imports/scan?batch=${encodeURIComponent(batch.id)}`} className={button}>{batch.cancelled ? "View saved cards" : batch.pending ? "Resume review" : "View batch"}</a>}
          {batch.credentialRecoveryRunId && <ScannerRecoveryPanel key={"recovery-"+batch.credentialRecoveryRunId} runId={batch.credentialRecoveryRunId} />}
          {batch.uncertainScannerRunId && <ScannerNoFeedForm key={batch.uncertainScannerRunId} runId={batch.uncertainScannerRunId} />}
          <AcquisitionBatchActions id={batch.id} batchNumber={batch.batchNumber} cancelled={batch.cancelled} trashed={batch.trashed} draining={batch.draining}
            closed={!batch.pending && !batch.cancelled} /></div>
      </article>)}
      <ServerListPagination label="Scan batches" ariaLabel="Batch pages" path="/imports/batches"
        query={{ view: query.view, q: query.q, pageSize: String(query.pageSize) }}
        page={listPageInfo(data.total, data.page, query.pageSize)} rememberSize />
    </section>
    <details className={`${panel} p-3`}><summary className="cursor-pointer font-medium">Recognition tools for my batches</summary><AcquisitionRerunControl scope="MINE" /></details>
  </main>;
}
