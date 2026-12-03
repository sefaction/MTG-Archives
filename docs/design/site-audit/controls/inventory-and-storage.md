# Inventory and storage controls

[Control index](../CONTROLS.md)

## app/inventory/page.tsx

Possible routes: /inventory

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [1086](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/page.tsx#L1086) | Navigate (a) | Add cards | /imports | Destination, active state, Back |
| [1090](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/page.tsx#L1090) | Disclosure (summary) | Inventory Maintenance |  | Expanded state, keyboard, focus |
| [1106](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/page.tsx#L1106) | Field (input) | Cleanup reason | reason | Visible label, default, validation |
| [1112](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/page.tsx#L1112) | Submit (SubmitButton) | Clean up zero-quantity inventory items |  | Verb, pending, receipt, retry |
| [1169](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/page.tsx#L1169) | Navigate (a) | Gifts and traded-away history | /inventory/handoffs | Destination, active state, Back |
| [1180](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/page.tsx#L1180) | Navigate (a) | {hasActiveFilters ? "Clear filters" : "Add cards"} | {hasActiveFilters ? clearFiltersHref : "/imports"} | Destination, active state, Back |

## app/locations/page.tsx

Possible routes: /locations

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [368](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L368) | Navigate (a) | {location.name} {adminModeActive ? ( {location.ownerPlayer.displayName} ) : null} {direct.quanti | {locationBrowseHref({}, { parent: location.id })} | Destination, active state, Back |
| [933](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L933) | Navigate (a) | Create location | {locationBrowseHref(browseParams, { panel: "create", edit: undefined, })} | Destination, active state, Back |
| [945](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L945) | Navigate (a) | Storage {normalLocations.length} | /locations | Destination, active state, Back |
| [951](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L951) | Navigate (a) | Deck locations {deckLocations.length} | /locations?view=decks | Destination, active state, Back |
| [957](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L957) | Navigate (a) | Location types | /locations?view=types | Destination, active state, Back |
| [967](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L967) | Navigate (a) | Back to locations | {browseHref} | Destination, active state, Back |
| [1034](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1034) | Disclosure (summary) | Create location type |  | Expanded state, keyboard, focus |
| [1066](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1066) | Disclosure (summary) | {type.name} {usage.locations} locations /{" "} {usage.ownerIds.size} owners Manage |  | Expanded state, keyboard, focus |
| [1116](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1116) | Field (select) | {adminReplacementRequired ? "Choose replacement" : "No replacement needed"} {locationTypes .filt | replacementTypeId | Visible label, default, validation |
| [1122](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1122) | Choice (option) | {adminReplacementRequired ? "Choose replacement" : "No replacement needed"} |  | Visible label, default, validation |
| [1132](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1132) | Choice (option) | {candidate.name} | {candidate.id} | Visible label, default, validation |
| [1142](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1142) | Field (input) | Delete this type {usage.locations ? ` and migrate ${usage.locations} locations.` : "."} | confirmDeleteType | Show scope and consequence, cancel safely |
| [1148](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1148) | Submit (SubmitButton) | Delete type |  | Show scope and consequence, cancel safely |
| [1166](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1166) | Field (input) | Delete this type | confirmDeleteType | Show scope and consequence, cancel safely |
| [1173](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1173) | Submit (SubmitButton) | Delete type |  | Show scope and consequence, cancel safely |
| [1250](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1250) | Navigate (a) | Open deck | {`/decks/${location.deck.id}`} | Destination, active state, Back |
| [1268](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1268) | Navigate (a) | Previous decks | {locationBrowseHref({ view: "decks", q: browseParams.q, page: String(deckBrowser.page - 1), })} | Destination, active state, Back |
| [1280](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1280) | Navigate (a) | Next decks | {locationBrowseHref({ view: "decks", q: browseParams.q, page: String(deckBrowser.page + 1), })} | Destination, active state, Back |
| [1321](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1321) | Disclosure (summary) | Browse branches |  | Expanded state, keyboard, focus |
| [1329](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1329) | Navigate (a) | All normal locations | /locations#normal-locations | Destination, active state, Back |
| [1336](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1336) | Navigate (a) | {location.name} | {locationBrowseHref({}, { parent: location.id })} | Destination, active state, Back |
| [1359](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1359) | Navigate (a) | Previous branches | {locationBrowseHref(browseParams, { treePage: String(browser.treePage - 1), edit: undefined, }) | Destination, active state, Back |
| [1369](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1369) | Navigate (a) | Next branches | {locationBrowseHref(browseParams, { treePage: String(browser.treePage + 1), edit: undefined, }) | Destination, active state, Back |
| [1399](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1399) | Navigate (a) | {location.path} {location.type \|\| "Unsorted"} {!location.active ? " · Inactive" : ""} {adminMode | {selectionHref(location.id)} | Destination, active state, Back |
| [1450](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1450) | Navigate (a) | Previous locations | {locationBrowseHref(browseParams, { page: String(browser.page - 1), selected: undefined, edit:  | Destination, active state, Back |
| [1466](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1466) | Navigate (a) | Next locations | {locationBrowseHref(browseParams, { page: String(browser.page + 1), selected: undefined, edit:  | Destination, active state, Back |
| [1563](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1563) | Navigate (a) | Browse cards | {vaultSectionHref( location.id, null, "displayMode=exact", )} | Destination, active state, Back |
| [1573](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1573) | Navigate (a) | {browseParams.edit === location.id ? "Close editor" : "Manage"} | {locationBrowseHref(browseParams, { selected: location.id, edit: browseParams.edit === location | Destination, active state, Back |
| [1589](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1589) | Navigate (a) | {panel === "move" ? "Cancel move" : "Move all cards"} | {locationBrowseHref(browseParams, { selected: location.id, edit: undefined, panel: panel === "m | Destination, active state, Back |
| [1602](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1602) | Navigate (a) | Browse sub-locations | {locationBrowseHref( {}, { parent: location.id, selected: location.id }, )} | Destination, active state, Back |
| [1672](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1672) | Field (input) | Name | name | Visible label, default, validation |
| [1706](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1706) | Field (select) | Unsorted {location.type && !locationTypes.some( (type) =&gt; type.name.toLowerCase() === location.t | type | Visible label, default, validation |
| [1711](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1711) | Choice (option) | Unsorted |  | Visible label, default, validation |
| [1718](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1718) | Choice (option) | {location.type} | {location.type} | Visible label, default, validation |
| [1723](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1723) | Choice (option) | {type.name} | {type.name} | Visible label, default, validation |
| [1728](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1728) | Field (input) | New location type | newType | Visible label, default, validation |
| [1739](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1739) | Field (input) | Description | description | Visible label, default, validation |
| [1747](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1747) | Field (select) | Use account default Private Public | visibility | Visible label, default, validation |
| [1752](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1752) | Choice (option) | Use account default | {Visibility.INHERIT} | Visible label, default, validation |
| [1755](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1755) | Choice (option) | Private | {Visibility.PRIVATE} | Visible label, default, validation |
| [1758](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1758) | Choice (option) | Public | {Visibility.PUBLIC} | Visible label, default, validation |
| [1764](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1764) | Field (input) | {" "} Active | active | Visible label, default, validation |
| [1777](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1777) | Submit (SubmitButton) | Save location |  | Verb, pending, receipt, retry |
| [1788](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1788) | Disclosure (summary) | Danger zone |  | Expanded state, keyboard, focus |
| [1809](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1809) | Field (input) | Confirm deleting this unused location. | confirmDelete | Visible label, default, validation |
| [1816](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1816) | Submit (SubmitButton) | Delete unused location |  | Show scope and consequence, cancel safely |
| [1864](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1864) | Navigate (a) | Select and move cards in this location | {vaultSectionHref( location.id, null, "displayMode=exact", )} | Destination, active state, Back |
| [1889](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/locations/page.tsx#L1889) | Navigate (a) | {section.name \|\| "Unsectioned"} {section.quantity.toLocaleString()} copies | {vaultSectionHref( location.id, section.name, "displayMode=exact", )} | Destination, active state, Back |

## app/public/inventory/layout.tsx

Possible routes: Shared, indirect or currently unreferenced

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [18](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/public/inventory/layout.tsx#L18) | Action (a) | Reload this page |  | Name, enabled state, result, focus |

## components/BulkBoxCreate.tsx

Possible routes: /card-hunt, /imports/scan

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [15](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkBoxCreate.tsx#L15) | Disclosure (summary) | Create Bulk Box |  | Expanded state, keyboard, focus |
| [19](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkBoxCreate.tsx#L19) | Field (input) | Bulk-0001 | {(event) =&gt; setName(event.target.value)} | Visible label, default, validation |
| [29](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkBoxCreate.tsx#L29) | Field (input) | Card capacity setCapacity(Number(event.target.value))} /&gt; | {(event) =&gt; setCapacity(Number(event.target.value))} | Visible label, default, validation |
| [38](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkBoxCreate.tsx#L38) | Action (button) | {busy ? "Creating…" : "Create box"} | {async () =&gt; { setBusy(true); setError(""); try { const response = await fetch("/api/bulk-boxes | Name, enabled state, result, focus |

## components/BulkBoxToggle.tsx

Possible routes: /locations

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [24](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkBoxToggle.tsx#L24) | Action (button) | {busy ? "Saving…" : location.isBulk ? "Return box to normal storage" : "Mark box as bulk storage | {async () =&gt; { setBusy(true); setError(""); try { const response = await fetch("/api/bulk-boxes | Name, enabled state, result, focus |

## components/BulkCleanup.tsx

Possible routes: /card-hunt, /imports/scan

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [330](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L330) | Action (button) | {open ? "Hide pull list" : "Review pull list"} | {() =&gt; setOpen(!open)} | Name, enabled state, result, focus |
| [335](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L335) | Navigate (Link) | Cleanup settings | /settings#bulk-cleanup | Destination, active state, Back |
| [339](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L339) | Action (button) | Refresh | {() =&gt; void load()} | Name, enabled state, result, focus |
| [356](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L356) | Action (button) | {busy ? "Checking…" : "Check same confirmation"} | {() =&gt; void send(pending)} | Name, enabled state, result, focus |
| [377](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L377) | Action (button) | Clear pulled marks and re-evaluate | {() =&gt; setScope((current) =&gt; ({ ...current, held: [] }))} | Name, enabled state, result, focus |
| [404](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L404) | Navigate (Link) | Manage / tag Bulk Boxes | /locations | Destination, active state, Back |
| [414](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L414) | Field (select) | Bulk destination | {(event) =&gt; { setDestinationId(event.target.value); setDestinationSection(""); }} | Visible label, default, validation |
| [424](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L424) | Choice (option) | Choose a Bulk Box |  | Visible label, default, validation |
| [426](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L426) | Choice (option) | {row.name} · {row.used.toLocaleString()} / {" "} {row.capacity?.toLocaleString() ?? "unlimited"} | {row.id} | Visible label, default, validation |
| [436](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L436) | Field (select) | Bulk destination section | {(event) =&gt; setDestinationSection(event.target.value)} | Visible label, default, validation |
| [443](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L443) | Choice (option) | No section |  | Visible label, default, validation |
| [445](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L445) | Choice (option) | {row.name} · {row.used} / {row.capacity ?? "unlimited"} | {row.name} | Visible label, default, validation |
| [597](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L597) | Field (select) | Cleanup action | {(event) =&gt; setAction(event.target.value as typeof action) } | Visible label, default, validation |
| [606](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L606) | Choice (option) | Move to Bulk Box | MOVE | Visible label, default, validation |
| [607](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L607) | Choice (option) | Give / trade | GIVE | Visible label, default, validation |
| [608](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L608) | Choice (option) | Remove from collection | REMOVE | Visible label, default, validation |
| [610](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L610) | Action (button) | Review selected pulls | {() =&gt; { setPulled( !batchId && chosen.every( (row) =&gt; (row.pulledQuantity ?? 0) &gt;= selected[ro | Name, enabled state, result, focus |
| [638](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L638) | Action (button) | Select this page | {() =&gt; setSelected( Object.fromEntries( rows .filter((row) =&gt; !isBlocked(row)) .map((row) =&gt; [r | Name, enabled state, result, focus |
| [653](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L653) | Action (button) | Clear | {() =&gt; setSelected({})} | Name, enabled state, result, focus |
| [663](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L663) | Field (select) | Excess scan action | {(event) =&gt; setAction( event.target.value === "MOVE" ? "MOVE" : "REMOVE", ) } | Visible label, default, validation |
| [674](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L674) | Choice (option) | Add to Bulk Box | MOVE | Visible label, default, validation |
| [675](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L675) | Choice (option) | Ignore as excess | IGNORE | Visible label, default, validation |
| [677](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L677) | Action (button) | {action === "MOVE" ? "Add selected scans to Bulk Box" : "Ignore selected as excess"} | {() =&gt; { setPulled(false); setConfirming(true); }} | Name, enabled state, result, focus |
| [698](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L698) | Field (select) | Cleanup action | {(event) =&gt; setAction(event.target.value as typeof action) } | Visible label, default, validation |
| [707](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L707) | Choice (option) | Move to bulk / outgoing box | MOVE | Visible label, default, validation |
| [710](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L710) | Choice (option) | Give or trade | GIVE | Visible label, default, validation |
| [711](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L711) | Choice (option) | Remove from collection | REMOVE | Visible label, default, validation |
| [713](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L713) | Action (button) | Review selected pulls | {() =&gt; { setPulled( !batchId && chosen.every( (row) =&gt; (row.pulledQuantity ?? 0) &gt;= selected[ro | Name, enabled state, result, focus |
| [745](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L745) | Field (input) | {`Select ${row.position ? `scan ${row.position}: ` : ""}${row.name} ${row.setCode} ${row.collect | {(event) =&gt; setSelected((old) =&gt; ({ ...old, [row.id]: event.target.checked ? row.quantity : 0,  | Visible label, default, validation |
| [805](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L805) | Action (button) | View scan | {() =&gt; onInspect(row.position!)} | Name, enabled state, result, focus |
| [819](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L819) | Field (input) | {`Pull quantity for ${row.name}`} | {(event) =&gt; setSelected((old) =&gt; ({ ...old, [row.id]: Math.max( 0, Math.min( row.quantity, Math | Visible label, default, validation |
| [852](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L852) | Action (button) | Previous | {() =&gt; setPage(page - 1)} | Name, enabled state, result, focus |
| [862](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L862) | Action (button) | Next | {() =&gt; setPage(page + 1)} | Name, enabled state, result, focus |
| [878](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L878) | Disclosure (summary) | Recent cleanup history |  | Expanded state, keyboard, focus |
| [887](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L887) | Disclosure (summary) | Cards |  | Expanded state, keyboard, focus |
| [908](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L908) | Action (form) | {batchId ? "Pull excess scans" : "Confirm your physical pulls"} {count} selected {count === 1 ?  | {(event) =&gt; { event.preventDefault(); confirm(); }} | Name, enabled state, result, focus |
| [938](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L938) | Field (select) | Gift or trade | {(event) =&gt; setKind(event.target.value as typeof kind)} | Visible label, default, validation |
| [945](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L945) | Choice (option) | Give | GIFT | Visible label, default, validation |
| [946](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L946) | Choice (option) | Trade | TRADE | Visible label, default, validation |
| [948](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L948) | Field (select) | Recipient type | {(event) =&gt; { setRecipientType(event.target.value); setPerson(""); }} | Visible label, default, validation |
| [958](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L958) | Choice (option) | Someone outside Archives | EXTERNAL | Visible label, default, validation |
| [959](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L959) | Choice (option) | Archives user | ARCHIVE | Visible label, default, validation |
| [964](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L964) | Field (input) | Recipient name setPerson(event.target.value)} /&gt; | {(event) =&gt; setPerson(event.target.value)} | Visible label, default, validation |
| [976](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L976) | Field (select) | Choose a recipient {context?.recipients?.map((row) =&gt; ( {row.name} ))} | {(event) =&gt; setPerson(event.target.value)} | Visible label, default, validation |
| [983](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L983) | Choice (option) | Choose a recipient |  | Visible label, default, validation |
| [985](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L985) | Choice (option) | {row.name} | {row.id} | Visible label, default, validation |
| [1018](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L1018) | Field (input) | setPulled(event.target.checked)} /&gt; I have physically pulled these selected cards. | {(event) =&gt; setPulled(event.target.checked)} | Visible label, default, validation |
| [1030](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L1030) | Action (button) | Cancel | {() =&gt; setConfirming(false)} | Name, enabled state, result, focus |
| [1038](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L1038) | Action (button) | {busy ? "Applying…" : batchId ? action === "MOVE" ? "Confirm add to Bulk Box" : "Pulled and igno |  | Name, enabled state, result, focus |
| [1058](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanup.tsx#L1058) | Action (button) | Check same confirmation | {() =&gt; void send(pending)} | Name, enabled state, result, focus |

## components/BulkCleanupSettings.tsx

Possible routes: /settings

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [14](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanupSettings.tsx#L14) | Action (form) | setEnabled(event.target.checked)} /&gt;Enable bulk cleanup for my collection Maximum copies per pri | {async event =&gt; { event.preventDefault(); setBusy(true); setMessage(""); try { const response = | Name, enabled state, result, focus |
| [23](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanupSettings.tsx#L23) | Field (input) | setEnabled(event.target.checked)} /&gt; Enable bulk cleanup for my collection | {event =&gt; setEnabled(event.target.checked)} | Visible label, default, validation |
| [25](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanupSettings.tsx#L25) | Field (input) | Maximum copies per printing setMax(Number(event.target.value))} /&gt; | {event =&gt; setMax(Number(event.target.value))} | Visible label, default, validation |
| [26](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanupSettings.tsx#L26) | Field (input) | setDecks(event.target.checked)} /&gt; Count copies in decks toward the maximum | {event =&gt; setDecks(event.target.checked)} | Visible label, default, validation |
| [29](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/BulkCleanupSettings.tsx#L29) | Action (button) | {busy ? "Saving…" : "Save bulk cleanup settings"} |  | Name, enabled state, result, focus |

## components/InventoryAdvancedSearch.tsx

Possible routes: /inventory, /public/inventory/[username], /public/inventory

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [305](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L305) | Action (button) | {option.label} {option.description ? ( {option.description} ) : null} |  | Name, enabled state, result, focus |
| [395](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L395) | Field (input) | {placeholder} | {(event) =&gt; { setValue(event.target.value); setOpen(true); setHighlighted(0); }} | Visible label, default, validation |
| [532](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L532) | Field (input) | {tokens.length ? "Add another…" : placeholder} | {(event) =&gt; { setInput(event.target.value); setOpen(true); setHighlighted(0); }} | Visible label, default, validation |
| [618](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L618) | Navigate (a) | {`Remove ${label}: ${value}`} | {href} | Destination, active state, Back |
| [629](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L629) | Action (button) | {`Remove ${label}: ${value}`} | {onRemove} | Name, enabled state, result, focus |
| [725](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L725) | Action (button) | {label}: {summaryLabel} | {() =&gt; setOpen((current) =&gt; !current)} | Name, enabled state, result, focus |
| [737](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L737) | Action (div) | {searchable ? ( Search {label.toLowerCase()} options setQuery(event.target.value)} placeholder={ |  | Name, enabled state, result, focus |
| [761](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L761) | Field (input) | {`Search ${label.toLowerCase()}s`} | {(event) =&gt; setQuery(event.target.value)} | Visible label, default, validation |
| [781](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L781) | Field (input) | {option.label} | {name} | Visible label, default, validation |
| [823](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L823) | Field (select) | Any = one selected color; All = every selected color; Exact = no extras; At most = subset; At le | {modeFieldName} | Visible label, default, validation |
| [830](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L830) | Choice (option) | {option.label} | {option.value} | Visible label, default, validation |
| [849](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L849) | Field (input) | {`${ariaLabel} ${color.label}`} | {(event) =&gt; toggleColor(color.value, event.target.checked) } | Visible label, default, validation |
| [1269](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1269) | Navigate (a) | Clear Filters | {clearHref} | Destination, active state, Back |
| [1294](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1294) | Action (button) | {tab === "card" ? "Card" : tab === "collection" ? "Collection" : "Query"} | {(event) =&gt; selectFilterTab(tab, event.currentTarget)} | Name, enabled state, result, focus |
| [1333](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1333) | Action (form) | {first(params, "pageSize") ? ( ) : null} {first(params, "browse") ? ( ) : null} {first(params, " | {handleSubmit} | Name, enabled state, result, focus |
| [1413](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1413) | Field (input) | draw a card | oracleText | Visible label, default, validation |
| [1474](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1474) | Field (select) | Any = &lt; &lt;= &gt; &gt;= Between | {(event) =&gt; setMvOp(event.target.value)} | Visible label, default, validation |
| [1480](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1480) | Choice (option) | Any |  | Visible label, default, validation |
| [1483](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1483) | Choice (option) | = | eq | Visible label, default, validation |
| [1486](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1486) | Choice (option) | &lt; | lt | Visible label, default, validation |
| [1489](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1489) | Choice (option) | &lt;= | lte | Visible label, default, validation |
| [1492](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1492) | Choice (option) | &gt; | gt | Visible label, default, validation |
| [1495](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1495) | Choice (option) | &gt;= | gte | Visible label, default, validation |
| [1498](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1498) | Choice (option) | Between | between | Visible label, default, validation |
| [1503](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1503) | Field (input) | Value | mv | Visible label, default, validation |
| [1514](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1514) | Field (input) | Min | mvMin | Visible label, default, validation |
| [1525](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1525) | Field (input) | Max | mvMax | Visible label, default, validation |
| [1550](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1550) | Field (input) | Any | language | Visible label, default, validation |
| [1580](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1580) | Field (input) | Any section | locationSection | Visible label, default, validation |
| [1590](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1590) | Field (select) | Contains text Exact label No section assigned | {(event) =&gt; setSectionMatch(event.target.value) } | Visible label, default, validation |
| [1598](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1598) | Choice (option) | Contains text |  | Visible label, default, validation |
| [1599](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1599) | Choice (option) | Exact label | exact | Visible label, default, validation |
| [1600](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1600) | Choice (option) | No section assigned | empty | Visible label, default, validation |
| [1610](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1610) | Field (select) | Any Public Private Default Explicit public Explicit private | visibility | Visible label, default, validation |
| [1615](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1615) | Choice (option) | Any |  | Visible label, default, validation |
| [1618](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1618) | Choice (option) | Public | public | Visible label, default, validation |
| [1621](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1621) | Choice (option) | Private | private | Visible label, default, validation |
| [1624](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1624) | Choice (option) | Default | inherit | Visible label, default, validation |
| [1627](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1627) | Choice (option) | Explicit public | explicitPublic | Visible label, default, validation |
| [1633](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1633) | Choice (option) | Explicit private | explicitPrivate | Visible label, default, validation |
| [1665](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1665) | Field (select) | All Available Committed | commitment | Visible label, default, validation |
| [1670](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1670) | Choice (option) | All |  | Visible label, default, validation |
| [1673](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1673) | Choice (option) | Available | available | Visible label, default, validation |
| [1676](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1676) | Choice (option) | Committed | committed | Visible label, default, validation |
| [1684](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1684) | Field (input) | Minimum price in USD | priceMin | Visible label, default, validation |
| [1693](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1693) | Field (input) | Maximum price in USD | priceMax | Visible label, default, validation |
| [1719](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1719) | Navigate (a) | Scryfall syntax reference | https://scryfall.com/docs/syntax | Destination, active state, Back |
| [1730](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1730) | Field (input) | 'm:x, m=x, or (t:creature o:"draw a card")' | scryfallQuery | Visible label, default, validation |
| [1763](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1763) | Action (button) | Apply filters |  | Name, enabled state, result, focus |
| [1764](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryAdvancedSearch.tsx#L1764) | Navigate (a) | Clear Filters | {clearHref} | Destination, active state, Back |

## components/InventoryBrowser.tsx

Possible routes: /card-hunt, /imports/scan, /inventory, /public/inventory/[username], /public/inventory, /public/wishlist/[username]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [460](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L460) | Action (button) | {`Decrease copies selected from ${inventoryRowControlName(row)}`} | {() =&gt; onChange(Number.isSafeInteger(value) ? value - 1 : row.quantity)} | Name, enabled state, result, focus |
| [466](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L466) | Field (input) | {`Copies selected from ${inventoryRowControlName(row)}`} | {(event) =&gt; onChange(Number(event.target.value))} | Visible label, default, validation |
| [476](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L476) | Action (button) | {`Increase copies selected from ${inventoryRowControlName(row)}`} | {() =&gt; onChange(Number.isSafeInteger(value) ? value + 1 : row.quantity)} | Name, enabled state, result, focus |
| [692](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L692) | Action (button) | {currentLabel} | {() =&gt; setShowBack((value) =&gt; !value)} | Name, enabled state, result, focus |
| [752](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L752) | Navigate (a) | Find in inventory | {`/inventory?cardName=${encodeURIComponent(partner.name)}`} | Destination, active state, Back |
| [759](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L759) | Navigate (a) | View on Scryfall | {partner.scryfallUri} | Destination, active state, Back |
| [981](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L981) | Action (button) | Price history {showFinish ? ` · ${finish}` : null} {open ? "Hide" : "Show"} | {() =&gt; setOpen((value) =&gt; !value)} | Name, enabled state, result, focus |
| [1104](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1104) | Disclosure (summary) | Add to deck |  | Expanded state, keyboard, focus |
| [1121](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1121) | Field (select) | {deckTargets.map((deck) =&gt; ( {deck.ownerName ? `${deck.ownerName} — ` : ""} {deck.name} ({deckFo | deckId | Visible label, default, validation |
| [1127](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1127) | Choice (option) | {deck.ownerName ? `${deck.ownerName} — ` : ""} {deck.name} ( {deckFormatLabel(deck.format)} ) | {deck.id} | Visible label, default, validation |
| [1143](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1143) | Field (select) | {printingOptions.map((printing) =&gt; ( {printing.label} ))} | cardId | Visible label, default, validation |
| [1149](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1149) | Choice (option) | {printing.label} | {printing.cardId} | Visible label, default, validation |
| [1159](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1159) | Field (select) | {inventoryDeckSections.map((section) =&gt; ( {deckSectionLabel(section)} ))} | section | Visible label, default, validation |
| [1165](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1165) | Choice (option) | {deckSectionLabel(section)} | {section} | Visible label, default, validation |
| [1173](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1173) | Field (input) | Qty | quantity | Visible label, default, validation |
| [1183](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1183) | Submit (SubmitButton) | Add to deck list |  | Verb, pending, receipt, retry |
| [1310](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1310) | Action (dialog) | {huntOpen && ( Find available copies of {row.cardName} Back to card details )} {row.cardName} {c | {(event) =&gt; { if (event.target !== event.currentTarget) return; const rect = event.currentTarge | Name, enabled state, result, focus |
| [1336](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1336) | Action (button) | Back to card details | {closeView} | Name, enabled state, result, focus |
| [1354](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1354) | Action (button) | Find available copies | {openHunt} | Name, enabled state, result, focus |
| [1383](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1383) | Field (input) | {`Wishlist quantity from ${tradeWishlistTargets[0].ownerName}`} | quantity | Visible label, default, validation |
| [1393](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1393) | Submit (SubmitButton) | {tradeWishlistTargets[0].wishlistedQuantity ? "Update" : `Wishlist from ${tradeWishlistTargets[0 |  | Verb, pending, receipt, retry |
| [1405](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1405) | Disclosure (summary) | Choose trade target |  | Expanded state, keyboard, focus |
| [1457](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1457) | Field (input) | {`Wishlist quantity from ${target.ownerName}`} | quantity | Visible label, default, validation |
| [1469](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1469) | Submit (SubmitButton) | {target.wishlistedQuantity ? "Update" : "Select"} |  | Verb, pending, receipt, retry |
| [1483](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1483) | Action (button) | Give / trade away | {onGive} | Name, enabled state, result, focus |
| [1485](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1485) | Action (button) | Edit Inventory Item | {onEdit} | Name, enabled state, result, focus |
| [1493](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1493) | Action (button) | Audit Trail | {onAudit} | Name, enabled state, result, focus |
| [1501](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1501) | Action (button) | {deleting ? "Deleting…" : "Delete inventory entry"} | {() =&gt; void onDelete()} | Show scope and consequence, cancel safely |
| [1511](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1511) | Action (button) | Close | {onClose} | Name, enabled state, result, focus |
| [1527](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1527) | Action (MeldPartnerLink) | {showPricing && capabilities.canViewPrivateSourceInfo ? ( mixedFinishes ? ( Array.from(new Set(r |  | Name, enabled state, result, focus |
| [1660](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L1660) | Navigate (a) | View on Scryfall | {row.scryfallUri} | Destination, active state, Back |
| [2387](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2387) | Field (input) | {`Select ${inventoryRowControlName(row.original)}`} | {(event) =&gt; { event.stopPropagation(); selectRow(row.original, event, true); }} | Visible label, default, validation |
| [2398](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2398) | Action (SelectedCopyInput) | {selectedRowQuantities[row.original.id] ?? row.original.quantity} | {(value) =&gt; setSelectedRowQuantities((current) =&gt; ({ ...current, [row.original.id]: value, }))} | Name, enabled state, result, focus |
| [2413](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2413) | Action (button) | {row.original.cardName} | {(event) =&gt; { if ( selectionAvailable && (event.shiftKey \|\| event.ctrlKey \|\| event.metaKey) ) s | Name, enabled state, result, focus |
| [2545](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2545) | Disclosure (summary) | {`Actions for ${row.original.cardName}`} |  | Expanded state, keyboard, focus |
| [2552](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2552) | Action (button) | View details | {() =&gt; setSelected(row.original)} | Name, enabled state, result, focus |
| [2560](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2560) | Action (button) | Edit inventory | {() =&gt; { setEditing(row.original); setConfirmed(null); setResults([]); }} | Name, enabled state, result, focus |
| [2572](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2572) | Action (button) | Give / trade away | {()=&gt;setHandoffRow(row.original)} | Name, enabled state, result, focus |
| [2574](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2574) | Action (button) | Delete inventory | {() =&gt; submitBulkDelete({ itemIds: getRowSourceIds(row.original), entriesCount: getRowSourceIds | Show scope and consequence, cancel safely |
| [2644](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2644) | Disclosure (summary) | Columns |  | Expanded state, keyboard, focus |
| [2658](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2658) | Field (input) | {" "} {c.columnDef.header as string} | {c.getToggleVisibilityHandler()} | Visible label, default, validation |
| [2674](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2674) | Choice (option) | {section} | {section} | Visible label, default, validation |
| [2686](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2686) | Action (button) | Check pending handoff | {()=&gt;setResumeHandoff(true)} | Name, enabled state, result, focus |
| [2715](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2715) | Action (button) | Table View | {() =&gt; { setViewMode("table"); localStorage.setItem("inventoryViewMode", "table"); }} | Name, enabled state, result, focus |
| [2729](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2729) | Action (button) | Binder View | {() =&gt; { setViewMode("binder"); localStorage.setItem("inventoryViewMode", "binder"); }} | Name, enabled state, result, focus |
| [2745](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2745) | Field (select) | Sort cards by | {event =&gt; { rememberScrollPosition(); window.location.replace(inventorySortHref(sortActionPath  | Visible label, default, validation |
| [2749](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2749) | Choice (option) | {typeof column.columnDef.header === "string" ? column.columnDef.header : "Preferred Price"} | {column.id} | Visible label, default, validation |
| [2752](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2752) | Action (button) | Reverse sort direction | {() =&gt; { rememberScrollPosition(); window.location.replace(inventorySortHref(sortActionPath \|\|  | Name, enabled state, result, focus |
| [2759](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2759) | Field (select) | Inventory display | {(event) =&gt; { const next = event.target.value as "exact" \| "grouped"; setLoadedRows(rows); setP | Visible label, default, validation |
| [2770](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2770) | Choice (option) | Exact printings | exact | Visible label, default, validation |
| [2771](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2771) | Choice (option) | Grouped by card | grouped | Visible label, default, validation |
| [2776](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2776) | Action (button) | Small | {() =&gt; { setCardSize("small"); localStorage.setItem("inventoryCardSize", "small"); }} | Name, enabled state, result, focus |
| [2789](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2789) | Action (button) | Medium | {() =&gt; { setCardSize("medium"); localStorage.setItem("inventoryCardSize", "medium"); }} | Name, enabled state, result, focus |
| [2802](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2802) | Action (button) | Large | {() =&gt; { setCardSize("large"); localStorage.setItem("inventoryCardSize", "large"); }} | Name, enabled state, result, focus |
| [2818](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2818) | Field (select) | {wishlistMode ? "Wishlist page size" : "Inventory page size"} | {(event) =&gt; { const next = Number(event.target.value); setPageSize(next); setPagination({ pageI | Visible label, default, validation |
| [2831](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2831) | Choice (option) | {size} | {size} | Visible label, default, validation |
| [2837](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2837) | Field (select) | {wishlistMode ? "Wishlist browsing mode" : "Inventory browsing mode"} | {(event) =&gt; { const next = event.target.value as "paginated" \| "infinite"; setBrowsingMode(next | Visible label, default, validation |
| [2849](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2849) | Choice (option) | Paginated | paginated | Visible label, default, validation |
| [2850](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2850) | Choice (option) | Infinite scroll | infinite | Visible label, default, validation |
| [2876](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2876) | Navigate (a) | Import / Export | {importExportHref} | Destination, active state, Back |
| [2883](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2883) | Action (button) | Select all matching filters | {() =&gt; { selectionAnchor.current = null; setSelectedItemIds(new Set()); setSelectedRowQuantitie | Name, enabled state, result, focus |
| [2895](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2895) | Action (button) | Clear selection | {clearSelection} | Name, enabled state, result, focus |
| [2904](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2904) | Action (button) | Move cards… | {() =&gt; { setMoveError(""); setMoveOpen(true); }} | Name, enabled state, result, focus |
| [2917](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2917) | Disclosure (summary) | More actions ⋯ |  | Expanded state, keyboard, focus |
| [2954](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2954) | Submit (button) | {label} |  | Verb, pending, receipt, retry |
| [2963](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2963) | Action (button) | {deletingBulk ? "Deleting…" : "Delete selected"} | {() =&gt; submitBulkDelete()} | Show scope and consequence, cancel safely |
| [2994](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L2994) | Action (form) | {selectedEntriesCount} selected {selectionEntryLabel(selectedEntriesCount)} ·{" "} {selectedCard | {async (event) =&gt; { event.preventDefault(); const form = event.currentTarget; const fd = new Fo | Name, enabled state, result, focus |
| [3139](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3139) | Action (button) | {label} {mode === "fill" && fillAvailable != null && ( {fillAvailable} spaces left )} | {() =&gt; { setQuantityMode(mode); if (mode === "custom" && !moveLimit) setMoveLimit( String(Math. | Name, enabled state, result, focus |
| [3174](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3174) | Field (input) | Maximum copies to move { setQuantityMode("custom"); setMoveLimit(event.target.value); }} require | {(event) =&gt; { setQuantityMode("custom"); setMoveLimit(event.target.value); }} | Visible label, default, validation |
| [3208](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3208) | Disclosure (summary) | Add a note to the move |  | Expanded state, keyboard, focus |
| [3213](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3213) | Field (input) | Reason | reason | Visible label, default, validation |
| [3227](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3227) | Disclosure (summary) | Add a note to the move |  | Expanded state, keyboard, focus |
| [3229](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3229) | Field (input) | Reason | reason | Visible label, default, validation |
| [3280](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3280) | Action (button) | Cancel | {() =&gt; setMoveOpen(false)} | Name, enabled state, result, focus |
| [3288](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3288) | Submit (button) | {movingBulk ? ( Moving… ) : ( `Move ${allMatchingSelected ? "up to " : ""}${Number.isFinite(plan |  | Verb, pending, receipt, retry |
| [3327](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3327) | Navigate (a) | {flexRender(h.column.columnDef.header, h.getContext())} {h.column.getIsSorted() && {h.column.get | {inventorySortHref(sortActionPath \|\| (uiMode === "public-readonly" ? "/public/inventory" : "/in | Destination, active state, Back |
| [3355](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3355) | Action (tr) | {r.getVisibleCells().map((c) =&gt; ( {c.column.columnDef.cell ? flexRender( c.column.columnDef.cell | {(event) =&gt; { if ( (event.target as HTMLElement).closest( "button,a,input,select,textarea,summa | Name, enabled state, result, focus |
| [3431](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3431) | Field (input) | {`Select ${inventoryRowControlName(row)}`} | {(event) =&gt; { event.stopPropagation(); selectRow(row, event, true); }} | Visible label, default, validation |
| [3444](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3444) | Action (SelectedCopyInput) | {selectedRowQuantities[row.id] ?? row.quantity} | {(value) =&gt; setSelectedRowQuantities((current) =&gt; ({ ...current, [row.id]: value, }))} | Name, enabled state, result, focus |
| [3450](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3450) | Action (button) | {shouldShowOwnerColor ? ( ) : null} {getCardImage(row) ? ( ) : ( {row.cardName} )} {row.wishlist | {(event) =&gt; { if ( selectionAvailable && (event.shiftKey \|\| event.ctrlKey \|\| event.metaKey) ) s | Name, enabled state, result, focus |
| [3566](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3566) | Action (button) | Previous page | {() =&gt; pageHref && router.push(pageHref(currentPage - 1))} | Name, enabled state, result, focus |
| [3577](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3577) | Action (button) | Next page | {() =&gt; pageHref && router.push(pageHref(currentPage + 1))} | Name, enabled state, result, focus |
| [3593](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3593) | Action (button) | Retry | {() =&gt; { setLoadMoreError(""); void loadMoreRows(); }} | Name, enabled state, result, focus |
| [3614](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3614) | Navigate (a) | View history | /inventory/handoffs | Destination, active state, Back |
| [3614](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3614) | Action (button) | Dismiss | {()=&gt;setHandoffMessage("")} | Name, enabled state, result, focus |
| [3660](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3660) | Action (dialog) | Inventory audit trail | {(event) =&gt; { if (event.target !== event.currentTarget) return; const rect = event.currentTarge | Name, enabled state, result, focus |
| [3682](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3682) | Action (button) | Close | {closeAuditTrail} | Name, enabled state, result, focus |
| [3709](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3709) | Action (dialog) | Edit Inventory Item | {(event) =&gt; { if (event.target !== event.currentTarget) return; const rect = event.currentTarge | Name, enabled state, result, focus |
| [3727](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3727) | Action (button) | Close | {() =&gt; setEditing(null)} | Name, enabled state, result, focus |
| [3752](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3752) | Field (input) | Card name or Scryfall query, e.g. command tower set:c20 | stackPrintingQuery | Visible label, default, validation |
| [3758](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3758) | Action (button) | {searchingPrintings ? "Searching..." : "Search"} | {async () =&gt; { const q = ( document.getElementById( "stackPrintingQuery", ) as HTMLInputElement | Name, enabled state, result, focus |
| [3800](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3800) | Action (button) | {r.name} ( {r.set.toUpperCase()} ) # {r.collector_number} {" "} - {r.rarity} | {() =&gt; setConfirmed(r)} | Name, enabled state, result, focus |
| [3910](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3910) | Action (button) | {editingStackId === stackId ? "Cancel" : "Edit"} | {() =&gt; { setEditingStackId( editingStackId === stackId ? "" : stackId, ); setSplittingStackId(" | Name, enabled state, result, focus |
| [3922](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3922) | Action (button) | {splittingStackId === stackId ? "Cancel" : "Split"} | {() =&gt; { setSplittingStackId( splittingStackId === stackId ? "" : stackId, ); setEditingStackId | Name, enabled state, result, focus |
| [3966](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3966) | Field (input) | Quantity | quantity | Visible label, default, validation |
| [3976](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3976) | Field (select) | {editableNormalLocations.map((location) =&gt; ( {location.name} ))} | locationId | Visible label, default, validation |
| [3982](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3982) | Choice (option) | {location.name} | {location.id} | Visible label, default, validation |
| [3990](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3990) | Field (select) | nonfoil foil etched | foilStatus | Visible label, default, validation |
| [3995](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3995) | Choice (option) | nonfoil | NONFOIL | Visible label, default, validation |
| [3996](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3996) | Choice (option) | foil | FOIL | Visible label, default, validation |
| [3997](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L3997) | Choice (option) | etched | ETCHED | Visible label, default, validation |
| [4002](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4002) | Field (input) | e.g. Section 1 | locationSection | Visible label, default, validation |
| [4013](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4013) | Field (select) | NM LP MP HP DMG | condition | Visible label, default, validation |
| [4018](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4018) | Choice (option) | NM |  | Visible label, default, validation |
| [4019](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4019) | Choice (option) | LP |  | Visible label, default, validation |
| [4020](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4020) | Choice (option) | MP |  | Visible label, default, validation |
| [4021](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4021) | Choice (option) | HP |  | Visible label, default, validation |
| [4022](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4022) | Choice (option) | DMG |  | Visible label, default, validation |
| [4027](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4027) | Field (input) | Language | language | Visible label, default, validation |
| [4037](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4037) | Field (select) | legacy scan import trade manual correction prize other | sourceType | Visible label, default, validation |
| [4045](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4045) | Choice (option) | legacy | PULL | Visible label, default, validation |
| [4046](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4046) | Choice (option) | scan | ACQUISITION | Visible label, default, validation |
| [4047](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4047) | Choice (option) | import | CSV_PULL_IMPORT | Visible label, default, validation |
| [4050](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4050) | Choice (option) | trade | TRADE | Visible label, default, validation |
| [4051](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4051) | Choice (option) | manual | MANUAL | Visible label, default, validation |
| [4052](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4052) | Choice (option) | correction | CORRECTION | Visible label, default, validation |
| [4053](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4053) | Choice (option) | prize | PRIZE | Visible label, default, validation |
| [4054](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4054) | Choice (option) | other | OTHER | Visible label, default, validation |
| [4061](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4061) | Field (textarea) | Notes | notes | Visible label, default, validation |
| [4069](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4069) | Field (input) | Reason | reason | Visible label, default, validation |
| [4077](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4077) | Submit (SubmitButton) | Save stack |  | Verb, pending, receipt, retry |
| [4113](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4113) | Field (input) | Split quantity | quantity | Visible label, default, validation |
| [4124](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4124) | Field (select) | {editableNormalLocations.map((location) =&gt; ( {location.name} ))} | locationId | Visible label, default, validation |
| [4130](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4130) | Choice (option) | {location.name} | {location.id} | Visible label, default, validation |
| [4138](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4138) | Field (select) | nonfoil foil etched | foilStatus | Visible label, default, validation |
| [4143](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4143) | Choice (option) | nonfoil | NONFOIL | Visible label, default, validation |
| [4144](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4144) | Choice (option) | foil | FOIL | Visible label, default, validation |
| [4145](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4145) | Choice (option) | etched | ETCHED | Visible label, default, validation |
| [4150](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4150) | Field (input) | e.g. Section 1 | locationSection | Visible label, default, validation |
| [4161](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4161) | Field (select) | NM LP MP HP DMG | condition | Visible label, default, validation |
| [4166](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4166) | Choice (option) | NM |  | Visible label, default, validation |
| [4167](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4167) | Choice (option) | LP |  | Visible label, default, validation |
| [4168](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4168) | Choice (option) | MP |  | Visible label, default, validation |
| [4169](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4169) | Choice (option) | HP |  | Visible label, default, validation |
| [4170](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4170) | Choice (option) | DMG |  | Visible label, default, validation |
| [4175](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4175) | Field (input) | Language | language | Visible label, default, validation |
| [4185](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4185) | Field (select) | legacy scan import trade manual correction prize other | sourceType | Visible label, default, validation |
| [4193](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4193) | Choice (option) | legacy | PULL | Visible label, default, validation |
| [4194](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4194) | Choice (option) | scan | ACQUISITION | Visible label, default, validation |
| [4195](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4195) | Choice (option) | import | CSV_PULL_IMPORT | Visible label, default, validation |
| [4198](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4198) | Choice (option) | trade | TRADE | Visible label, default, validation |
| [4199](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4199) | Choice (option) | manual | MANUAL | Visible label, default, validation |
| [4200](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4200) | Choice (option) | correction | CORRECTION | Visible label, default, validation |
| [4201](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4201) | Choice (option) | prize | PRIZE | Visible label, default, validation |
| [4202](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4202) | Choice (option) | other | OTHER | Visible label, default, validation |
| [4209](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4209) | Field (textarea) | Notes for split stack | notes | Visible label, default, validation |
| [4217](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4217) | Field (input) | Reason | reason | Visible label, default, validation |
| [4225](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4225) | Submit (SubmitButton) | Split stack |  | Verb, pending, receipt, retry |
| [4278](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4278) | Field (select) | {players.map((p) =&gt; ( {p.name} ))} | currentOwnerId | Visible label, default, validation |
| [4284](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4284) | Choice (option) | {p.name} | {p.id} | Visible label, default, validation |
| [4293](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4293) | Field (select) | Unassigned {locations.map((location) =&gt; ( {location.name} ))} | locationId | Visible label, default, validation |
| [4298](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4298) | Choice (option) | Unassigned |  | Visible label, default, validation |
| [4300](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4300) | Choice (option) | {location.name} | {location.id} | Visible label, default, validation |
| [4308](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4308) | Field (input) | Quantity | quantity | Visible label, default, validation |
| [4318](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4318) | Field (select) | nonfoil foil etched | foilStatus | Visible label, default, validation |
| [4323](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4323) | Choice (option) | nonfoil | NONFOIL | Visible label, default, validation |
| [4324](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4324) | Choice (option) | foil | FOIL | Visible label, default, validation |
| [4325](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4325) | Choice (option) | etched | ETCHED | Visible label, default, validation |
| [4330](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4330) | Field (select) | NM LP MP HP DMG | condition | Visible label, default, validation |
| [4335](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4335) | Choice (option) | NM |  | Visible label, default, validation |
| [4336](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4336) | Choice (option) | LP |  | Visible label, default, validation |
| [4337](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4337) | Choice (option) | MP |  | Visible label, default, validation |
| [4338](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4338) | Choice (option) | HP |  | Visible label, default, validation |
| [4339](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4339) | Choice (option) | DMG |  | Visible label, default, validation |
| [4344](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4344) | Field (input) | Language | language | Visible label, default, validation |
| [4355](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4355) | Field (select) | legacy scan import trade manual correction prize other | sourceType | Visible label, default, validation |
| [4360](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4360) | Choice (option) | legacy | PULL | Visible label, default, validation |
| [4361](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4361) | Choice (option) | scan | ACQUISITION | Visible label, default, validation |
| [4362](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4362) | Choice (option) | import | CSV_PULL_IMPORT | Visible label, default, validation |
| [4363](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4363) | Choice (option) | trade | TRADE | Visible label, default, validation |
| [4364](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4364) | Choice (option) | manual | MANUAL | Visible label, default, validation |
| [4365](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4365) | Choice (option) | correction | CORRECTION | Visible label, default, validation |
| [4366](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4366) | Choice (option) | prize | PRIZE | Visible label, default, validation |
| [4367](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4367) | Choice (option) | other | OTHER | Visible label, default, validation |
| [4372](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4372) | Field (input) | Reason for change | reason | Visible label, default, validation |
| [4384](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4384) | Field (textarea) | Notes | notes | Visible label, default, validation |
| [4401](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4401) | Field (input) | Card name or Scryfall query, e.g. command tower set:c20 | printingQuery | Visible label, default, validation |
| [4407](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4407) | Action (button) | {searchingPrintings ? "Searching…" : "Search"} | {async () =&gt; { const q = ( document.getElementById( "printingQuery", ) as HTMLInputElement )?.v | Name, enabled state, result, focus |
| [4448](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4448) | Action (button) | {r.name} ( {r.set.toUpperCase()} ) # {r.collector_number} • {r.rarity} | {() =&gt; setConfirmed(r)} | Name, enabled state, result, focus |
| [4471](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4471) | Action (button) | Cancel | {() =&gt; setEditing(null)} | Name, enabled state, result, focus |
| [4478](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4478) | Submit (SubmitButton) | Save Changes |  | Verb, pending, receipt, retry |
| [4489](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4489) | Disclosure (summary) | Delete Inventory Item |  | Show scope and consequence, cancel safely |
| [4537](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4537) | Field (input) | Reason for deleting this inventory item | deleteReason | Visible label, default, validation |
| [4544](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryBrowser.tsx#L4544) | Submit (SubmitButton) | Confirm Delete Inventory Item |  | Show scope and consequence, cancel safely |

## components/InventoryExportForm.tsx

Possible routes: /imports

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [54](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryExportForm.tsx#L54) | Field (select) | Whole collection Specific location | {(event) =&gt; { const nextScope = event.target.value as "owner" \| "location"; setScope(nextScope) | Visible label, default, validation |
| [66](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryExportForm.tsx#L66) | Choice (option) | Whole collection | owner | Visible label, default, validation |
| [67](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryExportForm.tsx#L67) | Choice (option) | Specific location | location | Visible label, default, validation |
| [74](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryExportForm.tsx#L74) | Field (select) | {owners.map((owner) =&gt; ( {owner.name} ))} | {(event) =&gt; { const nextOwnerId = event.target.value; const nextOwner = owners.find( (owner) =&gt; | Visible label, default, validation |
| [88](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryExportForm.tsx#L88) | Choice (option) | {owner.name} | {owner.id} | Visible label, default, validation |
| [100](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryExportForm.tsx#L100) | Field (select) | {locations.length ? "Choose a location" : "No locations available"} {locations.map((location) =&gt; | {(event) =&gt; setLocationId(event.target.value)} | Visible label, default, validation |
| [108](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryExportForm.tsx#L108) | Choice (option) | {locations.length ? "Choose a location" : "No locations available"} |  | Visible label, default, validation |
| [112](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryExportForm.tsx#L112) | Choice (option) | {location.name} | {location.id} | Visible label, default, validation |
| [121](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryExportForm.tsx#L121) | Field (select) | MTG Archives full CSV Moxfield collection CSV | format | Visible label, default, validation |
| [122](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryExportForm.tsx#L122) | Choice (option) | MTG Archives full CSV | full | Visible label, default, validation |
| [123](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryExportForm.tsx#L123) | Choice (option) | Moxfield collection CSV | moxfield | Visible label, default, validation |
| [128](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryExportForm.tsx#L128) | Submit (SubmitButton) | Download CSV |  | Verb, pending, receipt, retry |

## components/InventoryMoveDialog.tsx

Possible routes: /card-hunt, /imports/scan, /inventory, /public/inventory/[username], /public/inventory, /public/wishlist/[username]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [51](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryMoveDialog.tsx#L51) | Action (button) | Close move panel | {onClose} | Name, enabled state, result, focus |

## components/InventoryQuickCardNameSearch.tsx

Possible routes: /inventory, /public/inventory/[username], /public/inventory, /public/wishlist/[username]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [197](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryQuickCardNameSearch.tsx#L197) | Action (form) | {entries.map(([key, entryValue], index) =&gt; ( ))} Quick card name search { setValue(event.target. | {handleSubmit} | Name, enabled state, result, focus |
| [217](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryQuickCardNameSearch.tsx#L217) | Field (input) | Search card name… | {(event) =&gt; { setValue(event.target.value); setOpen(true); }} | Visible label, default, validation |
| [244](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryQuickCardNameSearch.tsx#L244) | Action (button) | {suggestion.label} {suggestion.description ? ( {suggestion.description} ) : null} |  | Name, enabled state, result, focus |
| [276](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryQuickCardNameSearch.tsx#L276) | Action (button) | Search |  | Name, enabled state, result, focus |
| [278](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryQuickCardNameSearch.tsx#L278) | Navigate (a) | Clear | {clearHref} | Destination, active state, Back |

## components/InventoryWorkspace.tsx

Possible routes: /card-hunt, /imports/scan, /inventory, /public/inventory/[username], /public/inventory, /public/wishlist/[username]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [27](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryWorkspace.tsx#L27) | Disclosure (summary) | View options |  | Expanded state, keyboard, focus |
| [134](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryWorkspace.tsx#L134) | Action (button) | Filters — Advanced Inventory Search | {() =&gt; { if (open) close(); else { setOpen(true); sessionStorage.setItem(STORAGE_KEY, "open");  | Name, enabled state, result, focus |
| [166](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/InventoryWorkspace.tsx#L166) | Action (button) | Close filters | {close} | Name, enabled state, result, focus |

## components/LocationBrowseFilters.tsx

Possible routes: /locations

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [101](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationBrowseFilters.tsx#L101) | Action (form) | {params.parent && ( )} {deck && } {deck ? "Search deck locations" : `Search locations${params.pa | {(event) =&gt; { event.preventDefault(); navigate({ q: query }); }} | Name, enabled state, result, focus |
| [120](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationBrowseFilters.tsx#L120) | Field (input) | Name, full storage path, or type | {(event) =&gt; { setQuery(event.target.value); if (!composing.current) navigate({ q: event.target. | Visible label, default, validation |
| [139](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationBrowseFilters.tsx#L139) | Action (button) | {deck ? "Find decks" : "Find locations"} |  | Name, enabled state, result, focus |
| [147](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationBrowseFilters.tsx#L147) | Field (select) | Space | {(event) =&gt; navigate({ space: event.target.value, q: query }) } | Visible label, default, validation |
| [156](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationBrowseFilters.tsx#L156) | Choice (option) | Any space |  | Visible label, default, validation |
| [157](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationBrowseFilters.tsx#L157) | Choice (option) | Space remaining | available | Visible label, default, validation |
| [158](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationBrowseFilters.tsx#L158) | Choice (option) | Full or over capacity | full | Visible label, default, validation |
| [159](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationBrowseFilters.tsx#L159) | Choice (option) | Empty locations | empty | Visible label, default, validation |
| [160](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationBrowseFilters.tsx#L160) | Choice (option) | Capacity not set | unknown | Visible label, default, validation |
| [165](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationBrowseFilters.tsx#L165) | Field (select) | Type | {(event) =&gt; navigate({ type: event.target.value, q: query }) } | Visible label, default, validation |
| [174](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationBrowseFilters.tsx#L174) | Choice (option) | All types |  | Visible label, default, validation |
| [176](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationBrowseFilters.tsx#L176) | Choice (option) | {type} |  | Visible label, default, validation |
| [182](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationBrowseFilters.tsx#L182) | Field (select) | Status | {(event) =&gt; navigate({ status: event.target.value, q: query }) } | Visible label, default, validation |
| [191](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationBrowseFilters.tsx#L191) | Choice (option) | Active and inactive |  | Visible label, default, validation |
| [192](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationBrowseFilters.tsx#L192) | Choice (option) | Active only | active | Visible label, default, validation |
| [193](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationBrowseFilters.tsx#L193) | Choice (option) | Inactive only | inactive | Visible label, default, validation |
| [207](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationBrowseFilters.tsx#L207) | Navigate (a) | Clear filters {params.parent ? " and branch" : ""} | {deck ? "/locations?view=decks" : "/locations"} | Destination, active state, Back |

## components/LocationContentsDeleteForm.tsx

Possible routes: /locations

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [79](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationContentsDeleteForm.tsx#L79) | Field (input) | {`Type DELETE or ${locationName}`} | {(event) =&gt; setConfirmText(event.target.value)} | Show scope and consequence, cancel safely |
| [86](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationContentsDeleteForm.tsx#L86) | Action (button) | {isPending ? : null} {isPending ? "Deleting contents…" : "Delete contents"} | {submitDelete} | Show scope and consequence, cancel safely |

## components/LocationCreateWizard.tsx

Possible routes: /locations

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [87](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationCreateWizard.tsx#L87) | Action (form) | Create location | {(event) =&gt; { if (step !== 2) { event.preventDefault(); next(); } }} | Name, enabled state, result, focus |
| [132](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationCreateWizard.tsx#L132) | Field (input) | Box-0001 | {(event) =&gt; setName(event.target.value)} | Visible label, default, validation |
| [144](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationCreateWizard.tsx#L144) | Field (select) | Location type | {(event) =&gt; { setType(event.target.value); setNewType(""); setLayout( types.find((type) =&gt; type | Visible label, default, validation |
| [159](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationCreateWizard.tsx#L159) | Choice (option) | No type |  | Visible label, default, validation |
| [161](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationCreateWizard.tsx#L161) | Choice (option) | {type.name} |  | Visible label, default, validation |
| [165](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationCreateWizard.tsx#L165) | Field (input) | {setIsBulk(event.target.checked);if(event.target.checked && layout.capacity === null && !layout. | {event=&gt;{setIsBulk(event.target.checked);if(event.target.checked && layout.capacity === null && | Visible label, default, validation |
| [173](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationCreateWizard.tsx#L173) | Disclosure (summary) | New type, description and visibility |  | Expanded state, keyboard, focus |
| [179](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationCreateWizard.tsx#L179) | Field (input) | New location type { setNewType(event.target.value); setType(""); }} className={cn(filterInputCla | {(event) =&gt; { setNewType(event.target.value); setType(""); }} | Visible label, default, validation |
| [192](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationCreateWizard.tsx#L192) | Field (input) | Description | description | Visible label, default, validation |
| [199](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationCreateWizard.tsx#L199) | Field (select) | Use account default Private Public | visibility | Visible label, default, validation |
| [204](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationCreateWizard.tsx#L204) | Choice (option) | Use account default | INHERIT | Visible label, default, validation |
| [205](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationCreateWizard.tsx#L205) | Choice (option) | Private | PRIVATE | Visible label, default, validation |
| [206](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationCreateWizard.tsx#L206) | Choice (option) | Public | PUBLIC | Visible label, default, validation |
| [224](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationCreateWizard.tsx#L224) | Action (StorageLayoutFields) | {newType ? "This layout will also be the starting default for your new type." : type ? `Starting | {setLayout} | Name, enabled state, result, focus |
| [262](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationCreateWizard.tsx#L262) | Action (button) | Back | {() =&gt; go(step - 1)} | Name, enabled state, result, focus |
| [272](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationCreateWizard.tsx#L272) | Action (button) | Continue | {(event) =&gt; { event.preventDefault(); next(); }} | Name, enabled state, result, focus |
| [284](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationCreateWizard.tsx#L284) | Submit (button) | {pending ? "Creating location…" : "Create Location"} |  | Verb, pending, receipt, retry |

## components/LocationMoveForm.tsx

Possible routes: /locations

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [51](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationMoveForm.tsx#L51) | Action (LocationSearchSelect) | {source.name} — {source.quantity.toLocaleString()}{" "} copies / {source.entries.toLocaleString( | {(id) =&gt; { setDestinationId(id); setConfirmed(false); }} | Name, enabled state, result, focus |
| [64](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationMoveForm.tsx#L64) | Field (input) | setConfirmed(event.target.checked)} /&gt; Confirm moving all cards from the source location. | {(event) =&gt; setConfirmed(event.target.checked)} | Visible label, default, validation |
| [93](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationMoveForm.tsx#L93) | Submit (SubmitButton) | Move entire location |  | Verb, pending, receipt, retry |

## components/LocationSearchSelect.tsx

Possible routes: /decks/[deckId], /locations

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [57](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationSearchSelect.tsx#L57) | Field (input) | {`Search ${label.toLowerCase()} options`} | {(event) =&gt; setQuery(event.target.value)} | Visible label, default, validation |
| [72](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationSearchSelect.tsx#L72) | Field (select) | {emptyLabel} {options.map((option) =&gt; ( {option.name} ))} | {(event) =&gt; { setLocalValue(event.target.value); onChange?.(event.target.value); }} | Visible label, default, validation |
| [90](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationSearchSelect.tsx#L90) | Choice (option) | {emptyLabel} |  | Visible label, default, validation |
| [92](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationSearchSelect.tsx#L92) | Choice (option) | {option.name} | {option.id} | Visible label, default, validation |
| [129](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationSearchSelect.tsx#L129) | Field (select) | {owners.map((owner) =&gt; ( {owner.name} ))} | {(event) =&gt; { setOwnerId(event.target.value); setParentId(""); }} | Visible label, default, validation |
| [139](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationSearchSelect.tsx#L139) | Choice (option) | {owner.name} | {owner.id} | Visible label, default, validation |
| [148](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationSearchSelect.tsx#L148) | Action (LocationSearchSelect) | parentLocationId | {setParentId} | Name, enabled state, result, focus |

## components/LocationTypeLayoutForm.tsx

Possible routes: /locations

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [28](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationTypeLayoutForm.tsx#L28) | Field (input) | Type name | name | Visible label, default, validation |
| [36](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationTypeLayoutForm.tsx#L36) | Action (StorageLayoutFields) | {id ? ( ) : ( Type name )} Defaults are copied to new locations. Existing locations keep their o | {setLayout} | Name, enabled state, result, focus |
| [51](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/LocationTypeLayoutForm.tsx#L51) | Action (button) | {pending ? "Saving…" : id ? "Save type defaults" : "Create type"} |  | Name, enabled state, result, focus |

## components/PublicInventoryPage.tsx

Possible routes: /public/inventory/[username], /public/inventory

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [545](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PublicInventoryPage.tsx#L545) | Navigate (a) | Clear filters | {clearFiltersHref} | Destination, active state, Back |
| [555](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PublicInventoryPage.tsx#L555) | Navigate (Link) | Log in to manage your own collection visibility. | /login | Destination, active state, Back |

## components/SingleCardInventoryAdd.tsx

Possible routes: /imports

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [106](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SingleCardInventoryAdd.tsx#L106) | Field (input) | Card name or Scryfall query, e.g. command tower set:c20 | {(event) =&gt; setQuery(event.target.value)} | Visible label, default, validation |
| [113](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SingleCardInventoryAdd.tsx#L113) | Action (button) | {loading ? "Searching…" : "Search"} | {search} | Name, enabled state, result, focus |
| [123](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SingleCardInventoryAdd.tsx#L123) | Field (input) | setIncludeScryfall(event.target.checked)} /&gt; Include Scryfall fallback for plain-name searches | {(event) =&gt; setIncludeScryfall(event.target.checked)} | Visible label, default, validation |
| [135](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SingleCardInventoryAdd.tsx#L135) | Action (button) | {result.imageUri ? ( ) : ( )} {result.name} {result.typeLine} {result.setName} · {result.setCode | {() =&gt; setSelected(result)} | Name, enabled state, result, focus |
| [178](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SingleCardInventoryAdd.tsx#L178) | Choice (option) | {section} | {section} | Visible label, default, validation |
| [187](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SingleCardInventoryAdd.tsx#L187) | Field (input) | Quantity setQuantity(Number(event.target.value))} className={cn(filterInputClass, "mt-1 w-full") | {(event) =&gt; setQuantity(Number(event.target.value))} | Visible label, default, validation |
| [198](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SingleCardInventoryAdd.tsx#L198) | Field (select) | Nonfoil Foil Etched | foilStatus | Visible label, default, validation |
| [203](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SingleCardInventoryAdd.tsx#L203) | Choice (option) | Nonfoil | {FoilStatus.NONFOIL} | Visible label, default, validation |
| [204](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SingleCardInventoryAdd.tsx#L204) | Choice (option) | Foil | {FoilStatus.FOIL} | Visible label, default, validation |
| [205](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SingleCardInventoryAdd.tsx#L205) | Choice (option) | Etched | {FoilStatus.ETCHED} | Visible label, default, validation |
| [210](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SingleCardInventoryAdd.tsx#L210) | Field (input) | Condition | condition | Visible label, default, validation |
| [218](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SingleCardInventoryAdd.tsx#L218) | Field (input) | Language | language | Visible label, default, validation |
| [239](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SingleCardInventoryAdd.tsx#L239) | Field (textarea) | Notes | notes | Visible label, default, validation |
| [245](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SingleCardInventoryAdd.tsx#L245) | Submit (SubmitButton) | Add selected printing to inventory |  | Verb, pending, receipt, retry |

## components/StorageDestinationPicker.tsx

Possible routes: /card-hunt, /imports, /imports/scan, /inventory, /public/inventory/[username], /public/inventory, /public/wishlist/[username]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [97](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageDestinationPicker.tsx#L97) | Field (input) | { setOnlyWithRoom(event.target.checked); setActive(0); onCapacityFilterChange?.(event.target.che | {event =&gt; { setOnlyWithRoom(event.target.checked); setActive(0); onCapacityFilterChange?.(event | Visible label, default, validation |
| [108](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageDestinationPicker.tsx#L108) | Action (button) | Keep current destination | {() =&gt; setChoosing(false)} | Name, enabled state, result, focus |
| [123](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageDestinationPicker.tsx#L123) | Field (input) | Search boxes, vaults, or storage paths… | {(event) =&gt; { setSearch(event.target.value); setActive(0); }} | Visible label, default, validation |
| [174](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageDestinationPicker.tsx#L174) | Action (button) | {location.name} {location.type \|\| "Location"} ·{" "} {location.sections .reduce((sum, s) =&gt; sum  | {() =&gt; choose(location)} | Name, enabled state, result, focus |
| [231](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageDestinationPicker.tsx#L231) | Action (button) | Change | {() =&gt; { setChoosing(true); requestAnimationFrame(() =&gt; searchRef.current?.focus()); }} | Name, enabled state, result, focus |
| [257](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageDestinationPicker.tsx#L257) | Field (input) | setOnlyWithRoom(event.target.checked)} /&gt; Only sections with room | {(event) =&gt; setOnlyWithRoom(event.target.checked)} | Visible label, default, validation |
| [269](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageDestinationPicker.tsx#L269) | Action (button) | {s.name} {section === s.name ? "✓" : ""} {spaceLabel(s, parentRoom)} {s.capacity !== null && ( s | {() =&gt; { onSectionChange(s.name); setCustomSection(false); }} | Name, enabled state, result, focus |
| [321](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageDestinationPicker.tsx#L321) | Action (button) | No section | {() =&gt; { onSectionChange(""); setCustomSection(false); }} | Name, enabled state, result, focus |
| [337](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageDestinationPicker.tsx#L337) | Action (button) | + Custom section | {() =&gt; setCustomSection(true)} | Name, enabled state, result, focus |
| [350](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageDestinationPicker.tsx#L350) | Field (input) | Section name | {(event) =&gt; onSectionChange(event.target.value)} | Visible label, default, validation |

## components/StorageLayoutFields.tsx

Possible routes: /locations

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [44](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageLayoutFields.tsx#L44) | Action (button) | {label} | {() =&gt; { setMode(id); setError(""); onChange( id === "none" ? { capacity: null, sections: [] }  | Name, enabled state, result, focus |
| [78](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageLayoutFields.tsx#L78) | Field (input) | Location capacity (cards) onChange({ ...value, capacity: numberValue(event.target.value) }) } /&gt; | {(event) =&gt; onChange({ ...value, capacity: numberValue(event.target.value) }) } | Visible label, default, validation |
| [95](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageLayoutFields.tsx#L95) | Disclosure (summary) | {value.sections.length ? "Generate a different section layout" : "Set up your sections"} |  | Expanded state, keyboard, focus |
| [103](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageLayoutFields.tsx#L103) | Field (input) | Number of sections | {(event) =&gt; setCount(event.target.value)} | Visible label, default, validation |
| [116](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageLayoutFields.tsx#L116) | Field (input) | Name prefix setPrefix(event.target.value)} className={cn(filterInputClass, "mt-1 block w-40 max- | {(event) =&gt; setPrefix(event.target.value)} | Visible label, default, validation |
| [125](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageLayoutFields.tsx#L125) | Field (input) | Cards per section (optional) setCommonCapacity(event.target.value)} className={cn(filterInputCla | {(event) =&gt; setCommonCapacity(event.target.value)} | Visible label, default, validation |
| [135](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageLayoutFields.tsx#L135) | Action (button) | {value.sections.length ? "Regenerate sections" : "Generate sections"} | {() =&gt; { const length = Number(count), capacity = numberValue(commonCapacity); if ( !Number.isI | Name, enabled state, result, focus |
| [199](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageLayoutFields.tsx#L199) | Field (input) | Section {index + 1} name onChange({ ...value, sections: value.sections.map((row, i) =&gt; i === ind | {(event) =&gt; onChange({ ...value, sections: value.sections.map((row, i) =&gt; i === index ? { ...ro | Visible label, default, validation |
| [218](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageLayoutFields.tsx#L218) | Field (input) | Section {index + 1} capacity onChange({ ...value, sections: value.sections.map((row, i) =&gt; i === | {(event) =&gt; onChange({ ...value, sections: value.sections.map((row, i) =&gt; i === index ? { ...ro | Visible label, default, validation |
| [240](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageLayoutFields.tsx#L240) | Action (button) | {`Remove section ${index + 1}`} | {() =&gt; onChange({ ...value, sections: value.sections.filter((_, i) =&gt; i !== index), }) } | Name, enabled state, result, focus |
| [258](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageLayoutFields.tsx#L258) | Disclosure (summary) | Optional overall capacity |  | Expanded state, keyboard, focus |
| [263](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageLayoutFields.tsx#L263) | Field (input) | Location capacity (cards) onChange({ ...value, capacity: numberValue(event.target.value), }) } / | {(event) =&gt; onChange({ ...value, capacity: numberValue(event.target.value), }) } | Visible label, default, validation |
| [328](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageLayoutFields.tsx#L328) | Disclosure (summary) | Storage layout and capacity |  | Expanded state, keyboard, focus |
| [335](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/StorageLayoutFields.tsx#L335) | Action (StorageLayoutFields) | Storage layout and capacity These settings affect only this location. Renaming or removing a def | {setValue} | Name, enabled state, result, focus |

## components/VaultSectionMap.tsx

Possible routes: /card-hunt, /imports/scan, /inventory, /locations, /public/inventory/[username], /public/inventory, /public/wishlist/[username]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [81](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/VaultSectionMap.tsx#L81) | Action (button) | {`Move selected to ${name \|\| "Unsectioned"}`} | {() =&gt; onMoveSelection?.(name)} | Name, enabled state, result, focus |
| [112](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/VaultSectionMap.tsx#L112) | Navigate (a) | Browse all sections | {vaultSectionHref(location.id, null, query)} | Destination, active state, Back |
| [157](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/VaultSectionMap.tsx#L157) | Navigate (a) | {`${section.name}, ${spaceLabel(section)}. Browse cards.`} | {vaultSectionHref(location.id, section.name, query)} | Destination, active state, Back |
| [222](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/VaultSectionMap.tsx#L222) | Navigate (a) | {section.name \|\| "Unsectioned"} · {" "} {section.quantity.toLocaleString()} cards | {vaultSectionHref(location.id, section.name, query)} | Destination, active state, Back |
