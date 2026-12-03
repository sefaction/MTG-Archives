# Scanning and imports controls

[Control index](../CONTROLS.md)

## app/decks/[deckId]/import/page.tsx

Possible routes: /decks/[deckId]/import

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [36](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/import/page.tsx#L36) | Navigate (Link) | Back to deck | {`/decks/${deck.id}`} | Destination, active state, Back |

## app/imports/batches/page.tsx

Possible routes: /imports/batches

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [23](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/batches/page.tsx#L23) | Navigate (a) | New scanner batch | /imports/scan?input=scanner#new-scan-batch | Destination, active state, Back |
| [31](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/batches/page.tsx#L31) | Disclosure (summary) | What the totals mean |  | Expanded state, keyboard, focus |
| [34](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/batches/page.tsx#L34) | Navigate (a) | {view.label} | {href(view.id)} | Destination, active state, Back |
| [37](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/batches/page.tsx#L37) | Field (input) | Batch number, storage or owner | q | Visible label, default, validation |
| [38](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/batches/page.tsx#L38) | Action (button) | Search |  | Name, enabled state, result, focus |
| [38](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/batches/page.tsx#L38) | Navigate (a) | Clear | {href(query.view).replace(/q=[^&]*/, "q=")} | Destination, active state, Back |
| [50](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/batches/page.tsx#L50) | Navigate (a) | {batch.cancelled ? "View saved cards" : "Open batch"} | {`/imports/scan?batch=${encodeURIComponent(batch.id)}`} | Destination, active state, Back |
| [53](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/batches/page.tsx#L53) | Navigate (a) | Previous | {href(query.view, data.page - 1)} | Destination, active state, Back |
| [54](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/batches/page.tsx#L54) | Navigate (a) | Next | {href(query.view, data.page + 1)} | Destination, active state, Back |

## app/imports/corrections/page.tsx

Possible routes: /imports/corrections

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [13](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/corrections/page.tsx#L13) | Navigate (a) | Back to Scan cards | /imports/scan | Destination, active state, Back |

## app/imports/page.tsx

Possible routes: /imports

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [1318](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1318) | Navigate (a) | Current import | #import-review | Destination, active state, Back |
| [1322](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1322) | Navigate (a) | Sample CSV | /api/imports/sample | Destination, active state, Back |
| [1329](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1329) | Navigate (a) | Batch review | {buildImportReviewUrl(selectedBatch.id)} | Destination, active state, Back |
| [1401](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1401) | Field (select) | {players.map((p) =&gt; ( {p.displayName} ))} | selectedPlayerId | Visible label, default, validation |
| [1407](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1407) | Choice (option) | {p.displayName} | {p.id} | Visible label, default, validation |
| [1425](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1425) | Field (select) | Add quantities to existing matching inventory item Create separate inventory rows where possible | duplicateBehavior | Visible label, default, validation |
| [1429](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1429) | Choice (option) | Add quantities to existing matching inventory item | add | Visible label, default, validation |
| [1432](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1432) | Choice (option) | Create separate inventory rows where possible | separate | Visible label, default, validation |
| [1435](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1435) | Choice (option) | Preview only | preview | Visible label, default, validation |
| [1440](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1440) | Field (input) | CSV file | csvFile | Visible label, default, validation |
| [1448](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1448) | Submit (SubmitButton) | Preview Import |  | Verb, pending, receipt, retry |
| [1458](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1458) | Navigate (a) | Full history | /imports?view=history#import-history | Destination, active state, Back |
| [1467](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1467) | Navigate (a) | {batch.filename} {batch.status} {batch.createdAt.toLocaleString()} -{" "} {batch.selectedPlayer. | {`${buildImportReviewUrl(batch.id)}#import-review`} | Destination, active state, Back |
| [1537](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1537) | Navigate (a) | {batch.filename} | {`/imports?batchId=${batch.id}`} | Destination, active state, Back |
| [1555](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1555) | Disclosure (summary) | Actions |  | Expanded state, keyboard, focus |
| [1557](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1557) | Navigate (a) | Open review | {`${buildImportReviewUrl(batch.id)}#import-review`} | Destination, active state, Back |
| [1569](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1569) | Submit (SubmitButton) | Clear this history |  | Verb, pending, receipt, retry |
| [1590](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1590) | Field (input) | Type DELETE IMPORT | confirmation | Show scope and consequence, cancel safely |
| [1595](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1595) | Submit (SubmitButton) | Undo import |  | Verb, pending, receipt, retry |
| [1646](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1646) | Disclosure (summary) | Undo most recent import |  | Expanded state, keyboard, focus |
| [1662](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1662) | Field (input) | Type DELETE IMPORT | confirmation | Show scope and consequence, cancel safely |
| [1667](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1667) | Submit (SubmitButton) | Undo latest import |  | Verb, pending, receipt, retry |
| [1677](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1677) | Disclosure (summary) | Clear preview / failed imports |  | Expanded state, keyboard, focus |
| [1685](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1685) | Submit (SubmitButton) | Confirm clear preview / failed |  | Verb, pending, receipt, retry |
| [1694](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1694) | Disclosure (summary) | Clear all import history |  | Show scope and consequence, cancel safely |
| [1702](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1702) | Submit (SubmitButton) | Confirm delete history |  | Show scope and consequence, cancel safely |
| [1719](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1719) | Submit (SubmitButton) | Retry unresolved rows | mode | Verb, pending, receipt, retry |
| [1727](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1727) | Submit (SubmitButton) | Deep resolve unresolved rows | mode | Verb, pending, receipt, retry |
| [1751](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1751) | Submit (SubmitButton) | Clear my import history |  | Verb, pending, receipt, retry |
| [1809](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1809) | Navigate (a) | Review &amp; commit | #import-commit | Destination, active state, Back |
| [1813](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1813) | Navigate (a) | View Inventory | {inventoryLink} | Destination, active state, Back |
| [1817](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1817) | Navigate (a) | Back to history | /imports?view=history | Destination, active state, Back |
| [1835](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1835) | Submit (SubmitButton) | {selectedResolutionJob && ["FAILED", "STALE"].includes(selectedResolutionJob.status) ? "Resume R |  | Verb, pending, receipt, retry |
| [1865](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1865) | Submit (SubmitButton) | Cancel Resolution |  | Verb, pending, receipt, retry |
| [1874](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1874) | Navigate (a) | Review unresolved rows | {buildImportReviewUrl(selectedBatch.id, { status: activeReviewFilter, q: reviewSearch, resolveI | Destination, active state, Back |
| [1887](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1887) | Disclosure (summary) | Batch maintenance |  | Expanded state, keyboard, focus |
| [1895](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1895) | Submit (SubmitButton) | Delete history only |  | Show scope and consequence, cancel safely |
| [1935](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1935) | Field (input) | Type DELETE IMPORT | confirmation | Show scope and consequence, cancel safely |
| [1940](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1940) | Submit (SubmitButton) | Undo import quantities |  | Verb, pending, receipt, retry |
| [1960](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1960) | Field (input) | Card, raw row, set, collector #, error, location… | q | Visible label, default, validation |
| [1967](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1967) | Action (button) | Search |  | Name, enabled state, result, focus |
| [1969](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1969) | Navigate (a) | Clear search | {buildImportReviewUrl(selectedBatch.id, { status: activeReviewFilter, })} | Destination, active state, Back |
| [1987](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L1987) | Navigate (a) | {filter.label} {count} | {buildImportReviewUrl(selectedBatch.id, { status: filter.key, q: reviewSearch, })} | Destination, active state, Back |
| [2003](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2003) | Navigate (a) | Needs review / unresolved only | {buildImportReviewUrl(selectedBatch.id, { status: "unresolved", q: reviewSearch, })} | Destination, active state, Back |
| [2104](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2104) | Navigate (a) | {actionLabel} | {buildImportReviewUrl(selectedBatch.id, { status: activeReviewFilter, q: reviewSearch, resolveI | Destination, active state, Back |
| [2131](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2131) | Submit (SubmitButton) | Retry row | mode | Verb, pending, receipt, retry |
| [2160](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2160) | Submit (SubmitButton) | Unskip |  | Verb, pending, receipt, retry |
| [2185](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2185) | Submit (SubmitButton) | Skip |  | Verb, pending, receipt, retry |
| [2209](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2209) | Disclosure (summary) | Identification progress and diagnostics |  | Expanded state, keyboard, focus |
| [2222](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2222) | Disclosure (summary) | All row counts and warnings |  | Expanded state, keyboard, focus |
| [2316](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2316) | Choice (option) | {section} | {section} | Visible label, default, validation |
| [2319](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2319) | Submit (SubmitButton) | {unresolvedCount &gt; 0 ? "Commit Ready Cards" : "Commit Import"} |  | Verb, pending, receipt, retry |
| [2353](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2353) | Navigate (a) | Close | {`${buildImportReviewUrl(selectedBatch.id, { status: activeReviewFilter, q: reviewSearch, })}#i | Destination, active state, Back |
| [2402](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2402) | Disclosure (summary) | View Attempts |  | Expanded state, keyboard, focus |
| [2443](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2443) | Field (input) | Quantity | quantity | Visible label, default, validation |
| [2453](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2453) | Field (select) | nonfoil foil etched | foilStatus | Visible label, default, validation |
| [2458](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2458) | Choice (option) | nonfoil | NONFOIL | Visible label, default, validation |
| [2459](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2459) | Choice (option) | foil | FOIL | Visible label, default, validation |
| [2460](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2460) | Choice (option) | etched | ETCHED | Visible label, default, validation |
| [2465](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2465) | Field (input) | Condition | condition | Visible label, default, validation |
| [2475](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2475) | Field (input) | Language | language | Visible label, default, validation |
| [2483](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2483) | Field (input) | Notes / row warning | rowNote | Visible label, default, validation |
| [2491](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2491) | Field (input) | Card notes | notes | Visible label, default, validation |
| [2497](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2497) | Submit (SubmitButton) | Save Row Edits |  | Verb, pending, receipt, retry |
| [2512](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2512) | Field (input) | Card name or Scryfall query, e.g. command tower set:c20 | resolverQ | Visible label, default, validation |
| [2518](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2518) | Action (button) | Search |  | Name, enabled state, result, focus |
| [2574](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/page.tsx#L2574) | Submit (SubmitButton) | Select |  | Verb, pending, receipt, retry |

## app/imports/scan/page.tsx

Possible routes: /imports/scan

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [53](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/scan/page.tsx#L53) | Navigate (a) | Back to Add &amp; export | /imports | Destination, active state, Back |
| [59](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/scan/page.tsx#L59) | Navigate (a) | Correction photos | /imports/corrections | Destination, active state, Back |
| [61](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/imports/scan/page.tsx#L61) | Disclosure (summary) | Scanner connection &amp; setup |  | Expanded state, keyboard, focus |

## components/AcquisitionBatchActions.tsx

Possible routes: /imports/batches

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [26](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionBatchActions.tsx#L26) | Action (button) | Restore batch | {() =&gt; run("restore")} | Show scope and consequence, cancel safely |
| [27](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionBatchActions.tsx#L27) | Action (button) | Resume processing | {() =&gt; run("resume-processing")} | Name, enabled state, result, focus |
| [28](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionBatchActions.tsx#L28) | Action (button) | Cancel batch | {() =&gt; setConfirm("cancel")} | Name, enabled state, result, focus |
| [29](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionBatchActions.tsx#L29) | Action (button) | Move to Trash | {() =&gt; setConfirm("trash")} | Name, enabled state, result, focus |
| [37](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionBatchActions.tsx#L37) | Action (button) | {busy ? "Saving…" : confirm === "trash" ? "Confirm move to Trash" : "Confirm cancel batch"} | {() =&gt; run(confirm)} | Name, enabled state, result, focus |
| [38](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionBatchActions.tsx#L38) | Action (button) | Keep batch | {() =&gt; setConfirm(null)} | Name, enabled state, result, focus |

## components/AcquisitionBatchRefresh.tsx

Possible routes: /imports/batches

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [18](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionBatchRefresh.tsx#L18) | Action (button) | {busy ? "Updating…" : "Refresh batches"} | {() =&gt; start(() =&gt; router.refresh())} | Name, enabled state, result, focus |
| [19](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionBatchRefresh.tsx#L19) | Field (input) | setAutomatic(event.target.checked)} /&gt; Update automatically | {event =&gt; setAutomatic(event.target.checked)} | Visible label, default, validation |

## components/AcquisitionBulkReview.tsx

Possible routes: /imports/scan

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [160](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionBulkReview.tsx#L160) | Action (button) | Bulk Confirm Match | {() =&gt; void preview()} | Name, enabled state, result, focus |
| [168](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionBulkReview.tsx#L168) | Action (button) | Continue original confirmations | {() =&gt; void confirm(true)} | Name, enabled state, result, focus |
| [173](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionBulkReview.tsx#L173) | Disclosure (summary) | Why {exclusions.length} {exclusions.length===1?"card needs":"cards need"} individual attention |  | Expanded state, keyboard, focus |
| [177](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionBulkReview.tsx#L177) | Action (button) | Inspect card {item.position} | {()=&gt;{close();onInspect?.(item.position);}} | Name, enabled state, result, focus |
| [185](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionBulkReview.tsx#L185) | Action (button) | Back to card list | {close} | Name, enabled state, result, focus |
| [190](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionBulkReview.tsx#L190) | Action (button) | Confirm {selected.length} selected {selected.length === 1 ? "match" : "matches"} | {() =&gt; void confirm()} | Name, enabled state, result, focus |
| [193](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionBulkReview.tsx#L193) | Action (button) | Reload proposals | {() =&gt; void preview()} | Name, enabled state, result, focus |
| [203](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionBulkReview.tsx#L203) | Field (input) | 0 \|\| !canSelect} onChange={event =&gt; { const checked = event.target.checked; selections.current.s | {event =&gt; { const checked = event.target.checked; selections.current.set(row.photoId, { printin | Visible label, default, validation |
| [210](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionBulkReview.tsx#L210) | Navigate (a) | Inspect or correct | {`#capture-card-${row.position}`} | Destination, active state, Back |
| [226](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionBulkReview.tsx#L226) | Action (button) | Load more matches | {() =&gt; setVisible(count =&gt; count + 12)} | Name, enabled state, result, focus |

## components/AcquisitionCapture.tsx

Possible routes: /imports/scan

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [826](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L826) | Navigate (a) | Manage correction photos | /imports/corrections | Destination, active state, Back |
| [862](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L862) | Field (input) | {setContinuousSections(e.target.checked);createKey.current="";}} /&gt; Fill sections one at a time  | {e=&gt;{setContinuousSections(e.target.checked);createKey.current="";}} | Visible label, default, validation |
| [867](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L867) | Action (button) | Stop section series | {()=&gt;{ setBusy(true); void request("/api/scanners/runs",{action:"stop-series",runId:initialSetu | Name, enabled state, result, focus |
| [874](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L874) | Field (input) | { setCustomLimit(e.target.checked); createKey.current = ""; }} /&gt; {" "} Set a batch limit (optio | {(e) =&gt; { setCustomLimit(e.target.checked); createKey.current = ""; }} | Visible label, default, validation |
| [888](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L888) | Field (input) | Cards in this batch {" "} { setQuantity(Number(e.target.value)); createKey.current = ""; }} /&gt; | {(e) =&gt; { setQuantity(Number(e.target.value)); createKey.current = ""; }} | Visible label, default, validation |
| [918](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L918) | Action (button) | {refreshingCapacity ? "Refreshing capacity…" : "Refresh capacity"} | {()=&gt;{setCapacityRevision(value=&gt;value+1);refreshCapacity(()=&gt;router.refresh());}} | Name, enabled state, result, focus |
| [921](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L921) | Disclosure (summary) | About capacity |  | Expanded state, keyboard, focus |
| [925](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L925) | Action (ScannerSourceFields) | ScannerSourceFields | {scannerChanged} | Name, enabled state, result, focus |
| [926](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L926) | Action (AcquisitionLanguageSelect) | {setNewLanguage(value);createKey.current="";}} disabled={busy\|\|checkingStart\|\|!!pendingScanner\|\| | {value=&gt;{setNewLanguage(value);createKey.current="";}} | Name, enabled state, result, focus |
| [931](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L931) | Action (AcquisitionOpenerSelect) | Who originally opened these cards. Leave Unknown if you do not know. | {setNewOpenerPlayerId} | Name, enabled state, result, focus |
| [936](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L936) | Action (button) | {checkingStart ? "Checking previous start…" : pendingScanner ? "Retry same scanner start" : scan | {() =&gt; void start()} | Name, enabled state, result, focus |
| [953](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L953) | Action (button) | Change scanner setup | {() =&gt; void changeScannerSetup()} | Name, enabled state, result, focus |
| [968](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L968) | Navigate (a) | Batch {r.batchNumber} · {r.phase.toLowerCase()} | {`/imports/scan?batch=${r.id}`} | Destination, active state, Back |
| [998](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L998) | Navigate (a) | Add all confirmed cards to Inventory | #scan-inventory | Destination, active state, Back |
| [1007](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1007) | Navigate (a) | Manage batch | {`/imports/batches?q=${progress.batchNumber}&view=all`} | Destination, active state, Back |
| [1008](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1008) | Action (button) | Batch settings | {() =&gt; { const settings = document.getElementById("scan-defaults") as HTMLDetailsElement \| null | Name, enabled state, result, focus |
| [1012](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1012) | Action (button) | Capture controls | {() =&gt; { const capture = document.getElementById("scan-capture") as HTMLDetailsElement \| null;  | Name, enabled state, result, focus |
| [1017](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1017) | Navigate (a) | Review saved cards | #scan-review | Destination, active state, Back |
| [1029](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1029) | Field (input) | Card size 0} onChange={event =&gt; chooseReviewScale(Number(event.target.value))} /&gt; {reviewScale}% | {event =&gt; chooseReviewScale(Number(event.target.value))} | Visible label, default, validation |
| [1033](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1033) | Action (button) | Reset card size | {() =&gt; chooseReviewScale(100)} | Show scope and consequence, cancel safely |
| [1049](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1049) | Disclosure (summary) | Batch activity and capacity |  | Expanded state, keyboard, focus |
| [1072](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1072) | Disclosure (summary) | Capture controls · {progress.phase.toLowerCase()} |  | Expanded state, keyboard, focus |
| [1080](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1080) | Action (video) | Card camera preview | {() =&gt; void video.current?.play()} | Name, enabled state, result, focus |
| [1093](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1093) | Field (select) | Photo · detect card border Card scan · preserve card edges | {(e) =&gt; setImageInputKind( acquisitionImageInputKindSchema.parse(e.target.value), ) } | Visible label, default, validation |
| [1103](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1103) | Choice (option) | Photo · detect card border | PHOTO | Visible label, default, validation |
| [1104](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1104) | Choice (option) | Card scan · preserve card edges | CARD_SCAN | Visible label, default, validation |
| [1114](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1114) | Action (button) | Open camera | {() =&gt; void openCamera()} | Name, enabled state, result, focus |
| [1119](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1119) | Action (button) | Take photo | {() =&gt; void capture()} | Name, enabled state, result, focus |
| [1126](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1126) | Action (button) | Close camera | {() =&gt; { stream.current?.getTracks().forEach((t) =&gt; t.stop()); stream.current = null; setCamera | Name, enabled state, result, focus |
| [1139](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1139) | Action (button) | Photo library | {() =&gt; { replacement.current = null; fileInput.current?.click(); }} | Name, enabled state, result, focus |
| [1150](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1150) | Action (button) | Start capture | {() =&gt; void control("START")} | Name, enabled state, result, focus |
| [1159](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1159) | Action (button) | Stop capture | {() =&gt; void control("STOP")} | Name, enabled state, result, focus |
| [1167](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1167) | Navigate (a) | New batch | {photoInput ? `/imports/scan?input=${photoInput}` : "/imports/scan"} | Destination, active state, Back |
| [1171](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1171) | Field (input) | Choose card photos | {(e) =&gt; void chooseFiles(e.target.files)} | Visible label, default, validation |
| [1186](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1186) | Action (button) | Stop adding photos | {() =&gt; { stopSelection.current = true; }} | Name, enabled state, result, focus |
| [1217](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1217) | Action (button) | Retry upload | {() =&gt; setUploads((all) =&gt; all.map((p) =&gt; p.key === row.key ? { ...p, status: "queued", error:  | Name, enabled state, result, focus |
| [1238](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1238) | Disclosure (summary) | Batch defaults: {progress.defaults.finish.toLowerCase()} · {progress.defaults.condition ?? "cond |  | Expanded state, keyboard, focus |
| [1257](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1257) | Action (button) | Back to matches | {() =&gt; { setInventoryOpen(false); requestAnimationFrame(() =&gt; scrollScanTarget(document.getElem | Name, enabled state, result, focus |
| [1272](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1272) | Action (button) | {layout === "focus" ? "Focused review" : "Two-column list"} | {() =&gt; { chooseReviewLayout(layout); }} | Name, enabled state, result, focus |
| [1280](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1280) | Action (button) | Previous cards | {() =&gt; showReviewPage(progress.pagination.page - 1)} | Name, enabled state, result, focus |
| [1283](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1283) | Action (button) | Next cards | {() =&gt; showReviewPage(progress.pagination.page + 1)} | Name, enabled state, result, focus |
| [1285](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1285) | Action (button) | Newest cards | {() =&gt; showReviewPage(progress.pagination.pages - 1)} | Name, enabled state, result, focus |
| [1288](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1288) | Field (input) | Go to page setPageChoice(event.target.value)} /&gt; | {event =&gt; setPageChoice(event.target.value)} | Visible label, default, validation |
| [1291](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1291) | Action (button) | Go | {() =&gt; showReviewPage(Number(pageChoice) - 1)} | Name, enabled state, result, focus |
| [1303](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1303) | Action (button) | {mode === "simple" ? "Simple" : "Advanced"} | {() =&gt; { setReviewMode(mode); try { localStorage.setItem( `mtg-acquisition-review-mode:${userId | Name, enabled state, result, focus |
| [1325](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1325) | Field (select) | Active cards ({reviewCounts.all}) Ignored ({reviewCounts.ignored}) Pending ({reviewCounts.awaiti | {(e) =&gt; { setReviewFilter(e.target.value as AcquisitionReviewFilter); setFocusedSlotId(null); / | Visible label, default, validation |
| [1337](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1337) | Choice (option) | Active cards ( {reviewCounts.all} ) | all | Visible label, default, validation |
| [1338](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1338) | Choice (option) | Ignored ( {reviewCounts.ignored} ) | ignored | Visible label, default, validation |
| [1339](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1339) | Choice (option) | Pending ( {reviewCounts.awaiting} ) | awaiting | Visible label, default, validation |
| [1342](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1342) | Choice (option) | Ready to preview ( {reviewCounts.ready} ) | ready | Visible label, default, validation |
| [1345](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1345) | Choice (option) | Added to Inventory ( {reviewCounts.added} ) | added | Visible label, default, validation |
| [1350](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1350) | Choice (option) | {acquisitionReviewProblemLabels[problem]} ( {problemCounts[problem]} ) | {problem} | Visible label, default, validation |
| [1364](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1364) | Disclosure (summary) | Review help |  | Expanded state, keyboard, focus |
| [1373](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1373) | Action (button) | Retry {pendingIgnore.current.action === "ignore" ? "Ignore" : "Restore"} | {() =&gt; { const pending = pendingIgnore.current; const slot = progress.slots.find(slot =&gt; slot.p | Show scope and consequence, cancel safely |
| [1380](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1380) | Action (button) | Undo | {() =&gt; { const slot = progress.slots.find(slot =&gt; slot.photos.some(photo =&gt; photo.id === undoIg | Name, enabled state, result, focus |
| [1389](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1389) | Action (button) | Previous card | {() =&gt; revealCard(filteredSlots[focusedIndex - 1].position)} | Name, enabled state, result, focus |
| [1392](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1392) | Action (button) | Next card | {() =&gt; revealCard(filteredSlots[focusedIndex + 1].position)} | Name, enabled state, result, focus |
| [1395](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1395) | Field (select) | {focusedSlot && focusedIndex Card {focusedSlot.position + 1} · outside filter } {!focusedSlot && | {event =&gt; { const slot = filteredSlots.find(slot =&gt; slot.id === event.target.value); if (slot)  | Visible label, default, validation |
| [1398](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1398) | Choice (option) | Card {focusedSlot.position + 1} · outside filter | {focusedSlot.id} | Visible label, default, validation |
| [1399](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1399) | Choice (option) | No matching cards |  | Visible label, default, validation |
| [1400](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1400) | Choice (option) | Card {slot.position + 1} · {slot.ignored ? "Ignored" : hasDraft(slot) ? "Unsaved correction" : s | {slot.id} | Visible label, default, validation |
| [1426](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1426) | Action (button) | Focus card {slot.position + 1} | {() =&gt; { chooseReviewLayout("focus"); revealCard(slot.position); }} | Name, enabled state, result, focus |
| [1432](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1432) | Action (button) | {slot.ignored ? "Restore scan" : reviewLayout === "focus" ? "Ignore and next" : "Ignore scan"} | {() =&gt; void changeIgnored(slot, slot.ignored ? "restore" : "ignore")} | Show scope and consequence, cancel safely |
| [1495](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1495) | Field (input) | {`Select card ${slot.position + 1} for Inventory`} | {(e) =&gt; setSelectedPhotos((ids) =&gt; e.target.checked ? [...new Set([...ids, photo.id])] : ids.fi | Visible label, default, validation |
| [1510](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1510) | Action (button) | Continue to Inventory | {() =&gt; { if (!canUsePhotos([photo.id])) { setError("Save or cancel this correction before conti | Name, enabled state, result, focus |
| [1528](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1528) | Action (button) | {photo ? "Retake" : "Add photo"} | {() =&gt; { if (camera && cameraReady) void capture(slot); else { replacement.current = slot; file | Name, enabled state, result, focus |
| [1561](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCapture.tsx#L1561) | Action (button) | Load more cards | {() =&gt; setVisibleCount((n) =&gt; n + 12)} | Name, enabled state, result, focus |

## components/AcquisitionCardRegionEditor.tsx

Possible routes: /imports/scan

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [45](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCardRegionEditor.tsx#L45) | Action (button) | {suggestedSource==="scanner"?"Use scanner outline":"Use reference outline"} | {()=&gt;{setRegion(suggestedRegion); setError("");}} | Name, enabled state, result, focus |
| [55](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCardRegionEditor.tsx#L55) | Action (button) | {`Card corner ${index + 1}`} |  | Name, enabled state, result, focus |
| [77](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCardRegionEditor.tsx#L77) | Action (button) | Apply boundary and recheck | {() =&gt; void save(region)} | Name, enabled state, result, focus |
| [78](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCardRegionEditor.tsx#L78) | Action (button) | Use automatic boundary | {() =&gt; void save(null)} | Name, enabled state, result, focus |
| [79](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCardRegionEditor.tsx#L79) | Action (button) | Cancel boundary changes | {cancel} | Name, enabled state, result, focus |

## components/AcquisitionCommitControls.tsx

Possible routes: /imports/scan

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [188](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCommitControls.tsx#L188) | Disclosure (summary) | Choose specific cards instead |  | Expanded state, keyboard, focus |
| [190](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCommitControls.tsx#L190) | Action (button) | Select reviewed cards | {() =&gt; { onSelect(eligible); setAllConfirmed(false); resetPreview(); }} | Name, enabled state, result, focus |
| [201](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCommitControls.tsx#L201) | Action (button) | Clear selection | {() =&gt; { onSelect([]); resetPreview(); }} | Name, enabled state, result, focus |
| [213](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCommitControls.tsx#L213) | Action (button) | Preview selected cards | {()=&gt;void prepare()} | Name, enabled state, result, focus |
| [228](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCommitControls.tsx#L228) | Navigate (a) | Go to capture controls | #scan-capture | Destination, active state, Back |
| [230](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCommitControls.tsx#L230) | Disclosure (summary) | Change destination |  | Expanded state, keyboard, focus |
| [246](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCommitControls.tsx#L246) | Action (button) | Prepare all confirmed cards | {()=&gt;void prepare(selected,true)} | Name, enabled state, result, focus |
| [265](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCommitControls.tsx#L265) | Action (button) | {busy ? "Adding..." : retrying ? "Retry Inventory addition" : `Add ${preview.count} ${preview.co | {() =&gt; void commit()} | Name, enabled state, result, focus |
| [296](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCommitControls.tsx#L296) | Disclosure (summary) | Check selected card details |  | Expanded state, keyboard, focus |
| [308](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCommitControls.tsx#L308) | Action (button) | Show more card details | {()=&gt;setDetailCount(count=&gt;count+100)} | Name, enabled state, result, focus |
| [319](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCommitControls.tsx#L319) | Field (input) | setConfirmOverfill(e.target.checked)} /&gt; I checked the available physical space. | {(e) =&gt; setConfirmOverfill(e.target.checked)} | Visible label, default, validation |
| [329](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCommitControls.tsx#L329) | Field (input) | Overfill reason setReason(e.target.value)} /&gt; | {(e) =&gt; setReason(e.target.value)} | Visible label, default, validation |
| [355](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionCommitControls.tsx#L355) | Navigate (a) | View scanned cards | /inventory?source=scan | Destination, active state, Back |

## components/AcquisitionLanguageSelect.tsx

Possible routes: /imports/scan

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [9](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionLanguageSelect.tsx#L9) | Field (select) | Use printing evidence {acquisitionBatchLanguages.map(language=&gt; {acquisitionLanguageLabels[langu | {event=&gt;onChange(event.target.value\|\|null)} | Visible label, default, validation |
| [11](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionLanguageSelect.tsx#L11) | Choice (option) | Use printing evidence |  | Visible label, default, validation |
| [12](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionLanguageSelect.tsx#L12) | Choice (option) | {acquisitionLanguageLabels[language]} | {language} | Visible label, default, validation |

## components/AcquisitionPhotoRecognition.tsx

Possible routes: Shared, indirect or currently unreferenced

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [110](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionPhotoRecognition.tsx#L110) | Disclosure (summary) | {result.status === "STRONG_MATCH" ? "Strong match" : "Possible"} : {" "} {result.proposals[0].ca |  | Expanded state, keyboard, focus |

## components/AcquisitionPrintingDetails.tsx

Possible routes: /imports/scan

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [74](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionPrintingDetails.tsx#L74) | Disclosure (summary) | Compare printing details |  | Expanded state, keyboard, focus |
| [76](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionPrintingDetails.tsx#L76) | Field (select) | Choose a face {candidates.map(c=&gt; {c.referenceFace===0?"Front":"Back"} )} | {e=&gt;setFace(e.target.value)} | Visible label, default, validation |
| [76](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionPrintingDetails.tsx#L76) | Choice (option) | Choose a face |  | Visible label, default, validation |
| [76](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionPrintingDetails.tsx#L76) | Choice (option) | {c.referenceFace===0?"Front":"Back"} | {c.referenceFace} | Visible label, default, validation |
| [77](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionPrintingDetails.tsx#L77) | Field (select) | {Object.keys(printingDetailBounds).map(name=&gt; {printingDetailLabels[name as Band]} )} | {e=&gt;setBand(e.target.value as Band)} | Visible label, default, validation |
| [77](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionPrintingDetails.tsx#L77) | Choice (option) | {printingDetailLabels[name as Band]} | {name} | Visible label, default, validation |

## components/AcquisitionRerunControl.tsx

Possible routes: /admin, /imports/batches

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [49](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionRerunControl.tsx#L49) | Action (button) | {active ? "Queueing rerun…" : scope === "ALL" ? "Re-run all users’ pending batches" : "Re-run my | {() =&gt; setConfirming(true)} | Name, enabled state, result, focus |
| [56](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionRerunControl.tsx#L56) | Action (button) | {busy ? "Submitting…" : retry ? "Retry same request" : "Confirm rerun"} | {() =&gt; void submit()} | Name, enabled state, result, focus |
| [58](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionRerunControl.tsx#L58) | Action (button) | Close | {() =&gt; {setConfirming(false); setError("");}} | Name, enabled state, result, focus |

## components/AcquisitionReviewControls.tsx

Possible routes: /imports/scan

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [99](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L99) | Field (select) | Unknown {value && !choices.some(choice =&gt; choice.id === value) && Unavailable player } {choices. | {event =&gt; onChange(event.target.value \|\| null)} | Visible label, default, validation |
| [101](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L101) | Choice (option) | Unknown |  | Visible label, default, validation |
| [102](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L102) | Choice (option) | Unavailable player | {value} | Visible label, default, validation |
| [103](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L103) | Choice (option) | {choice.displayName} | {choice.id} | Visible label, default, validation |
| [136](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L136) | Action (form) | Batch finish setFinish(e.target.value)} &gt; {finishes.map(([v, text]) =&gt; ( {text} ))} Batch condit | {async (event) =&gt; { event.preventDefault(); setBusy(true); setMessage(""); try { const saved =  | Name, enabled state, result, focus |
| [163](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L163) | Field (select) | {finishes.map(([v, text]) =&gt; ( {text} ))} | {(e) =&gt; setFinish(e.target.value)} | Visible label, default, validation |
| [169](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L169) | Choice (option) | {text} | {v} | Visible label, default, validation |
| [177](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L177) | Field (select) | Choose condition {conditions.map(([v, text]) =&gt; ( {text} ))} | {(e) =&gt; setCondition(e.target.value)} | Visible label, default, validation |
| [182](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L182) | Choice (option) | Choose condition |  | Visible label, default, validation |
| [184](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L184) | Choice (option) | {text} | {v} | Visible label, default, validation |
| [190](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L190) | Action (AcquisitionLanguageSelect) | Batch finish setFinish(e.target.value)} &gt; {finishes.map(([v, text]) =&gt; ( {text} ))} Batch condit | {setLanguage} | Name, enabled state, result, focus |
| [191](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L191) | Action (AcquisitionOpenerSelect) | Batch finish setFinish(e.target.value)} &gt; {finishes.map(([v, text]) =&gt; ( {text} ))} Batch condit | {setOpenerPlayerId} | Name, enabled state, result, focus |
| [192](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L192) | Action (button) | Save batch defaults |  | Name, enabled state, result, focus |
| [196](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L196) | Action (button) | Reload changed defaults | {() =&gt; { setFinish(defaults.finish); setCondition(defaults.condition ?? ""); setLanguage(defaul | Name, enabled state, result, focus |
| [603](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L603) | Action (button) | {!finishAvailable(value) ? `This printing is not available in ${label.toLowerCase()}.` : undefin | {() =&gt; { if (finish === value) return; markDirty(); setFinish(value); }} | Name, enabled state, result, focus |
| [625](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L625) | Action (form) | Card name { markDirty(); setQuery(e.target.value); }} /&gt; Set code { markDirty(); setSet(e.target | {async (e) =&gt; { e.preventDefault(); setBusy(true); setError(""); try { setMatches( await call&lt;A | Name, enabled state, result, focus |
| [648](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L648) | Field (input) | Card name { markDirty(); setQuery(e.target.value); }} /&gt; | {(e) =&gt; { markDirty(); setQuery(e.target.value); }} | Visible label, default, validation |
| [661](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L661) | Field (input) | Set code { markDirty(); setSet(e.target.value); }} /&gt; | {(e) =&gt; { markDirty(); setSet(e.target.value); }} | Visible label, default, validation |
| [672](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L672) | Field (input) | Collector number { markDirty(); setNumber(e.target.value); }} /&gt; | {(e) =&gt; { markDirty(); setNumber(e.target.value); }} | Visible label, default, validation |
| [682](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L682) | Action (button) | Find printing |  | Name, enabled state, result, focus |
| [710](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L710) | Field (input) | {`${card.name} · ${card.setCode.toUpperCase()} #${card.collectorNumber} (${card.lang ?? "unknown | {() =&gt; { markDirty(); setSelected(card); setFinish(finishForPrinting(finish as AcquisitionDefau | Visible label, default, validation |
| [755](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L755) | Action (button) | Back to suggestions | {() =&gt; setMatches(null)} | Name, enabled state, result, focus |
| [765](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L765) | Field (select) | {finishes.map(([v, text]) =&gt; ( {text} ))} | {(e) =&gt; { markDirty(); setFinish(e.target.value); }} | Visible label, default, validation |
| [774](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L774) | Choice (option) | {text} | {v} | Visible label, default, validation |
| [782](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L782) | Field (select) | Choose condition {conditions.map(([v, text]) =&gt; ( {text} ))} | {(e) =&gt; { markDirty(); setCondition(e.target.value); }} | Visible label, default, validation |
| [790](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L790) | Choice (option) | Choose condition |  | Visible label, default, validation |
| [792](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L792) | Choice (option) | {text} | {v} | Visible label, default, validation |
| [799](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L799) | Action (AcquisitionOpenerSelect) | {markDirty(); setOpenerPlayerId(value);}} /&gt; | {value =&gt; {markDirty(); setOpenerPlayerId(value);}} | Name, enabled state, result, focus |
| [804](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L804) | Field (input) | Card language { markDirty(); setLanguage(e.target.value); }} /&gt; | {(e) =&gt; { markDirty(); setLanguage(e.target.value); }} | Visible label, default, validation |
| [824](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L824) | Action (button) | Save card review | {() =&gt; void submit("accept")} | Name, enabled state, result, focus |
| [837](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L837) | Action (button) | Save and next | {() =&gt; void submit("accept", true)} | Name, enabled state, result, focus |
| [839](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L839) | Action (button) | Next awaiting review | {onNextAwaiting} | Name, enabled state, result, focus |
| [840](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L840) | Action (button) | Keep pending | {() =&gt; void submit("pending")} | Name, enabled state, result, focus |
| [847](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L847) | Action (button) | Cancel changes | {() =&gt; void discardChanges()} | Name, enabled state, result, focus |
| [874](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L874) | Action (div) | {error && ( {error} void reload()}&gt; Reload review )} {draftWarning && {draftWarning} } {!simple  |  | Name, enabled state, result, focus |
| [888](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L888) | Action (button) | Reload review | {() =&gt; void reload()} | Name, enabled state, result, focus |
| [937](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L937) | Action (button) | Find printing manually | {openCorrection} | Name, enabled state, result, focus |
| [993](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L993) | Action (AcquisitionScannerLayoutControls) | AcquisitionScannerLayoutControls | {saved=&gt;setRecord(previous=&gt;previous?{...previous,scannerLayout:{...previous.scannerLayout!,sav | Name, enabled state, result, focus |
| [994](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L994) | Action (button) | Edit card boundary | {() =&gt; {setRegionEditing(true); onDirtyChange?.(photoId, true);}} | Name, enabled state, result, focus |
| [1033](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L1033) | Action (button) | {`Correct proposed printing for ${selected?.name ?? "this card"}`} | {openCorrection} | Name, enabled state, result, focus |
| [1159](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L1159) | Action (button) | {record.review && !draftDirty ? "Next awaiting review" : draftDirty ? "Save and next" : "Confirm | {() =&gt; record.review && !draftDirty ? onNextAwaiting?.() : void submit("accept", true)} | Name, enabled state, result, focus |
| [1164](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L1164) | Action (button) | {record.review && !draftDirty ? canConfirm ? "Confirmed" : "Needs details" : draftDirty ? "Save  | {() =&gt; void submit("accept")} | Name, enabled state, result, focus |
| [1174](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L1174) | Action (button) | Correct | {openCorrection} | Name, enabled state, result, focus |
| [1184](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L1184) | Action (button) | Cancel changes | {() =&gt; void discardChanges()} | Name, enabled state, result, focus |
| [1188](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionReviewControls.tsx#L1188) | Action (button) | Next awaiting review | {onNextAwaiting} | Name, enabled state, result, focus |

## components/AcquisitionScanInspection.tsx

Possible routes: /imports/scan

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [276](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionScanInspection.tsx#L276) | Action (button) | Retry scan image | {() =&gt; setRetry((n) =&gt; n + 1)} | Name, enabled state, result, focus |
| [283](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionScanInspection.tsx#L283) | Disclosure (summary) | First readings from your original |  | Expanded state, keyboard, focus |
| [297](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionScanInspection.tsx#L297) | Action (button) | {label} | {() =&gt; setView(key)} | Name, enabled state, result, focus |
| [308](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionScanInspection.tsx#L308) | Action (button) | Inspect other direction | {() =&gt; setReverse((v) =&gt; !v)} | Name, enabled state, result, focus |
| [345](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionScanInspection.tsx#L345) | Navigate (a) | Open original photo | {src} | Destination, active state, Back |
| [531](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionScanInspection.tsx#L531) | Disclosure (summary) | All OCR text and reading directions |  | Expanded state, keyboard, focus |
| [550](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionScanInspection.tsx#L550) | Disclosure (summary) | Printed anchors searched near the saved outline |  | Expanded state, keyboard, focus |
| [560](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionScanInspection.tsx#L560) | Disclosure (summary) | OCR through the inferred scanner outline |  | Expanded state, keyboard, focus |
| [573](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionScanInspection.tsx#L573) | Disclosure (summary) | Whole-photo OCR (unlocalized) |  | Expanded state, keyboard, focus |

## components/AcquisitionScannerLayoutControls.tsx

Possible routes: /imports/scan

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [26](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionScannerLayoutControls.tsx#L26) | Action (button) | Reuse outline for future scans | {()=&gt;void change(false)} | Name, enabled state, result, focus |
| [27](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AcquisitionScannerLayoutControls.tsx#L27) | Action (button) | Remove saved scanner layout | {()=&gt;void change(true)} | Name, enabled state, result, focus |

## components/DeckImportPanel.tsx

Possible routes: /decks/[deckId]/import

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [415](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L415) | Disclosure (summary) | Example format and printing details |  | Expanded state, keyboard, focus |
| [432](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L432) | Field (textarea) | { "Mainboard\n1 Arcane Signet\n1 Sol Ring\n\nCommander\n1 Esika, God of the Tree" } | {(event) =&gt; setText(event.target.value)} | Visible label, default, validation |
| [462](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L462) | Field (select) | Owned printing, then cheapest Owned printing only Cheapest printing only | {(event) =&gt; setResolutionPolicy( event.target.value as DeckImportResolutionPolicy, ) } | Visible label, default, validation |
| [472](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L472) | Choice (option) | Owned printing, then cheapest | owned-then-cheapest | Visible label, default, validation |
| [475](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L475) | Choice (option) | Owned printing only | owned-only | Visible label, default, validation |
| [476](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L476) | Choice (option) | Cheapest printing only | cheapest-only | Visible label, default, validation |
| [479](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L479) | Action (button) | {loading ? "Parsing..." : resolving ? "Resolving printings..." : "Parse and review"} | {resolveDecklist} | Name, enabled state, result, focus |
| [514](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L514) | Field (select) | Assign a commander | {(event) =&gt; updateLine(event.target.value, (line) =&gt; ({ ...line, section: DeckSection.COMMANDER | Visible label, default, validation |
| [525](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L525) | Choice (option) | Choose a card from this list… |  | Visible label, default, validation |
| [534](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L534) | Choice (option) | {line.parsedName} | {line.id} | Visible label, default, validation |
| [561](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L561) | Action (button) | Resolve unresolved entries | {resolveUnresolvedLines} | Name, enabled state, result, focus |
| [662](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L662) | Disclosure (summary) | Skipped section/header lines ( {skippedLines.length} ) |  | Expanded state, keyboard, focus |
| [676](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L676) | Action (form) | Commit mode setMode(event.target.value)} className={cn(filterSelectClass, "w-full min-w-0 max-w- | {preSubmit} | Name, enabled state, result, focus |
| [689](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L689) | Field (select) | Append / merge with existing cards Replace deck contents | {(event) =&gt; setMode(event.target.value)} | Visible label, default, validation |
| [695](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L695) | Choice (option) | Append / merge with existing cards | merge | Visible label, default, validation |
| [698](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L698) | Choice (option) | Replace deck contents | replace | Visible label, default, validation |
| [701](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L701) | Submit (SubmitButton) | {committing ? ( "Committing…" ) : ( &lt;&gt; Import {summary.readyToCommitTotalQuantity} deck-list cop |  | Verb, pending, receipt, retry |
| [764](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L764) | Field (input) | {`Include ${line.parsedName ?? `line ${line.lineNumber}`}`} | {(event) =&gt; updateLine((current) =&gt; ({ ...current, included: event.target.checked, })) } | Visible label, default, validation |
| [783](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L783) | Field (input) | Qty updateLine((current) =&gt; ({ ...current, quantity: Number(event.target.value) \|\| null, physica | {(event) =&gt; updateLine((current) =&gt; ({ ...current, quantity: Number(event.target.value) \|\| null | Visible label, default, validation |
| [802](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L802) | Field (input) | Name updateLine((current) =&gt; ({ ...current, parsedName: event.target.value \|\| null, selectedCard | {(event) =&gt; updateLine((current) =&gt; ({ ...current, parsedName: event.target.value \|\| null, sele | Visible label, default, validation |
| [824](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L824) | Field (select) | {`Section for ${line.parsedName ?? `line ${line.lineNumber}`}`} | {(event) =&gt; updateLine((current) =&gt; ({ ...current, section: event.target.value as DeckSection,  | Visible label, default, validation |
| [836](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L836) | Choice (option) | {deckSectionLabel(section)} | {section} | Visible label, default, validation |
| [894](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L894) | Field (input) | 0} disabled={!line.selectedCardId \|\| !line.included} onChange={(event) =&gt; updateLine((current) = | {(event) =&gt; updateLine((current) =&gt; ({ ...current, physicalQuantity: event.target.checked ? Mat | Visible label, default, validation |
| [913](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L913) | Field (input) | Quantity updateLine((current) =&gt; ({ ...current, physicalQuantity: Math.min( current.quantity ??  | {(event) =&gt; updateLine((current) =&gt; ({ ...current, physicalQuantity: Math.min( current.quantity | Visible label, default, validation |
| [932](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L932) | Field (select) | Nonfoil Foil Etched | {(event) =&gt; updateLine((current) =&gt; ({ ...current, physicalFoilStatus: event.target.value as Fo | Visible label, default, validation |
| [942](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L942) | Choice (option) | Nonfoil | {FoilStatus.NONFOIL} | Visible label, default, validation |
| [943](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L943) | Choice (option) | Foil | {FoilStatus.FOIL} | Visible label, default, validation |
| [944](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L944) | Choice (option) | Etched | {FoilStatus.ETCHED} | Visible label, default, validation |
| [949](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L949) | Field (select) | NM LP MP HP Damaged | {(event) =&gt; updateLine((current) =&gt; ({ ...current, physicalCondition: event.target.value, })) } | Visible label, default, validation |
| [959](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L959) | Choice (option) | NM | NM | Visible label, default, validation |
| [960](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L960) | Choice (option) | LP | LP | Visible label, default, validation |
| [961](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L961) | Choice (option) | MP | MP | Visible label, default, validation |
| [962](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L962) | Choice (option) | HP | HP | Visible label, default, validation |
| [963](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L963) | Choice (option) | Damaged | DMG | Visible label, default, validation |
| [968](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L968) | Field (input) | Language updateLine((current) =&gt; ({ ...current, physicalLanguage: event.target.value.toUpperCase | {(event) =&gt; updateLine((current) =&gt; ({ ...current, physicalLanguage: event.target.value.toUpper | Visible label, default, validation |
| [988](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L988) | Action (button) | {line.selectedCardId ? "Change printing" : "Resolve"} | {() =&gt; setManualOpen((open) =&gt; !open)} | Name, enabled state, result, focus |
| [995](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L995) | Action (button) | {line.included ? "Exclude" : "Re-include"} | {() =&gt; updateLine((current) =&gt; ({ ...current, included: !current.included, })) } | Name, enabled state, result, focus |
| [1061](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L1061) | Field (input) | Card name or Scryfall query, e.g. command tower set:c20 | {(event) =&gt; { const next = event.target.value; setQuery(next); setResults([]); setError(""); se | Visible label, default, validation |
| [1083](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckImportPanel.tsx#L1083) | Action (button) | {result.name} · {result.setCode.toUpperCase()} # {result.collectorNumber} · {result.priceLabel}  | {() =&gt; updateLine((current) =&gt; ({ ...current, selectedCardId: result.cardId, selectedCardSummar | Name, enabled state, result, focus |

## components/ImportTaskNav.tsx

Possible routes: /imports/batches, /imports, /imports/scan

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [19](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ImportTaskNav.tsx#L19) | Navigate (a) | {label} | {href} | Destination, active state, Back |

## components/PairedScanReview.tsx

Possible routes: /imports/scan

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [220](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L220) | Action (button) | Add {state.confirmed} confirmed to Inventory | {() =&gt; { setInventoryOpen(true); setPreview({ id: Date.now(), all: true }); requestAnimationFra | Name, enabled state, result, focus |
| [251](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L251) | Action (button) | Stop scanner batch | {async () =&gt; { try { await call("/api/scanners/runs", { action: "stop", runId: scanner.id, });  | Name, enabled state, result, focus |
| [284](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L284) | Navigate (a) | New scanner batch | /imports/scan?input=scanner#new-scan-batch | Destination, active state, Back |
| [298](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L298) | Action (button) | Retry saved request | {() =&gt; void act(pending)} | Name, enabled state, result, focus |
| [306](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L306) | Action (button) | Discard rejected request and refresh | {() =&gt; { localStorage.removeItem(pendingKey); setPending(null); setRejected(false); void refres | Show scope and consequence, cancel safely |
| [324](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L324) | Field (input) | Paired image size | {(e) =&gt; { const value = Number(e.target.value); setImageHeight(value); try { localStorage.setIt | Visible label, default, validation |
| [347](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L347) | Action (button) | Previous | {() =&gt; setPage((p) =&gt; p - 1)} | Name, enabled state, result, focus |
| [356](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L356) | Field (input) | Item number | {(e) =&gt; setPage( Math.max( 0, Math.min(state.total - 1, Number(e.target.value) - 1), ), ) } | Visible label, default, validation |
| [374](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L374) | Action (button) | Next | {() =&gt; setPage((p) =&gt; p + 1)} | Name, enabled state, result, focus |
| [397](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L397) | Disclosure (summary) | Repair pairing |  | Expanded state, keyboard, focus |
| [413](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L413) | Action (button) | Close Inventory preview | {() =&gt; setInventoryOpen(false)} | Name, enabled state, result, focus |
| [450](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L450) | Field (input) | setChecked(e.target.checked)} /&gt; The helper has finished; I removed remaining cards and checked  | {(e) =&gt; setChecked(e.target.checked)} | Visible label, default, validation |
| [460](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L460) | Field (input) | What happened? setReason(e.target.value)} /&gt; | {(e) =&gt; setReason(e.target.value)} | Visible label, default, validation |
| [467](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L467) | Action (button) | Acknowledge clear transport | {() =&gt; onConfirm(reason)} | Name, enabled state, result, focus |
| [615](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L615) | Action (button) | Discard unsaved changes | {discard} | Show scope and consequence, cancel safely |
| [677](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L677) | Navigate (a) | { const img = e.currentTarget; if (img.src.endsWith("?preview=1")) img.src = `/api/acquisition/$ | {`/api/acquisition/${batchId}/photos/${photo.id}`} | Destination, active state, Back |
| [707](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L707) | Navigate (a) |  | {reference} | Destination, active state, Back |
| [725](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L725) | Action (CatalogPicker) | {index === 0 ? draft.front : draft.back} | {(choice) =&gt; edit(index === 0 ? { front: choice } : { back: choice }) } | Name, enabled state, result, focus |
| [755](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L755) | Action (CatalogPicker) | e.choices)} value={draft.front} saved={ item.saved?.profile === "ART" ? { cardId: item.saved.car | {(front) =&gt; edit({ front })} | Name, enabled state, result, focus |
| [772](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L772) | Field (select) | {artStampSchema.options.map((s) =&gt; ( {s.toLowerCase().replaceAll("_", " ")} ))} | {(e) =&gt; edit({ stamp: e.target.value as ArtStamp })} | Visible label, default, validation |
| [779](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L779) | Choice (option) | {s.toLowerCase().replaceAll("_", " ")} | {s} | Visible label, default, validation |
| [787](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L787) | Field (select) | Scan 1 Scan 2 | {(e) =&gt; edit({ artworkSide: e.target.value as "FRONT" \| "BACK" }) } | Visible label, default, validation |
| [795](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L795) | Choice (option) | Scan 1 | FRONT | Visible label, default, validation |
| [796](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L796) | Choice (option) | Scan 2 | BACK | Visible label, default, validation |
| [806](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L806) | Field (input) | Language edit({ language: e.target.value })} /&gt; | {(e) =&gt; edit({ language: e.target.value })} | Visible label, default, validation |
| [816](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L816) | Field (select) | {["NONFOIL", "FOIL", "ETCHED"].map((v) =&gt; ( {v} ))} | {(e) =&gt; edit({ finish: e.target.value as Draft["finish"] }) } | Visible label, default, validation |
| [825](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L825) | Choice (option) | {v} |  | Visible label, default, validation |
| [831](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L831) | Field (select) | {["NM", "LP", "MP", "HP", "DMG"].map((v) =&gt; ( {v} ))} | {(e) =&gt; edit({ condition: e.target.value as Draft["condition"] }) } | Visible label, default, validation |
| [840](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L840) | Choice (option) | {v} |  | Visible label, default, validation |
| [846](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L846) | Field (select) | Unknown {openerChoices.map((p) =&gt; ( {p.displayName} ))} | {(e) =&gt; edit({ openerPlayerId: e.target.value \|\| null }) } | Visible label, default, validation |
| [854](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L854) | Choice (option) | Unknown |  | Visible label, default, validation |
| [856](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L856) | Choice (option) | {p.displayName} | {p.id} | Visible label, default, validation |
| [864](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L864) | Field (input) | setChecked(e.target.checked)} /&gt; I checked both images against this one physical item and the se | {(e) =&gt; setChecked(e.target.checked)} | Visible label, default, validation |
| [873](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L873) | Action (button) | Confirm physical item | {() =&gt; { const decision = state.profile === "TOKEN" ? token : { profile: "ART", cardId: artId,  | Name, enabled state, result, focus |
| [919](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L919) | Disclosure (summary) | More |  | Expanded state, keyboard, focus |
| [921](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L921) | Action (button) | {item.ignored ? "Restore item" : "Set aside / rescan both sides"} | {() =&gt; void onAction({ action: item.ignored ? "restore" : "ignore", source: stamp, requestKey:  | Show scope and consequence, cancel safely |
| [936](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L936) | Action (button) | Reopen confirmation | {() =&gt; void onAction({ action: "pending", source: stamp, requestKey: crypto.randomUUID(), }) } | Name, enabled state, result, focus |
| [949](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L949) | Action (button) | Unpair these images | {() =&gt; void onAction({ action: "unpair", source: stamp, requestKey: crypto.randomUUID(), }) } | Name, enabled state, result, focus |
| [1011](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L1011) | Field (select) | {saved && !chosen ? "Saved printing · search to change" : "Choose a printing"} {all.map((c) =&gt; ( | {(e) =&gt; { const c = all.find((c) =&gt; c.cardId + ":" + c.face === e.target.value); if (c) onChang | Visible label, default, validation |
| [1019](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L1019) | Choice (option) | {saved && !chosen ? "Saved printing · search to change" : "Choose a printing"} |  | Visible label, default, validation |
| [1025](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L1025) | Choice (option) | {c.name} · {c.setCode.toUpperCase()} # {c.collectorNumber} · {" "} {c.language ?? "unknown langu | {c.cardId + ":" + c.face} | Visible label, default, validation |
| [1031](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L1031) | Action (form) | setQuery(e.target.value)} /&gt; Find printing | {async (e) =&gt; { e.preventDefault(); setBusy(true); setError(""); try { setResults( ( await call | Name, enabled state, result, focus |
| [1052](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L1052) | Field (input) | {`Search ${label}`} | {(e) =&gt; setQuery(e.target.value)} | Visible label, default, validation |
| [1060](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L1060) | Action (button) | Find printing |  | Name, enabled state, result, focus |
| [1095](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L1095) | Field (select) | Choose image {state.repairSources.map((p) =&gt; ( Entry {p.position + 1} · {p.side} · {p.photoId.sl | {(e) =&gt; { field.set(e.target.value); setChecked(false); }} | Visible label, default, validation |
| [1103](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L1103) | Choice (option) | Choose image |  | Visible label, default, validation |
| [1105](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L1105) | Choice (option) | Entry {p.position + 1} · {p.side} · {p.photoId.slice(0, 8)} | {p.photoId} | Visible label, default, validation |
| [1122](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L1122) | Field (input) | setChecked(e.target.checked)} /&gt; These two images are opposite sides of the same physical item. | {(e) =&gt; setChecked(e.target.checked)} | Visible label, default, validation |
| [1131](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L1131) | Field (input) | Reason for repair setReason(e.target.value)} /&gt; | {(e) =&gt; setReason(e.target.value)} | Visible label, default, validation |
| [1138](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PairedScanReview.tsx#L1138) | Action (button) | Pair these two images | {() =&gt; { const stamp = (id: string) =&gt; { const p = source(id)!; return { photoId: p.photoId, di | Name, enabled state, result, focus |

## components/ScannerBatchControls.tsx

Possible routes: /imports/scan

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [74](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L74) | Field (input) | { setEnabled(e.target.checked); if(e.target.checked) void refresh(); else onChange(null,false);  | {e=&gt;{ setEnabled(e.target.checked); if(e.target.checked) void refresh(); else onChange(null,fal | Visible label, default, validation |
| [77](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L77) | Field (select) | {Object.entries(scanProfileLabels).map(([value,label])=&gt; {label} )} | {e=&gt;setProfile(e.target.value as ScanProfile)} | Visible label, default, validation |
| [77](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L77) | Choice (option) | {label} | {value} | Visible label, default, validation |
| [81](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L81) | Field (select) | Choose a source {selected && !sources.some(s=&gt;s.key === selected) && Previous scanner source (of | {e=&gt;{setSelected(e.target.value);try {localStorage.setItem("mtg-scanner-source",e.target.value) | Visible label, default, validation |
| [82](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L82) | Choice (option) | Choose a source |  | Visible label, default, validation |
| [82](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L82) | Choice (option) | Previous scanner source (offline) | {selected} | Visible label, default, validation |
| [82](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L82) | Choice (option) | {s.device.name} · {s.device.source} | {s.key} | Visible label, default, validation |
| [83](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L83) | Action (button) | Refresh scanners | {()=&gt;void refresh()} | Name, enabled state, result, focus |
| [91](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L91) | Field (select) | 600 DPI (default) 300 DPI | {e=&gt;setCountedDpi(e.target.value === "300" ? 300 : 600)} | Visible label, default, validation |
| [93](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L93) | Choice (option) | 600 DPI (default) | {600} | Visible label, default, validation |
| [94](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L94) | Choice (option) | 300 DPI | {300} | Visible label, default, validation |
| [98](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L98) | Disclosure (summary) | Scan settings · {dpi} DPI · {placement === "Center" ? "Center" : placement === "Start" ? "Start  |  | Expanded state, keyboard, focus |
| [99](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L99) | Field (select) | 600 DPI (default) 300 DPI | {e=&gt;setDpi(Number(e.target.value) as 300\|600)} | Visible label, default, validation |
| [100](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L100) | Choice (option) | 600 DPI (default) | {600} | Visible label, default, validation |
| [100](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L100) | Choice (option) | 300 DPI | {300} | Visible label, default, validation |
| [101](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L101) | Field (select) | Center Start edge End edge | {e=&gt;setPlacement(e.target.value as ScannerChoice["settings"]["horizontalPlacement"])} | Visible label, default, validation |
| [103](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L103) | Choice (option) | Center | Center | Visible label, default, validation |
| [103](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L103) | Choice (option) | Start edge | Start | Visible label, default, validation |
| [103](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L103) | Choice (option) | End edge | End | Visible label, default, validation |
| [142](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L142) | Action (button) | Stop section series | {()=&gt;void act({action:"stop-series",runId:run.runId})} | Name, enabled state, result, focus |
| [143](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L143) | Navigate (a) | Current section series | {`/imports/scan?input=scanner&continue=${run.series.latestRunId}`} | Destination, active state, Back |
| [149](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L149) | Action (button) | {run.stopRequested ? "Stop requested; current run will finish" : run.status === "QUEUED" ? "Canc | {()=&gt;void act({action:"stop",runId:run.runId})} | Name, enabled state, result, focus |
| [154](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L154) | Field (input) | Cards physically emitted {setEmitted(Number(e.target.value));setObserved(false);}} /&gt; | {e=&gt;{setEmitted(Number(e.target.value));setObserved(false);}} | Visible label, default, validation |
| [156](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L156) | Field (input) | Cards still wholly in the hopper {setRemainingCards(Number(e.target.value));setObserved(false);} | {e=&gt;{setRemainingCards(Number(e.target.value));setObserved(false);}} | Visible label, default, validation |
| [158](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L158) | Field (input) | setObserved(e.target.checked)} /&gt; {run.counted ? "Transport is clear and remaining cards are who | {e=&gt;setObserved(e.target.checked)} | Visible label, default, validation |
| [160](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L160) | Action (button) | Confirm physical count | {()=&gt;void act({action:"reconcile",runId:run.runId,cardsEmitted:emitted, feederEmpty: !run.count | Name, enabled state, result, focus |
| [169](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L169) | Field (input) | setRefillReady(e.target.checked)} /&gt; I refilled card fronts, checked the guides and clear transp | {e=&gt;setRefillReady(e.target.checked)} | Visible label, default, validation |
| [172](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L172) | Action (button) | Resume unfinished batch | {()=&gt;{ refillKey.current ??= crypto.randomUUID(); void act({action:"refill",runId:run.runId,req | Name, enabled state, result, focus |
| [175](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L175) | Action (button) | End batch with saved cards | {()=&gt;void act({action:"end",runId:run.runId})} | Name, enabled state, result, focus |
| [179](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L179) | Action (button) | End reconciled batch | {()=&gt;void act({action:"end",runId:run.runId})} | Name, enabled state, result, focus |
| [182](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerBatchControls.tsx#L182) | Navigate (a) | {run.series ? "Choose next section" : "New scanner batch"} | {"/imports/scan?input=scanner&continue="+encodeURIComponent(runId)+"#new-scan-batch"} | Destination, active state, Back |

## components/ScannerConnections.tsx

Possible routes: /imports/scan

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [57](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerConnections.tsx#L57) | Navigate (a) | {showSetup ? "Download Windows scanner helper" : "Update Windows scanner helper"} | /api/scanners/installer | Destination, active state, Back |
| [88](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerConnections.tsx#L88) | Action (button) | {hasOnline ? "Scanner connected" : "Connect a scanner"} | {() =&gt; { setExpanded(!expanded); if (expanded) setAddAnother(false); else { setInstallerState(" | Name, enabled state, result, focus |
| [93](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerConnections.tsx#L93) | Navigate (a) | Set up a new scanner batch | {newBatchHref} | Destination, active state, Back |
| [103](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerConnections.tsx#L103) | Action (button) | {addAnother ? "Hide setup" : "Add another computer"} | {() =&gt; setAddAnother(!addAnother)} | Name, enabled state, result, focus |
| [108](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerConnections.tsx#L108) | Action (button) | Open scanner helper | {openHelper} | Name, enabled state, result, focus |
| [114](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerConnections.tsx#L114) | Navigate (a) | Ricoh’s fi-7160 driver downloads | https://www.pfu.ricoh.com/global/scanners/fisp/dl/fi-7160.html | Destination, active state, Back |
| [128](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerConnections.tsx#L128) | Action (button) | Check download again | {() =&gt; { setInstallerState("loading"); setInstallerVersion(null); setInstallerCheck(n =&gt; n + 1) | Name, enabled state, result, focus |
| [132](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerConnections.tsx#L132) | Action (button) | Connect this computer | {() =&gt; void connect()} | Name, enabled state, result, focus |
| [136](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerConnections.tsx#L136) | Disclosure (summary) | Helper already installed on this computer? |  | Expanded state, keyboard, focus |
| [138](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerConnections.tsx#L138) | Action (button) | Connect installed helper | {() =&gt; void connect()} | Name, enabled state, result, focus |
| [148](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerConnections.tsx#L148) | Navigate (a) | choose your scanner source in Card input below | #scanner-source | Destination, active state, Back |
| [152](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerConnections.tsx#L152) | Disclosure (summary) | Nothing opened? |  | Expanded state, keyboard, focus |
| [161](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ScannerConnections.tsx#L161) | Action (button) | Disconnect {agent.name} | {() =&gt; void action({ action: "revoke", agentId: agent.id })} | Name, enabled state, result, focus |
