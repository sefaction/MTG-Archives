# Accounts pricing and alerts controls

[Control index](../CONTROLS.md)

## app/change-password/page.tsx

Possible routes: /change-password

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [56](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/change-password/page.tsx#L56) | Field (input) | Current password | currentPassword | Visible label, default, validation |
| [65](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/change-password/page.tsx#L65) | Field (input) | New password | newPassword | Visible label, default, validation |
| [75](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/change-password/page.tsx#L75) | Field (input) | Confirm new password | confirmPassword | Visible label, default, validation |
| [83](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/change-password/page.tsx#L83) | Submit (SubmitButton) | Change password |  | Verb, pending, receipt, retry |

## app/notifications/page.tsx

Possible routes: /notifications

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [39](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/notifications/page.tsx#L39) | Submit (SubmitButton) | Mark all read |  | Verb, pending, receipt, retry |
| [112](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/notifications/page.tsx#L112) | Submit (SubmitButton) | Mark read |  | Verb, pending, receipt, retry |
| [128](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/notifications/page.tsx#L128) | Submit (SubmitButton) | Open |  | Verb, pending, receipt, retry |

## app/pricing/card/[cardId]/page.tsx

Possible routes: /pricing/card/[cardId]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [124](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/card/[cardId]/page.tsx#L124) | Navigate (a) | Back to owned movers | /pricing?view=market | Destination, active state, Back |
| [140](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/card/[cardId]/page.tsx#L140) | Navigate (a) | {option === "all" ? "Long term" : `${option} days`} | {link(option)} | Destination, active state, Back |
| [173](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/card/[cardId]/page.tsx#L173) | Navigate (a) | Retry | {link(range)} | Destination, active state, Back |

## app/pricing/digest/[observedDate]/page.tsx

Possible routes: /pricing/digest/[observedDate]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [80](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/digest/[observedDate]/page.tsx#L80) | Navigate (a) | Back to Pricing digest settings | /settings/pricing-alerts | Destination, active state, Back |
| [138](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/digest/[observedDate]/page.tsx#L138) | Navigate (a) | {label} | {`/pricing/card/${encodeURIComponent(item.cardId)}?${new URLSearchParams({ provider: data.provi | Destination, active state, Back |
| [193](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/digest/[observedDate]/page.tsx#L193) | Navigate (a) | {item.cardName ?? item.mtgjsonUuid} | {`/pricing/card/${encodeURIComponent(item.cardId)}?${new URLSearchParams({ provider: data.provi | Destination, active state, Back |

## app/pricing/page.tsx

Possible routes: /pricing

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [527](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L527) | Field (select) | All owned sets {setOptions.map((set) =&gt; ( {set.label} ))} | set | Visible label, default, validation |
| [532](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L532) | Choice (option) | All owned sets |  | Visible label, default, validation |
| [534](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L534) | Choice (option) | {set.label} | {set.value} | Visible label, default, validation |
| [543](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L543) | Field (input) | Find an owned card | cardName | Visible label, default, validation |
| [555](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L555) | Field (select) | Any direction Gainers only Losers only | direction | Visible label, default, validation |
| [560](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L560) | Choice (option) | Any direction | all | Visible label, default, validation |
| [561](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L561) | Choice (option) | Gainers only | gainers | Visible label, default, validation |
| [562](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L562) | Choice (option) | Losers only | losers | Visible label, default, validation |
| [568](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L568) | Field (select) | 7 days 30 days 90 days All available history | range | Visible label, default, validation |
| [573](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L573) | Choice (option) | 7 days | 7 | Visible label, default, validation |
| [574](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L574) | Choice (option) | 30 days | 30 | Visible label, default, validation |
| [575](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L575) | Choice (option) | 90 days | 90 | Visible label, default, validation |
| [576](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L576) | Choice (option) | All available history | all | Visible label, default, validation |
| [580](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L580) | Action (button) | Apply |  | Name, enabled state, result, focus |
| [583](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L583) | Navigate (a) | Clear | {pricingHref({}, cleanView(params.view))} | Destination, active state, Back |
| [592](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L592) | Disclosure (summary) | Price source and movement threshold · $ {params.minAbsolute ?? "2"} {" per card by default"} |  | Expanded state, keyboard, focus |
| [599](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L599) | Field (select) | {[ "tcgplayer", "cardmarket", "cardkingdom", "manapool", "mtgo", "cardhoarder", ].map((provider) | provider | Visible label, default, validation |
| [612](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L612) | Choice (option) | {provider} | {provider} | Visible label, default, validation |
| [620](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L620) | Field (select) | Normal Foil Etched | finish | Visible label, default, validation |
| [625](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L625) | Choice (option) | Normal | normal | Visible label, default, validation |
| [626](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L626) | Choice (option) | Foil | foil | Visible label, default, validation |
| [627](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L627) | Choice (option) | Etched | etched | Visible label, default, validation |
| [632](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L632) | Field (select) | Retail Buylist | priceType | Visible label, default, validation |
| [637](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L637) | Choice (option) | Retail | retail | Visible label, default, validation |
| [638](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L638) | Choice (option) | Buylist | buylist | Visible label, default, validation |
| [643](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L643) | Field (input) | Currency | currency | Visible label, default, validation |
| [653](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L653) | Field (select) | Dollar change Percent change Either threshold | thresholdMode | Visible label, default, validation |
| [658](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L658) | Choice (option) | Dollar change | absolute | Visible label, default, validation |
| [659](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L659) | Choice (option) | Percent change | percent | Visible label, default, validation |
| [660](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L660) | Choice (option) | Either threshold | either | Visible label, default, validation |
| [665](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L665) | Field (input) | Minimum per-card change | minAbsolute | Visible label, default, validation |
| [676](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L676) | Field (input) | Minimum percent | minPercent | Visible label, default, validation |
| [687](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L687) | Field (input) | Minimum prior price for percent | minPrior | Visible label, default, validation |
| [748](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L748) | Navigate (a) | {cardLabel(row)} | {`/pricing/card/${encodeURIComponent(row.cardId)}?${new URLSearchParams({ provider, finish, pri | Destination, active state, Back |
| [817](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L817) | Navigate (a) | {children} | {href} | Destination, active state, Back |
| [945](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L945) | Navigate (a) | Retry pricing data | {pricingHref(params, activeView)} | Destination, active state, Back |
| [960](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L960) | Navigate (TabLink) | Collection value | {pricingHref(params, "collection")} | Destination, active state, Back |
| [966](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L966) | Navigate (TabLink) | Owned movers | {pricingHref(params, "market")} | Destination, active state, Back |
| [972](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/pricing/page.tsx#L972) | Navigate (TabLink) | Data status | {pricingHref(params, "data")} | Destination, active state, Back |

## app/settings/connections/authorize/page.tsx

Possible routes: /settings/connections/authorize

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [15](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/connections/authorize/page.tsx#L15) | Field (input) | Allow ChatGPT to confirm card matches. Uncertain cards can stay pending; this permission does no | confirm | Visible label, default, validation |
| [16](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/connections/authorize/page.tsx#L16) | Field (input) | Administrator: allow reviewing open batches for all users. | allUsers | Visible label, default, validation |
| [19](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/connections/authorize/page.tsx#L19) | Submit (button) | Connect account | decision | Verb, pending, receipt, retry |
| [19](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/connections/authorize/page.tsx#L19) | Submit (button) | Cancel | decision | Verb, pending, receipt, retry |

## app/settings/connections/page.tsx

Possible routes: /settings/connections

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [16](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/connections/page.tsx#L16) | Navigate (a) | Settings | /settings | Destination, active state, Back |
| [18](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/connections/page.tsx#L18) | Field (input) | Server URL | {url} | Visible label, default, validation |
| [20](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/connections/page.tsx#L20) | Navigate (a) | Open ChatGPT plugins | https://chatgpt.com/plugins | Destination, active state, Back |
| [25](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/connections/page.tsx#L25) | Action (button) | Revoke access |  | Show scope and consequence, cancel safely |

## app/settings/email/page.tsx

Possible routes: /settings/email

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [94](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/email/page.tsx#L94) | Navigate (a) | Back to settings | /settings | Destination, active state, Back |
| [127](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/email/page.tsx#L127) | Field (input) | {" "} Email trade activity | emailTrades | Visible label, default, validation |
| [135](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/email/page.tsx#L135) | Field (input) | {" "} Email wishlist digests | emailWishlist | Visible label, default, validation |
| [159](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/email/page.tsx#L159) | Submit (SubmitButton) | Save email preferences |  | Verb, pending, receipt, retry |
| [167](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/email/page.tsx#L167) | Submit (SubmitButton) | Send test email |  | Verb, pending, receipt, retry |
| [182](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/email/page.tsx#L182) | Navigate (a) | Refresh delivery history | /settings/email | Destination, active state, Back |

## app/settings/page.tsx

Possible routes: /settings

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [225](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L225) | Navigate (a) | Connections · ChatGPT scan review | /settings/connections | Destination, active state, Back |
| [237](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L237) | Navigate (a) | Settings home | /settings | Destination, active state, Back |
| [240](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L240) | Navigate (a) | Password | /change-password | Destination, active state, Back |
| [243](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L243) | Navigate (a) | Email delivery | /settings/email | Destination, active state, Back |
| [246](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L246) | Navigate (a) | Webhooks | /settings/webhooks | Destination, active state, Back |
| [263](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L263) | Navigate (a) | {label} | {`#${id}`} | Destination, active state, Back |
| [306](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L306) | Field (input) | {layout === "sidebar" ? "Sidebar" : "Topbar"} | navigationLayout | Visible label, default, validation |
| [326](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L326) | Field (input) | {theme.label} {theme.mode} {theme.description} | theme | Visible label, default, validation |
| [368](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L368) | Field (input) | {user.displayName} | playerColor | Visible label, default, validation |
| [404](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L404) | Field (select) | {PRICE_PROVIDERS.map((provider) =&gt; ( {provider.label} ))} | preferredPriceProvider | Visible label, default, validation |
| [410](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L410) | Choice (option) | {provider.label} | {provider.value} | Visible label, default, validation |
| [424](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L424) | Navigate (a) | Configure Pricing movement digest | /settings/pricing-alerts | Destination, active state, Back |
| [441](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L441) | Navigate (a) | Manage webhooks | /settings/webhooks | Destination, active state, Back |
| [444](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L444) | Navigate (a) | Email notifications | /settings/email | Destination, active state, Back |
| [455](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L455) | Field (input) | Trade activity Proposals, counters, status changes, and exchanges. | tradeNotifications | Visible label, default, validation |
| [469](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L469) | Field (input) | Wishlist digest Bundle new interest in your public cards into one quiet update per hourly window | wishlistDigestNotifications | Visible label, default, validation |
| [503](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L503) | Field (input) | Public display name Shown beside your cards and decks in public browsing. | publicDisplayName | Visible label, default, validation |
| [516](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L516) | Field (select) | Private by default Public by default | inventoryDefaultVisibility | Visible label, default, validation |
| [521](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L521) | Choice (option) | Private by default | {DefaultCollectionVisibility.PRIVATE} | Visible label, default, validation |
| [527](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L527) | Choice (option) | Public by default | {DefaultCollectionVisibility.PUBLIC} | Visible label, default, validation |
| [542](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L542) | Field (select) | Private by default Public by default | deckDefaultVisibility | Visible label, default, validation |
| [547](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L547) | Choice (option) | Private by default | {DefaultCollectionVisibility.PRIVATE} | Visible label, default, validation |
| [553](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L553) | Choice (option) | Public by default | {DefaultCollectionVisibility.PUBLIC} | Visible label, default, validation |
| [572](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L572) | Submit (SubmitButton) | Save settings |  | Verb, pending, receipt, retry |
| [583](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L583) | Navigate (PublicShareLink) | Public Inventory sharing Your personalized link stays on your collection. Share it directly or u | {publicInventoryLink(user.username)} | Destination, active state, Back |
| [586](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L586) | Field (input) | Hide pricing on my personalized inventory page | hidePricing | Visible label, default, validation |
| [588](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L588) | Submit (SubmitButton) | Save Inventory sharing |  | Verb, pending, receipt, retry |
| [596](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L596) | Navigate (PublicShareLink) | Public Wishlist sharing Choose which categories to share. All categories start private; leave ev | {publicWishlistLink(user.username)} | Destination, active state, Back |
| [601](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L601) | Field (input) | {category.label} | publicWishlistCategories | Visible label, default, validation |
| [605](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/page.tsx#L605) | Submit (SubmitButton) | Save Wishlist sharing |  | Verb, pending, receipt, retry |

## app/settings/pricing-alerts/page.tsx

Possible routes: /settings/pricing-alerts

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [154](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/pricing-alerts/page.tsx#L154) | Navigate (a) | Back to Settings | /settings | Destination, active state, Back |
| [189](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/pricing-alerts/page.tsx#L189) | Field (input) | Enable daily in-app Pricing digests | enabled | Visible label, default, validation |
| [199](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/pricing-alerts/page.tsx#L199) | Field (select) | {providers.map((provider) =&gt; ( {provider} ))} | provider | Visible label, default, validation |
| [205](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/pricing-alerts/page.tsx#L205) | Choice (option) | {provider} |  | Visible label, default, validation |
| [211](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/pricing-alerts/page.tsx#L211) | Field (select) | {finishes.map((finish) =&gt; ( {finish} ))} | finish | Visible label, default, validation |
| [217](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/pricing-alerts/page.tsx#L217) | Choice (option) | {finish} |  | Visible label, default, validation |
| [223](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/pricing-alerts/page.tsx#L223) | Field (select) | Retail Buylist | priceType | Visible label, default, validation |
| [228](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/pricing-alerts/page.tsx#L228) | Choice (option) | Retail | retail | Visible label, default, validation |
| [229](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/pricing-alerts/page.tsx#L229) | Choice (option) | Buylist | buylist | Visible label, default, validation |
| [234](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/pricing-alerts/page.tsx#L234) | Field (input) | Currency | currency | Visible label, default, validation |
| [244](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/pricing-alerts/page.tsx#L244) | Field (select) | Currency change Percent change Either threshold | thresholdMode | Visible label, default, validation |
| [249](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/pricing-alerts/page.tsx#L249) | Choice (option) | Currency change | absolute | Visible label, default, validation |
| [250](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/pricing-alerts/page.tsx#L250) | Choice (option) | Percent change | percent | Visible label, default, validation |
| [251](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/pricing-alerts/page.tsx#L251) | Choice (option) | Either threshold | either | Visible label, default, validation |
| [256](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/pricing-alerts/page.tsx#L256) | Field (input) | Minimum per-card change | minAbsolute | Visible label, default, validation |
| [267](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/pricing-alerts/page.tsx#L267) | Field (input) | Minimum percent | minPercent | Visible label, default, validation |
| [278](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/pricing-alerts/page.tsx#L278) | Field (input) | Minimum prior price for percent | minPriorPrice | Visible label, default, validation |
| [288](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/pricing-alerts/page.tsx#L288) | Submit (SubmitButton) | Save Pricing digest |  | Verb, pending, receipt, retry |
| [302](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/pricing-alerts/page.tsx#L302) | Navigate (a) | {item.title} | {item.href} | Destination, active state, Back |

## app/settings/webhooks/page.tsx

Possible routes: /settings/webhooks

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [399](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L399) | Navigate (a) | Back to settings | /settings | Destination, active state, Back |
| [444](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L444) | Field (input) | Trade activity Proposals, counters, status changes, and confirmations. | webhookTrades | Visible label, default, validation |
| [458](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L458) | Field (input) | Hourly wishlist digest The same hourly summary used by local notifications. | webhookWishlistDigest | Visible label, default, validation |
| [474](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L474) | Submit (SubmitButton) | Save webhook categories |  | Verb, pending, receipt, retry |
| [485](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L485) | Disclosure (summary) | Add webhook endpoint |  | Expanded state, keyboard, focus |
| [494](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L494) | Field (input) | Discord trades | name | Visible label, default, validation |
| [505](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L505) | Field (select) | Discord message Generic signed JSON | deliveryType | Visible label, default, validation |
| [511](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L511) | Choice (option) | Discord message | {WEBHOOK_ENDPOINT_TYPES.discord} | Visible label, default, validation |
| [514](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L514) | Choice (option) | Generic signed JSON | {WEBHOOK_ENDPOINT_TYPES.signedJson} | Visible label, default, validation |
| [521](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L521) | Field (input) | https://discord.com/api/webhooks/... | url | Visible label, default, validation |
| [536](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L536) | Field (input) | Not used for Discord | secret | Visible label, default, validation |
| [549](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L549) | Field (input) | Enabled | enabled | Visible label, default, validation |
| [553](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L553) | Field (input) | Allow private/LAN destination Generic JSON only. Requires admin mode. Loopback, link-local, and  | allowPrivateNetwork | Visible label, default, validation |
| [568](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L568) | Submit (SubmitButton) | Add webhook |  | Verb, pending, receipt, retry |
| [624](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L624) | Submit (SubmitButton) | Send test |  | Verb, pending, receipt, retry |
| [634](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L634) | Disclosure (summary) | Edit |  | Expanded state, keyboard, focus |
| [646](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L646) | Field (input) | Name | name | Visible label, default, validation |
| [654](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L654) | Field (select) | Discord message Generic signed JSON | deliveryType | Visible label, default, validation |
| [659](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L659) | Choice (option) | Discord message | {WEBHOOK_ENDPOINT_TYPES.discord} | Visible label, default, validation |
| [662](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L662) | Choice (option) | Generic signed JSON | {WEBHOOK_ENDPOINT_TYPES.signedJson} | Visible label, default, validation |
| [669](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L669) | Field (input) | {`Keep ${endpoint.urlHint}`} | url | Visible label, default, validation |
| [678](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L678) | Field (input) | { endpoint.secretHint ? `Keep ${endpoint.secretHint}` : "Required only when changing to signed J | secret | Visible label, default, validation |
| [694](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L694) | Field (input) | Enabled | enabled | Visible label, default, validation |
| [702](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L702) | Field (input) | Allow private/LAN destination | allowPrivateNetwork | Visible label, default, validation |
| [715](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L715) | Submit (SubmitButton) | Save endpoint |  | Verb, pending, receipt, retry |
| [729](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L729) | Field (input) | Type “{endpoint.name}” to remove | confirmation | Visible label, default, validation |
| [731](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/settings/webhooks/page.tsx#L731) | Submit (SubmitButton) | Remove webhook |  | Verb, pending, receipt, retry |

## components/AccountMenu.tsx

Possible routes: /admin/backups, /admin/metadata, /admin/notifications, /admin/notifications/trade-announcements, /admin, /admin/prices, /card-hunt, /change-password, /collector, /dashboard, /decks/[deckId]/analysis, /decks/[deckId]/hands, /decks/[deckId]/import, /decks/[deckId], /decks/[deckId]/playtest, /decks, /imports/batches, /imports/corrections, /imports, /imports/scan, /inventory/handoffs, /inventory, /locations, /login, /notifications, /, /pricing/card/[cardId], /pricing/digest/[observedDate], /pricing, /public/decks, /public/inventory/[username], /public/inventory, /public, /settings/connections/authorize, /settings/connections, /settings/email, /settings, /settings/pricing-alerts, /settings/webhooks, /trades, /wishlist

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [41](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/AccountMenu.tsx#L41) | Disclosure (summary) | {`${name} account options`} |  | Expanded state, keyboard, focus |

## components/NotificationBell.tsx

Possible routes: /admin/backups, /admin/metadata, /admin/notifications, /admin/notifications/trade-announcements, /admin, /admin/prices, /card-hunt, /change-password, /collector, /dashboard, /decks/[deckId]/analysis, /decks/[deckId]/hands, /decks/[deckId]/import, /decks/[deckId], /decks/[deckId]/playtest, /decks, /imports/batches, /imports/corrections, /imports, /imports/scan, /inventory/handoffs, /inventory, /locations, /login, /notifications, /, /pricing/card/[cardId], /pricing/digest/[observedDate], /pricing, /public/decks, /public/inventory/[username], /public/inventory, /public, /settings/connections/authorize, /settings/connections, /settings/email, /settings, /settings/pricing-alerts, /settings/webhooks, /trades, /wishlist

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [63](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/NotificationBell.tsx#L63) | Navigate (Link) | {`Notifications, ${unreadCount} unread`} | /notifications | Destination, active state, Back |
