# Shared and other pages controls

[Control index](../CONTROLS.md)

## app/card-hunt/page.tsx

Possible routes: /card-hunt

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [23](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/card-hunt/page.tsx#L23) | Navigate (Link) | Back to deck | {deckToolHref(initialDeckId, query.from)} | Destination, active state, Back |
| [28](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/card-hunt/page.tsx#L28) | Navigate (Link) | Find cards | /card-hunt | Destination, active state, Back |
| [28](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/card-hunt/page.tsx#L28) | Navigate (Link) | Bulk cleanup | /card-hunt?mode=bulk | Destination, active state, Back |

## app/dashboard/page.tsx

Possible routes: /dashboard

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [201](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/dashboard/page.tsx#L201) | Navigate (Link) | Inventory Search, filter, edit, and export card inventory. | /inventory | Destination, active state, Back |
| [207](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/dashboard/page.tsx#L207) | Navigate (Link) | Add &amp; export Upload a CSV, review matches, and add cards. | /imports | Destination, active state, Back |
| [213](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/dashboard/page.tsx#L213) | Navigate (Link) | Trades Create and respond to user-to-user trade proposals. | /trades | Destination, active state, Back |
| [219](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/dashboard/page.tsx#L219) | Navigate (Link) | Commander League Open standings, record games, and browse League decks. | /league | Destination, active state, Back |
| [228](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/dashboard/page.tsx#L228) | Navigate (Link) | Public Inventory Browse public cards and collections shared by users. | /public/inventory | Destination, active state, Back |

## app/login/page.tsx

Possible routes: /login

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [35](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/login/page.tsx#L35) | Navigate (Link) | Browse public inventory | /public/inventory | Destination, active state, Back |
| [59](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/login/page.tsx#L59) | Field (input) | Username or email | identifier | Visible label, default, validation |
| [67](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/login/page.tsx#L67) | Field (input) | Password | password | Visible label, default, validation |
| [74](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/login/page.tsx#L74) | Submit (SubmitButton) | Log in |  | Verb, pending, receipt, retry |

## app/page.tsx

Possible routes: /

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [22](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/page.tsx#L22) | Navigate (Link) | Open Dashboard | /dashboard | Destination, active state, Back |
| [28](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/page.tsx#L28) | Navigate (Link) | Browse Public Inventory | /public/inventory | Destination, active state, Back |
| [34](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/page.tsx#L34) | Navigate (Link) | Browse My Inventory | /inventory | Destination, active state, Back |
| [40](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/page.tsx#L40) | Navigate (Link) | Log in | /login | Destination, active state, Back |

## app/public/page.tsx

Possible routes: /public

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [18](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/public/page.tsx#L18) | Navigate (Link) | Browse Public Inventory | /public/inventory | Destination, active state, Back |
| [21](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/public/page.tsx#L21) | Navigate (Link) | Browse Public Decks | /public/decks | Destination, active state, Back |

## components/ArchiveNavigation.tsx

Possible routes: /admin/backups, /admin/metadata, /admin/notifications, /admin/notifications/trade-announcements, /admin, /admin/prices, /card-hunt, /change-password, /collector, /dashboard, /decks/[deckId]/analysis, /decks/[deckId]/hands, /decks/[deckId]/import, /decks/[deckId], /decks/[deckId]/playtest, /decks, /imports/batches, /imports/corrections, /imports, /imports/scan, /inventory/handoffs, /inventory, /locations, /login, /notifications, /, /pricing/card/[cardId], /pricing/digest/[observedDate], /pricing, /public/decks, /public/inventory/[username], /public/inventory, /public, /settings/connections/authorize, /settings/connections, /settings/email, /settings, /settings/pricing-alerts, /settings/webhooks, /trades, /wishlist

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [94](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ArchiveNavigation.tsx#L94) | Navigate (Link) | {label} | {href} | Destination, active state, Back |
| [122](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ArchiveNavigation.tsx#L122) | Navigate (Link) | {label} | {href} | Destination, active state, Back |
| [126](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ArchiveNavigation.tsx#L126) | Action (button) | {`${label} sections`} | {() =&gt; { cancelClose(); setExpanded(!expanded); }} | Name, enabled state, result, focus |
| [133](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ArchiveNavigation.tsx#L133) | Navigate (Link) | {text} | {target} | Destination, active state, Back |
| [214](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ArchiveNavigation.tsx#L214) | Navigate (Link) | {label} | {href} | Destination, active state, Back |
| [225](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ArchiveNavigation.tsx#L225) | Action (header) | Skip navigation { if (event.key === "Escape") closeCompactMenu(); }} &gt; Menu {appName} {destinati |  | Name, enabled state, result, focus |
| [248](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ArchiveNavigation.tsx#L248) | Navigate (a) | Skip navigation | #archive-content | Destination, active state, Back |
| [249](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ArchiveNavigation.tsx#L249) | Action (details) | Menu {appName} {destinations.map(([href, label]) =&gt; ( setExpandedDestination((current) =&gt; expand |  | Name, enabled state, result, focus |
| [257](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ArchiveNavigation.tsx#L257) | Disclosure (summary) | Menu |  | Expanded state, keyboard, focus |
| [259](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ArchiveNavigation.tsx#L259) | Navigate (Link) | {appName} | /dashboard | Destination, active state, Back |
| [287](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ArchiveNavigation.tsx#L287) | Action (div) | {currentNavigation} | {() =&gt; setPreview(null)} | Name, enabled state, result, focus |
| [291](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ArchiveNavigation.tsx#L291) | Navigate (Link) | {label} | {href} | Destination, active state, Back |

## components/CollapsiblePanel.tsx

Possible routes: /card-hunt, /imports/scan, /inventory, /public/inventory/[username], /public/inventory, /public/wishlist/[username]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [52](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollapsiblePanel.tsx#L52) | Action (button) | {title} {summary ? ( {summary} ) : null} {open ? "Hide" : "Show"} ▾ | {toggleOpen} | Name, enabled state, result, focus |

## components/CorrectionLibrary.tsx

Possible routes: /imports/corrections

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [19](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CorrectionLibrary.tsx#L19) | Action (button) | Retry original | {() =&gt; { setState("loading"); setAttempt(value =&gt; value + 1); }} | Name, enabled state, result, focus |
| [67](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CorrectionLibrary.tsx#L67) | Field (select) | {owners.map(o =&gt; {o.name} )} | {event =&gt; { setRefreshing(true); setOwner(event.target.value); setCursor(undefined); setHistory | Visible label, default, validation |
| [68](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CorrectionLibrary.tsx#L68) | Choice (option) | {o.name} | {o.id} | Visible label, default, validation |
| [69](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CorrectionLibrary.tsx#L69) | Action (button) | {refreshing ? "Refreshing photos…" : "Refresh photos"} | {refresh} | Name, enabled state, result, focus |
| [70](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CorrectionLibrary.tsx#L70) | Action (button) | Retry | {refresh} | Name, enabled state, result, focus |
| [83](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CorrectionLibrary.tsx#L83) | Action (button) | {original === example.id ? "Hide original" : "View original"} | {() =&gt; setOriginal(original === example.id ? undefined : example.id)} | Name, enabled state, result, focus |
| [84](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CorrectionLibrary.tsx#L84) | Action (button) | Withdraw label | {() =&gt; void change(example, "WITHDRAW_LABEL")} | Name, enabled state, result, focus |
| [85](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CorrectionLibrary.tsx#L85) | Action (button) | Remove example | {() =&gt; setRemove(example.id)} | Name, enabled state, result, focus |
| [86](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CorrectionLibrary.tsx#L86) | Action (button) | {reviewHistory === example.id ? "Hide review history" : "View review history"} | {() =&gt; setReviewHistory(reviewHistory === example.id ? undefined : example.id)} | Name, enabled state, result, focus |
| [94](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CorrectionLibrary.tsx#L94) | Action (button) | Confirm removal | {() =&gt; void change(example, "REMOVE")} | Name, enabled state, result, focus |
| [94](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CorrectionLibrary.tsx#L94) | Action (button) | Keep example | {() =&gt; setRemove(undefined)} | Name, enabled state, result, focus |
| [97](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CorrectionLibrary.tsx#L97) | Action (button) | Previous | {() =&gt; { setRefreshing(true); setCursor(history.at(-1)); setHistory(h =&gt; h.slice(0,-1)); }} | Name, enabled state, result, focus |
| [98](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CorrectionLibrary.tsx#L98) | Action (button) | Next | {() =&gt; { setRefreshing(true); setHistory(h =&gt; [...h, cursor]); setCursor(data.nextCursor ?? und | Name, enabled state, result, focus |

## components/CorrectionReviewHistory.tsx

Possible routes: /imports/corrections

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [42](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CorrectionReviewHistory.tsx#L42) | Action (button) | Retry history | {() =&gt; setReload(value =&gt; value + 1)} | Name, enabled state, result, focus |
| [56](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CorrectionReviewHistory.tsx#L56) | Action (button) | Newer reviews | {() =&gt; { setCursor(previous.at(-1)); setPrevious(items =&gt; items.slice(0, -1)); }} | Name, enabled state, result, focus |
| [58](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CorrectionReviewHistory.tsx#L58) | Action (button) | Older reviews | {() =&gt; { setPrevious(items =&gt; [...items, cursor]); setCursor(data.nextCursor ?? undefined); }} | Name, enabled state, result, focus |

## components/HuntPrintingPicker.tsx

Possible routes: /card-hunt, /imports/scan, /inventory, /public/inventory/[username], /public/inventory, /public/wishlist/[username]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [76](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/HuntPrintingPicker.tsx#L76) | Action (button) | Close | {onClose} | Name, enabled state, result, focus |
| [86](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/HuntPrintingPicker.tsx#L86) | Field (input) | Find a set or finish setQuery(event.target.value)} className={`${filterInputClass} my-2 w-full`} | {(event) =&gt; setQuery(event.target.value)} | Visible label, default, validation |
| [94](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/HuntPrintingPicker.tsx#L94) | Action (button) | Use hunt preferences instead | {() =&gt; onChoose(null)} | Name, enabled state, result, focus |
| [128](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/HuntPrintingPicker.tsx#L128) | Action (button) | Use this printing | {() =&gt; onChoose(option)} | Name, enabled state, result, focus |

## components/ListPagination.tsx

Possible routes: /decks, /league/[leagueId]/stats, /public/decks

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [34](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ListPagination.tsx#L34) | Field (select) | {listPageSizes.map((size) =&gt; ( {size} ))} | {(event) =&gt; onSize(Number(event.target.value))} | Visible label, default, validation |
| [40](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ListPagination.tsx#L40) | Choice (option) | {size} | {size} | Visible label, default, validation |
| [46](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ListPagination.tsx#L46) | Action (button) | Previous | {() =&gt; onPage(page.page - 1)} | Name, enabled state, result, focus |
| [57](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ListPagination.tsx#L57) | Action (button) | Next | {() =&gt; onPage(page.page + 1)} | Name, enabled state, result, focus |

## components/Nav.tsx

Possible routes: /admin/backups, /admin/metadata, /admin/notifications, /admin/notifications/trade-announcements, /admin, /admin/prices, /card-hunt, /change-password, /collector, /dashboard, /decks/[deckId]/analysis, /decks/[deckId]/hands, /decks/[deckId]/import, /decks/[deckId], /decks/[deckId]/playtest, /decks, /imports/batches, /imports/corrections, /imports, /imports/scan, /inventory/handoffs, /inventory, /locations, /login, /notifications, /, /pricing/card/[cardId], /pricing/digest/[observedDate], /pricing, /public/decks, /public/inventory/[username], /public/inventory, /public, /settings/connections/authorize, /settings/connections, /settings/email, /settings, /settings/pricing-alerts, /settings/webhooks, /trades, /wishlist

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [79](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/Nav.tsx#L79) | Navigate (Link) | {appName} | / | Destination, active state, Back |
| [82](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/Nav.tsx#L82) | Navigate (Link) | Public | /public/inventory | Destination, active state, Back |
| [103](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/Nav.tsx#L103) | Navigate (Link) | Settings | /settings | Destination, active state, Back |
| [110](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/Nav.tsx#L110) | Navigate (Link) | Admin | /admin | Destination, active state, Back |
| [115](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/Nav.tsx#L115) | Submit (SubmitButton) | Log out |  | Verb, pending, receipt, retry |
| [126](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/Nav.tsx#L126) | Navigate (Link) | Log in | /login | Destination, active state, Back |

## components/PageLoadError.tsx

Possible routes: Shared, indirect or currently unreferenced

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [18](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PageLoadError.tsx#L18) | Action (button) | Reload page | {() =&gt; navigatePageRecovery(window.location,window.history)} | Name, enabled state, result, focus |

## components/PublicCollectionNav.tsx

Possible routes: /public/inventory/[username], /public/inventory, /public/wishlist/[username]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [5](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PublicCollectionNav.tsx#L5) | Navigate (Link) | Log in | /login | Destination, active state, Back |

## components/PublicNav.tsx

Possible routes: /public/decks, /public/inventory/[username], /public/inventory, /public

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [18](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PublicNav.tsx#L18) | Navigate (Link) | Public home | /public | Destination, active state, Back |
| [25](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PublicNav.tsx#L25) | Navigate (Link) | Public inventory | /public/inventory | Destination, active state, Back |
| [32](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PublicNav.tsx#L32) | Navigate (Link) | Public decks | /public/decks | Destination, active state, Back |
| [40](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PublicNav.tsx#L40) | Navigate (Link) | Back to my dashboard | /dashboard | Destination, active state, Back |
| [51](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PublicNav.tsx#L51) | Navigate (Link) | {appName} | / | Destination, active state, Back |
| [52](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PublicNav.tsx#L52) | Navigate (Link) | Log in | /login | Destination, active state, Back |

## components/PublicShareLink.tsx

Possible routes: /settings

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [27](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PublicShareLink.tsx#L27) | Navigate (a) | {label} | {href} | Destination, active state, Back |
| [30](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PublicShareLink.tsx#L30) | Action (button) | Copy link | {copyLink} | Name, enabled state, result, focus |

## components/PullWorkspace.tsx

Possible routes: /card-hunt, /imports/scan, /inventory, /public/inventory/[username], /public/inventory, /public/wishlist/[username]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [209](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L209) | Field (input) | {`Pull quantity for ${row.name}, ${row.printing}, ${row.finish}, ${row.location}${row.section ?  | {(event) =&gt; select(row, Number(event.target.value))} | Visible label, default, validation |
| [221](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L221) | Action (button) | {row.pulled ? "Unmark pulled" : "Mark pulled"} | {() =&gt; onPulled(row, row.pulled ? 0 : selection[row.id] \|\| row.quantity) } | Name, enabled state, result, focus |
| [242](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L242) | Action (button) | Select another printing | {() =&gt; { remember(row); resetBox(); onPrinting(row); }} | Name, enabled state, result, focus |
| [256](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L256) | Disclosure (summary) | {`Pull options for ${row.name}`} |  | Expanded state, keyboard, focus |
| [271](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L271) | Action (button) | Keep this stack / choose other copies | {() =&gt; { remember(row); resetBox(); onPrinting(row); }} | Name, enabled state, result, focus |
| [285](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L285) | Action (button) | Not found here | {() =&gt; { remember(row); resetBox(); onSkip(row); }} | Name, enabled state, result, focus |
| [298](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L298) | Action (button) | Exclude this location and re-evaluate | {() =&gt; applyScope({ ...scope, excludedLocations: [ ...new Set([ ...(scope.excludedLocations ??  | Name, enabled state, result, focus |
| [317](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L317) | Action (button) | Exclude this section and re-evaluate | {() =&gt; applyScope({ ...scope, excludedSections: [ ...(scope.excludedSections ?? []).filter( (va | Name, enabled state, result, focus |
| [350](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L350) | Field (input) | Search card name… | {(event) =&gt; { setQuery(event.target.value); setPage(1); }} | Visible label, default, validation |
| [365](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L365) | Action (button) | {value === "table" ? "Table View" : "Binder View"} | {() =&gt; { setView(value); try { localStorage.setItem("inventoryViewMode", value); } catch {} }} | Name, enabled state, result, focus |
| [383](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L383) | Field (select) | Hunt layout | {(event) =&gt; { setLayout(event.target.value); try { localStorage.setItem("huntLayout", event.tar | Visible label, default, validation |
| [394](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L394) | Choice (option) | Inventory workspace | inventory | Visible label, default, validation |
| [395](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L395) | Choice (option) | Box-by-box | boxes | Visible label, default, validation |
| [399](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L399) | Field (select) | Sort pulls by | {(event) =&gt; { setSort(event.target.value); setPage(1); }} | Visible label, default, validation |
| [408](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L408) | Choice (option) | Box / section | location | Visible label, default, validation |
| [409](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L409) | Choice (option) | Card name | name | Visible label, default, validation |
| [410](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L410) | Choice (option) | Pull quantity | quantity | Visible label, default, validation |
| [413](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L413) | Action (button) | {desc ? "Descending" : "Ascending"} | {() =&gt; setDesc(!desc)} | Name, enabled state, result, focus |
| [421](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L421) | Disclosure (summary) | View options |  | Expanded state, keyboard, focus |
| [425](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L425) | Action (button) | {value[0].toUpperCase() + value.slice(1)} | {() =&gt; { setSize(value); try { localStorage.setItem("inventoryCardSize", value); } catch {} }} | Name, enabled state, result, focus |
| [442](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L442) | Field (select) | Pull page size | {(event) =&gt; { setPageSize(Number(event.target.value)); setPage(1); }} | Visible label, default, validation |
| [452](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L452) | Choice (option) | {n} |  | Visible label, default, validation |
| [460](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L460) | Disclosure (summary) | Locations and exclusions ( {(scope.excludedLocations?.length ?? 0) + (scope.excludedSections?.le |  | Expanded state, keyboard, focus |
| [468](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L468) | Field (select) | Exclude hunt location | {(event) =&gt; { if (event.target.value) applyScope({ ...scope, excludedLocations: [ ...new Set([  | Visible label, default, validation |
| [487](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L487) | Choice (option) | Exclude a location… |  | Visible label, default, validation |
| [489](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L489) | Choice (option) | {row.name} {row.isBulk ? " · Bulk" : ""} | {row.id} | Visible label, default, validation |
| [496](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L496) | Action (button) | Restore {" "} {locations.find((row) =&gt; row.id === id)?.name ?? (id === "unassigned" ? "Unassigne | {() =&gt; applyScope({ ...scope, excludedLocations: scope.excludedLocations?.filter( (value) =&gt; va | Show scope and consequence, cancel safely |
| [516](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L516) | Action (button) | Restore {" "} {locations.find((value) =&gt; value.id === row.locationId)?.name ?? row.locationId} { | {() =&gt; applyScope({ ...scope, excludedSections: scope.excludedSections?.filter( (_, i) =&gt; i !== | Show scope and consequence, cancel safely |
| [537](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L537) | Action (button) | Restore {seen[id] ?? `skipped stack ${index + 1}`} | {() =&gt; applyScope({ ...scope, excludedItems: scope.excludedItems?.filter( (value) =&gt; value !==  | Show scope and consequence, cancel safely |
| [562](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L562) | Action (button) | Select all marked | {() =&gt; onSelectMarked ? onSelectMarked() : onSelection(markedPullSelection(rows)) } | Name, enabled state, result, focus |
| [574](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L574) | Action (button) | Clear selection | {() =&gt; onSelection({})} | Name, enabled state, result, focus |
| [595](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L595) | Action (button) | All locations | {() =&gt; { setBox(""); setPage(1); }} | Name, enabled state, result, focus |
| [607](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L607) | Action (button) | {row.name} | {() =&gt; { setBox(row.id); setPage(1); }} | Name, enabled state, result, focus |
| [652](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L652) | Field (input) | {`Select ${row.name}, ${row.printing}, ${row.finish}, ${row.location}`} | {(event) =&gt; select( row, event.target.checked ? row.quantity : 0, ) } | Visible label, default, validation |
| [666](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L666) | Action (button) | {row.name} | {() =&gt; setDetail(row.card)} | Name, enabled state, result, focus |
| [725](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L725) | Field (input) | 0} onChange={(event) =&gt; select(row, event.target.checked ? row.quantity : 0) } /&gt; {row.pulled ?  | {(event) =&gt; select(row, event.target.checked ? row.quantity : 0) } | Visible label, default, validation |
| [739](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L739) | Action (button) | {getInventoryCardImagePair(row.card).front ? ( ) : ( {row.name} )} {row.name} | {() =&gt; setDetail(row.card)} | Name, enabled state, result, focus |
| [790](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L790) | Action (button) | Previous page | {() =&gt; server ? server.onPage(current - 1) : setPage(current - 1) } | Name, enabled state, result, focus |
| [803](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PullWorkspace.tsx#L803) | Action (button) | Next page | {() =&gt; server ? server.onPage(current + 1) : setPage(current + 1) } | Name, enabled state, result, focus |

## components/ServerListPagination.tsx

Possible routes: /league/[leagueId]/decks, /trades

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [40](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ServerListPagination.tsx#L40) | Navigate (a) | Previous | {href(page.page - 1)} | Destination, active state, Back |
| [52](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ServerListPagination.tsx#L52) | Navigate (a) | Next | {href(page.page + 1)} | Destination, active state, Back |

## components/feedback/SubmitButton.tsx

Possible routes: /admin/backups, /admin/metadata, /admin/notifications, /admin/notifications/trade-announcements, /admin, /admin/prices, /card-hunt, /change-password, /collector, /dashboard, /decks/[deckId]/analysis, /decks/[deckId]/hands, /decks/[deckId]/import, /decks/[deckId], /decks/[deckId]/playtest, /decks, /imports/batches, /imports/corrections, /imports, /imports/scan, /inventory/handoffs, /inventory, /locations, /login, /notifications, /, /pricing/card/[cardId], /pricing/digest/[observedDate], /pricing, /public/decks, /public/inventory/[username], /public/inventory, /public, /public/wishlist/[username], /settings/connections/authorize, /settings/connections, /settings/email, /settings, /settings/pricing-alerts, /settings/webhooks, /trades, /wishlist

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [27](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/feedback/SubmitButton.tsx#L27) | Action (button) | {pending ? : null} {pending ? pendingLabel : children} | {(event) =&gt; { let resolvedConfirmMessage = confirmMessage; if (resolvedConfirmMessage && confir | Name, enabled state, result, focus |
