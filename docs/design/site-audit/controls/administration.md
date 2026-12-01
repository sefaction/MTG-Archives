# Administration controls

[Control index](../CONTROLS.md)

## app/admin/backups/page.tsx

Possible routes: /admin/backups

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [92](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/backups/page.tsx#L92) | Submit (SubmitButton) | Create Backup |  | Verb, pending, receipt, retry |
| [154](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/backups/page.tsx#L154) | Navigate (a) | Download | {`/api/admin/backups/download/${encodeURIComponent( backup.filename, )}`} | Destination, active state, Back |
| [171](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/backups/page.tsx#L171) | Disclosure (summary) | Restore options |  | Show scope and consequence, cancel safely |
| [186](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/backups/page.tsx#L186) | Field (input) | RESTORE | confirmation | Show scope and consequence, cancel safely |
| [192](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/backups/page.tsx#L192) | Field (input) | {backup.filename} | confirmFilename | Visible label, default, validation |
| [198](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/backups/page.tsx#L198) | Submit (SubmitButton) | Restore Backup |  | Show scope and consequence, cancel safely |
| [215](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/backups/page.tsx#L215) | Disclosure (summary) | Delete options |  | Show scope and consequence, cancel safely |
| [231](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/backups/page.tsx#L231) | Field (input) | DELETE | confirmation | Show scope and consequence, cancel safely |
| [237](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/backups/page.tsx#L237) | Field (input) | {backup.filename} | confirmFilename | Visible label, default, validation |
| [243](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/backups/page.tsx#L243) | Submit (SubmitButton) | Delete Backup |  | Show scope and consequence, cancel safely |
| [267](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/backups/page.tsx#L267) | Disclosure (summary) | Upload backup |  | Expanded state, keyboard, focus |
| [280](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/backups/page.tsx#L280) | Field (input) | Upload Backup | backupFile | Visible label, default, validation |
| [287](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/backups/page.tsx#L287) | Submit (SubmitButton) | Upload Backup |  | Verb, pending, receipt, retry |
| [297](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/backups/page.tsx#L297) | Disclosure (summary) | Storage and restore guidance |  | Show scope and consequence, cancel safely |

## app/admin/notifications/page.tsx

Possible routes: /admin/notifications

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [150](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/page.tsx#L150) | Navigate (a) | Trade announcements | /admin/notifications/trade-announcements | Destination, active state, Back |
| [156](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/page.tsx#L156) | Navigate (a) | Back to admin | /admin | Destination, active state, Back |
| [162](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/page.tsx#L162) | Navigate (a) | Refresh | /admin/notifications | Destination, active state, Back |
| [218](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/page.tsx#L218) | Field (input) | Find a recent job | q | Visible label, default, validation |
| [227](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/page.tsx#L227) | Field (select) | All statuses {Object.values(NotificationDeliveryStatus).map((value) =&gt; ( {value} ))} | status | Visible label, default, validation |
| [232](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/page.tsx#L232) | Choice (option) | All statuses |  | Visible label, default, validation |
| [234](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/page.tsx#L234) | Choice (option) | {value} |  | Visible label, default, validation |
| [238](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/page.tsx#L238) | Action (button) | Filter jobs |  | Name, enabled state, result, focus |
| [242](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/page.tsx#L242) | Navigate (a) | Clear filters | /admin/notifications | Destination, active state, Back |
| [289](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/page.tsx#L289) | Submit (SubmitButton) | Retry now |  | Verb, pending, receipt, retry |
| [323](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/page.tsx#L323) | Disclosure (summary) | Recent attempt history |  | Expanded state, keyboard, focus |
| [351](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/page.tsx#L351) | Disclosure (summary) | Queue diagnostics |  | Expanded state, keyboard, focus |
| [367](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/page.tsx#L367) | Submit (SubmitButton) | Queue success test |  | Verb, pending, receipt, retry |
| [376](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/page.tsx#L376) | Submit (SubmitButton) | Queue failure test |  | Verb, pending, receipt, retry |

## app/admin/notifications/trade-announcements/page.tsx

Possible routes: /admin/notifications/trade-announcements

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [278](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/trade-announcements/page.tsx#L278) | Navigate (a) | Back to delivery | /admin/notifications | Destination, active state, Back |
| [305](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/trade-announcements/page.tsx#L305) | Disclosure (summary) | Add trade announcement webhook |  | Expanded state, keyboard, focus |
| [314](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/trade-announcements/page.tsx#L314) | Field (input) | Community trade feed | name | Visible label, default, validation |
| [324](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/trade-announcements/page.tsx#L324) | Field (select) | Discord message Signed JSON | deliveryType | Visible label, default, validation |
| [329](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/trade-announcements/page.tsx#L329) | Choice (option) | Discord message | {WEBHOOK_ENDPOINT_TYPES.discord} | Visible label, default, validation |
| [332](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/trade-announcements/page.tsx#L332) | Choice (option) | Signed JSON | {WEBHOOK_ENDPOINT_TYPES.signedJson} | Visible label, default, validation |
| [339](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/trade-announcements/page.tsx#L339) | Field (input) | https://discord.com/api/webhooks/... | url | Visible label, default, validation |
| [350](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/trade-announcements/page.tsx#L350) | Field (input) | Signing secret (signed JSON only) | secret | Visible label, default, validation |
| [361](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/trade-announcements/page.tsx#L361) | Field (input) | Enabled | enabled | Visible label, default, validation |
| [364](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/trade-announcements/page.tsx#L364) | Field (input) | Allow private/LAN destination (signed JSON only) | allowPrivateNetwork | Visible label, default, validation |
| [369](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/trade-announcements/page.tsx#L369) | Submit (SubmitButton) | Add webhook |  | Verb, pending, receipt, retry |
| [417](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/trade-announcements/page.tsx#L417) | Submit (SubmitButton) | {endpoint.enabled ? "Disable" : "Enable"} |  | Verb, pending, receipt, retry |
| [430](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/trade-announcements/page.tsx#L430) | Submit (SubmitButton) | Send test |  | Verb, pending, receipt, retry |
| [440](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/trade-announcements/page.tsx#L440) | Disclosure (summary) | Remove webhook |  | Expanded state, keyboard, focus |
| [450](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/trade-announcements/page.tsx#L450) | Field (input) | Type {endpoint.name} to confirm | confirmation | Visible label, default, validation |
| [456](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/notifications/trade-announcements/page.tsx#L456) | Submit (SubmitButton) | Remove |  | Verb, pending, receipt, retry |

## app/admin/page.tsx

Possible routes: /admin

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [167](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L167) | Submit (SubmitButton) | Test Connection |  | Verb, pending, receipt, retry |
| [177](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L177) | Disclosure (summary) | Connection diagnostics |  | Expanded state, keyboard, focus |
| [220](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L220) | Disclosure (summary) | Create user Add a local login and automatically link an inventory owner. New User |  | Expanded state, keyboard, focus |
| [293](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L293) | Field (input) | Username | username | Visible label, default, validation |
| [300](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L300) | Field (input) | Email | email | Visible label, default, validation |
| [306](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L306) | Field (input) | Display name | displayName | Visible label, default, validation |
| [312](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L312) | Field (select) | Role | role | Visible label, default, validation |
| [318](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L318) | Choice (option) | User | PLAYER | Visible label, default, validation |
| [319](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L319) | Choice (option) | Admin | ADMIN | Visible label, default, validation |
| [321](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L321) | Field (input) | Temporary password | password | Visible label, default, validation |
| [330](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L330) | Field (input) | Confirm password | confirmPassword | Visible label, default, validation |
| [340](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L340) | Field (input) | {" "} force password change | forcePasswordChange | Visible label, default, validation |
| [348](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L348) | Field (input) | {" "} active | isActive | Visible label, default, validation |
| [351](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L351) | Submit (SubmitButton) | Create User |  | Verb, pending, receipt, retry |
| [375](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L375) | Field (input) | Name, username or email | q | Visible label, default, validation |
| [383](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L383) | Action (button) | Search users |  | Name, enabled state, result, focus |
| [385](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L385) | Navigate (a) | Clear search | /admin?view=users | Destination, active state, Back |
| [436](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L436) | Disclosure (summary) | Account |  | Expanded state, keyboard, focus |
| [511](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L511) | Field (input) | Username | username | Visible label, default, validation |
| [517](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L517) | Field (input) | Email | email | Visible label, default, validation |
| [523](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L523) | Field (input) | Display name | displayName | Visible label, default, validation |
| [529](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L529) | Field (select) | Role | role | Visible label, default, validation |
| [535](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L535) | Choice (option) | User | PLAYER | Visible label, default, validation |
| [536](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L536) | Choice (option) | Admin | ADMIN | Visible label, default, validation |
| [540](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L540) | Field (input) | {" "} active | isActive | Visible label, default, validation |
| [548](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L548) | Field (input) | {" "} force | forcePasswordChange | Visible label, default, validation |
| [560](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L560) | Submit (SubmitButton) | Save User |  | Verb, pending, receipt, retry |
| [569](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L569) | Disclosure (summary) | Reset Password |  | Show scope and consequence, cancel safely |
| [601](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L601) | Field (input) | Temporary password | password | Visible label, default, validation |
| [610](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L610) | Field (input) | Confirm password | confirmPassword | Visible label, default, validation |
| [620](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L620) | Field (input) | {" "} force change | forcePasswordChange | Visible label, default, validation |
| [627](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/page.tsx#L627) | Submit (SubmitButton) | Reset Password |  | Show scope and consequence, cancel safely |

## app/admin/prices/page.tsx

Possible routes: /admin/prices

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [160](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/prices/page.tsx#L160) | Submit (SubmitButton) | Map MTGJSON IDs |  | Verb, pending, receipt, retry |
| [169](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/prices/page.tsx#L169) | Submit (SubmitButton) | Queue refresh job |  | Verb, pending, receipt, retry |
| [297](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/prices/page.tsx#L297) | Disclosure (summary) | Error |  | Expanded state, keyboard, focus |
| [340](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/admin/prices/page.tsx#L340) | Disclosure (summary) | Run history and detailed logs |  | Expanded state, keyboard, focus |

## components/AdminCommanderBracketPanel.tsx

Possible routes: /admin/metadata

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [113](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AdminCommanderBracketPanel.tsx#L113) | Action (button) | {refreshing ? "Refreshing bracket metadata..." : "Refresh bracket metadata"} | {refreshBrackets} | Name, enabled state, result, focus |
| [124](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AdminCommanderBracketPanel.tsx#L124) | Navigate (a) | View source | {visibleRuleSet.sourceUrl} | Destination, active state, Back |

## components/AdminMetadataRefreshPanel.tsx

Possible routes: /admin/metadata

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [54](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AdminMetadataRefreshPanel.tsx#L54) | Action (button) | {refreshing ? "Refreshing card metadata..." : "Refresh all card metadata"} | {refreshAll} | Name, enabled state, result, focus |

## components/AdminModeToggle.tsx

Possible routes: /admin/backups, /admin/metadata, /admin/notifications, /admin/notifications/trade-announcements, /admin, /admin/prices, /card-hunt, /change-password, /collector, /dashboard, /decks/[deckId]/analysis, /decks/[deckId]/hands, /decks/[deckId]/import, /decks/[deckId], /decks/[deckId]/playtest, /decks, /imports/batches, /imports/corrections, /imports, /imports/scan, /inventory/handoffs, /inventory, /locations, /login, /notifications, /, /pricing/card/[cardId], /pricing/digest/[observedDate], /pricing, /public/decks, /public/inventory/[username], /public/inventory, /public, /settings/connections/authorize, /settings/connections, /settings/email, /settings, /settings/pricing-alerts, /settings/webhooks, /trades, /wishlist

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [55](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AdminModeToggle.tsx#L55) | Action (form) | {active ? "Exit Admin Mode" : "Enter Admin Mode"} | {() =&gt; { window.sessionStorage.setItem( ADMIN_MODE_SCROLL_STORAGE_KEY, JSON.stringify({ returnT | Name, enabled state, result, focus |
| [69](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AdminModeToggle.tsx#L69) | Submit (SubmitButton) | {active ? "Exit Admin Mode" : "Enter Admin Mode"} |  | Verb, pending, receipt, retry |

## components/admin/AdminNav.tsx

Possible routes: /admin/backups, /admin/metadata, /admin/notifications, /admin/notifications/trade-announcements, /admin, /admin/prices

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [23](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/admin/AdminNav.tsx#L23) | Navigate (Link) | {label} | {href} | Destination, active state, Back |

## components/admin/PricingDashboardAutoRefresh.tsx

Possible routes: /admin/prices

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [31](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/admin/PricingDashboardAutoRefresh.tsx#L31) | Field (input) | setPaused(!event.target.checked)} /&gt; Update worker health automatically while jobs are active | {(event) =&gt; setPaused(!event.target.checked)} | Visible label, default, validation |

## components/admin/PricingHistoryTotals.tsx

Possible routes: /admin/prices

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [43](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/admin/PricingHistoryTotals.tsx#L43) | Action (button) | {loading ? "Calculating history totals…" : "Load history totals"} | {load} | Name, enabled state, result, focus |
