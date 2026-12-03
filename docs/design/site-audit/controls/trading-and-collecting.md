# Trading and collecting controls

[Control index](../CONTROLS.md)

## app/collector/page.tsx

Possible routes: /collector

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [12](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/collector/page.tsx#L12) | Navigate (Link) | Back to inventory | /inventory | Destination, active state, Back |

## app/public/wishlist/[username]/page.tsx

Possible routes: /public/wishlist/[username]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [44](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/public/wishlist/[username]/page.tsx#L44) | Navigate (Link) | Clear filters | {clearHref} | Destination, active state, Back |

## app/trades/page.tsx

Possible routes: /trades

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [269](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L269) | Disclosure (summary) | {title} {summary ? ( {summary} ) : null} {typeof count === "number" ? ( {count} ) : null} Open C |  | Expanded state, keyboard, focus |
| [327](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L327) | Field (input) | {`Wishlist quantity for ${row.card.name}`} | quantity | Visible label, default, validation |
| [339](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L339) | Submit (SubmitButton) | Save |  | Verb, pending, receipt, retry |
| [406](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L406) | Navigate (Link) | Find tradeable copy | {row.negotiateHref} | Destination, active state, Back |
| [427](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L427) | Submit (SubmitButton) | Cancel |  | Verb, pending, receipt, retry |
| [441](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L441) | Navigate (a) | Open proposal builder | #trade-builder | Destination, active state, Back |
| [484](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L484) | Navigate (Link) | Add to Trade Desk | {row.negotiateHref} | Destination, active state, Back |
| [498](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L498) | Submit (SubmitButton) | Cancel request |  | Verb, pending, receipt, retry |
| [557](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L557) | Navigate (Link) | Open Trade Desk | {`/trades?receiverId=${group.personId}`} | Destination, active state, Back |
| [682](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L682) | Navigate (Link) | {option.label} {typeof option.count === "number" ? ` (${option.count})` : ""} | {option.href} | Destination, active state, Back |
| [1032](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1032) | Navigate (Link) | Compact | /trades?view=wishlist&wishlistMode=compact | Destination, active state, Back |
| [1043](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1043) | Navigate (Link) | Cards | /trades?view=wishlist&wishlistMode=cards | Destination, active state, Back |
| [1091](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1091) | Field (select) | {players.map((player) =&gt; ( {player.displayName} ))} | proposerId | Visible label, default, validation |
| [1097](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1097) | Choice (option) | {player.displayName} | {player.id} | Visible label, default, validation |
| [1106](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1106) | Field (select) | {players .filter((player) =&gt; player.id !== proposerId) .map((player) =&gt; ( {player.displayName} ) | receiverId | Visible label, default, validation |
| [1114](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1114) | Choice (option) | {player.displayName} | {player.id} | Visible label, default, validation |
| [1120](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1120) | Action (button) | Load desk |  | Name, enabled state, result, focus |
| [1204](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1204) | Navigate (Link) | Gifts and traded-away cards · including people outside Archive | /inventory/handoffs | Destination, active state, Back |
| [1208](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1208) | Field (input) | Partner, message or trade ID | historyQ | Visible label, default, validation |
| [1211](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1211) | Field (select) | All finished trades {terminalStatuses.filter(status =&gt; status !== TradeStatus.CANCELED).map(stat | historyStatus | Visible label, default, validation |
| [1212](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1212) | Choice (option) | All finished trades |  | Visible label, default, validation |
| [1213](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1213) | Choice (option) | {statusLabel(status)} | {status} | Visible label, default, validation |
| [1217](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1217) | Field (select) | {listPageSizes.map(size =&gt; {size} )} | pageSize | Visible label, default, validation |
| [1218](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1218) | Choice (option) | {size} | {size} | Visible label, default, validation |
| [1221](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1221) | Action (button) | Filter history |  | Name, enabled state, result, focus |
| [1222](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1222) | Navigate (Link) | Clear filters | /trades?view=history | Destination, active state, Back |
| [1353](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1353) | Disclosure (summary) | {other?.displayName \|\| "Trade"} {receiverNeedsAction \|\| userNeedsPhysical ? ( Action needed ) :  |  | Expanded state, keyboard, focus |
| [1402](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1402) | Navigate (Link) | {userIsReceiver ? "Counter From This" : canUseExactTemplate ? "Use As Template" : "Start New Tra | { userIsReceiver ? `/trades?receiverId=${trade.proposerPlayerId}&counterTradeId=${trade.id}` :  | Destination, active state, Back |
| [1432](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1432) | Navigate (Link) | Open in your deck library | {`/decks/${bundle.deckId}`} | Destination, active state, Back |
| [1446](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1446) | Navigate (Link) | Open in your deck library | {`/decks/${bundle.deckId}`} | Destination, active state, Back |
| [1456](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1456) | Disclosure (summary) | Timeline |  | Expanded state, keyboard, focus |
| [1487](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1487) | Submit (SubmitButton) | Accept | action | Verb, pending, receipt, retry |
| [1497](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1497) | Disclosure (summary) | Decline |  | Expanded state, keyboard, focus |
| [1516](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1516) | Field (textarea) | Add a note for the proposer. | reason | Visible label, default, validation |
| [1531](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1531) | Submit (SubmitButton) | Decline trade | action | Verb, pending, receipt, retry |
| [1559](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1559) | Submit (SubmitButton) | Cancel | action | Verb, pending, receipt, retry |
| [1584](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1584) | Submit (SubmitButton) | Confirm Physical Trade |  | Verb, pending, receipt, retry |
| [1613](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1613) | Field (input) | admin cancel reason | reason | Visible label, default, validation |
| [1619](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1619) | Submit (SubmitButton) | Admin Cancel | action | Verb, pending, receipt, retry |
| [1642](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1642) | Field (input) | force complete reason | reason | Show scope and consequence, cancel safely |
| [1648](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/trades/page.tsx#L1648) | Submit (SubmitButton) | Force Complete |  | Show scope and consequence, cancel safely |

## app/wishlist/page.tsx

Possible routes: /wishlist

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [140](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L140) | Navigate (Link) | {option.label} | {option.href} | Destination, active state, Back |
| [252](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L252) | Disclosure (summary) | How quantities work |  | Expanded state, keyboard, focus |
| [293](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L293) | Field (input) | Card, text, set, deck, notes | q | Visible label, default, validation |
| [304](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L304) | Field (select) | All Ready Get | tab | Visible label, default, validation |
| [309](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L309) | Choice (option) | All | all | Visible label, default, validation |
| [310](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L310) | Choice (option) | Ready | available | Visible label, default, validation |
| [311](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L311) | Choice (option) | Get | missing | Visible label, default, validation |
| [316](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L316) | Field (select) | Need quantity Card name Manual quantity Deck-needed quantity Ready quantity Get quantity Price P | sort | Visible label, default, validation |
| [321](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L321) | Choice (option) | Need quantity | need | Visible label, default, validation |
| [322](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L322) | Choice (option) | Card name | name | Visible label, default, validation |
| [323](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L323) | Choice (option) | Manual quantity | manual | Visible label, default, validation |
| [324](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L324) | Choice (option) | Deck-needed quantity | deck | Visible label, default, validation |
| [325](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L325) | Choice (option) | Ready quantity | available | Visible label, default, validation |
| [326](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L326) | Choice (option) | Get quantity | missing | Visible label, default, validation |
| [327](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L327) | Choice (option) | Price | price | Visible label, default, validation |
| [328](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L328) | Choice (option) | Priority | priority | Visible label, default, validation |
| [329](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L329) | Choice (option) | Source | source | Visible label, default, validation |
| [330](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L330) | Choice (option) | Deck name | deckName | Visible label, default, validation |
| [331](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L331) | Choice (option) | Rarity | rarity | Visible label, default, validation |
| [332](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L332) | Choice (option) | Set | set | Visible label, default, validation |
| [333](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L333) | Choice (option) | Mana value | mana | Visible label, default, validation |
| [338](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L338) | Field (select) | 10 25 50 100 | pageSize | Visible label, default, validation |
| [343](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L343) | Choice (option) | 10 | 10 | Visible label, default, validation |
| [344](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L344) | Choice (option) | 25 | 25 | Visible label, default, validation |
| [345](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L345) | Choice (option) | 50 | 50 | Visible label, default, validation |
| [346](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L346) | Choice (option) | 100 | 100 | Visible label, default, validation |
| [350](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L350) | Action (button) | Apply |  | Name, enabled state, result, focus |
| [351](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L351) | Navigate (a) | Clear Filters | {selectedReason.href} | Destination, active state, Back |
| [356](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L356) | Disclosure (summary) | Advanced Filters |  | Expanded state, keyboard, focus |
| [367](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L367) | Field (select) | Any Manual Deck Manual + Deck | source | Visible label, default, validation |
| [372](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L372) | Choice (option) | Any |  | Visible label, default, validation |
| [373](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L373) | Choice (option) | Manual | manual | Visible label, default, validation |
| [374](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L374) | Choice (option) | Deck | deck | Visible label, default, validation |
| [375](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L375) | Choice (option) | Manual + Deck | manual + deck | Visible label, default, validation |
| [380](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L380) | Field (input) | Deck | deck | Visible label, default, validation |
| [388](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L388) | Field (input) | Priority | priority | Visible label, default, validation |
| [396](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L396) | Field (input) | Set | set | Visible label, default, validation |
| [404](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L404) | Field (input) | Rarity | rarity | Visible label, default, validation |
| [412](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L412) | Field (input) | Color identity | color | Visible label, default, validation |
| [420](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L420) | Field (input) | Type line | type | Visible label, default, validation |
| [428](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L428) | Field (input) | Finish | finish | Visible label, default, validation |
| [436](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L436) | Field (input) | Mana min | manaMin | Visible label, default, validation |
| [444](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L444) | Field (input) | Mana max | manaMax | Visible label, default, validation |
| [452](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L452) | Field (input) | Price min | priceMin | Visible label, default, validation |
| [460](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L460) | Field (input) | Price max | priceMax | Visible label, default, validation |
| [467](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L467) | Field (input) | {" "} Get only | missingOnly | Visible label, default, validation |
| [476](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/wishlist/page.tsx#L476) | Field (input) | {" "} Ready only | availableToCommit | Visible label, default, validation |

## components/CardHunt.tsx

Possible routes: /card-hunt, /imports/scan, /inventory, /public/inventory/[username], /public/inventory, /public/wishlist/[username]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [385](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L385) | Action (button) | Check pending confirmation | {() =&gt; setAction(frozen.input.action)} | Name, enabled state, result, focus |
| [404](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L404) | Navigate (Link) | Open Inventory and check the pending handoff. | /inventory | Destination, active state, Back |
| [413](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L413) | Disclosure (summary) | {result ? "Edit hunt sources and preferences" : "Hunt sources and preferences"} |  | Expanded state, keyboard, focus |
| [418](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L418) | Action (form) | {card ? ( {card.scope === "card" ? "All printings and finishes" : `Printing ${card.setCode.toUpp | {(event) =&gt; void generate(event)} | Name, enabled state, result, focus |
| [422](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L422) | Action (fieldset) | {card ? ( {card.scope === "card" ? "All printings and finishes" : `Printing ${card.setCode.toUpp | {clearPlan} | Name, enabled state, result, focus |
| [443](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L443) | Field (input) | Find a deck | {(event) =&gt; setDeckSearch(event.target.value)} | Visible label, default, validation |
| [463](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L463) | Field (input) | setSelectedDecks((previous) =&gt; event.target.checked ? [...previous, deck.id] : previous.filter(( | {(event) =&gt; setSelectedDecks((previous) =&gt; event.target.checked ? [...previous, deck.id] : prev | Visible label, default, validation |
| [487](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L487) | Action (button) | Add pasted list | {() =&gt; { setLists((previous) =&gt; [ ...previous, { id: crypto.randomUUID(), label: `List ${previo | Name, enabled state, result, focus |
| [513](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L513) | Field (input) | {`List ${index + 1} name`} | {(event) =&gt; setLists((previous) =&gt; previous.map((item) =&gt; item.id === list.id ? { ...item, labe | Visible label, default, validation |
| [530](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L530) | Action (button) | Remove list {index + 1} | {() =&gt; { setLists((previous) =&gt; previous.filter((item) =&gt; item.id !== list.id), ); clearPlan(); | Name, enabled state, result, focus |
| [545](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L545) | Field (textarea) | {`Cards to find in list ${index + 1}`} | {(event) =&gt; setLists((previous) =&gt; previous.map((item) =&gt; item.id === list.id ? { ...item, text | Visible label, default, validation |
| [579](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L579) | Field (select) | Finish preference | {(event) =&gt; setFinish(event.target.value as HuntFinish) } | Visible label, default, validation |
| [587](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L587) | Choice (option) | Any finish | ANY | Visible label, default, validation |
| [588](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L588) | Choice (option) | Prefer foil | FOIL | Visible label, default, validation |
| [589](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L589) | Choice (option) | Prefer nonfoil | NONFOIL | Visible label, default, validation |
| [590](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L590) | Choice (option) | Prefer etched | ETCHED | Visible label, default, validation |
| [596](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L596) | Field (select) | Pull priority | {(event) =&gt; setMode(event.target.value as HuntMode)} | Visible label, default, validation |
| [602](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L602) | Choice (option) | My preferences first | preferences | Visible label, default, validation |
| [603](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L603) | Choice (option) | Optimize boxes | boxes | Visible label, default, validation |
| [616](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L616) | Field (input) | setIncludeMaybeboard(event.target.checked) } /&gt; Include maybeboard | {(event) =&gt; setIncludeMaybeboard(event.target.checked) } | Visible label, default, validation |
| [626](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L626) | Field (input) | setIgnoreBasicLands(event.target.checked) } /&gt; Ignore basic lands in decks | {(event) =&gt; setIgnoreBasicLands(event.target.checked) } | Visible label, default, validation |
| [638](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L638) | Submit (button) | {busy ? "Finding your cards…" : card ? "Find copies" : "Build hunt"} |  | Verb, pending, receipt, retry |
| [665](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L665) | Action (button) | Refresh hunt | {() =&gt; void generate()} | Name, enabled state, result, focus |
| [678](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L678) | Navigate (Link) | Handoff history | /inventory/handoffs | Destination, active state, Back |
| [697](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L697) | Action (button) | Re-evaluate remaining | {() =&gt; void replan(adjustments)} | Name, enabled state, result, focus |
| [707](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L707) | Field (input) | void replan({ ...adjustments, includeBulk: event.target.checked, }) } /&gt; Use Bulk Boxes only aft | {(event) =&gt; void replan({ ...adjustments, includeBulk: event.target.checked, }) } | Visible label, default, validation |
| [727](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L727) | Disclosure (summary) | Still needed ( {result.shortage} ) |  | Expanded state, keyboard, focus |
| [737](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L737) | Action (button) | Choose printing | {() =&gt; setPrinting({ requestId: line.request.id, name: line.request.name, }) } | Name, enabled state, result, focus |
| [757](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L757) | Disclosure (summary) | List notes ( {result.warnings.length} ) |  | Expanded state, keyboard, focus |
| [848](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L848) | Action (button) | Commit selected to decks | {() =&gt; setAction("COMMIT")} | Name, enabled state, result, focus |
| [858](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHunt.tsx#L858) | Action (button) | Give / trade selected | {() =&gt; setAction("GIVE")} | Name, enabled state, result, focus |

## components/CardHuntActionDialog.tsx

Possible routes: /card-hunt, /imports/scan, /inventory, /public/inventory/[username], /public/inventory, /public/wishlist/[username]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [187](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHuntActionDialog.tsx#L187) | Action (button) | Close | {onClose} | Name, enabled state, result, focus |
| [207](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHuntActionDialog.tsx#L207) | Action (form) | {frozen ? ( Verify the same confirmation: {quantity} copies →{" "} {frozen.recipientLabel}. Retr | {(event) =&gt; { event.preventDefault(); void confirm(); }} | Name, enabled state, result, focus |
| [232](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHuntActionDialog.tsx#L232) | Field (input) | setType("EXTERNAL")} /&gt; {" "} Someone outside Archive | {() =&gt; setType("EXTERNAL")} | Visible label, default, validation |
| [241](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHuntActionDialog.tsx#L241) | Field (input) | setType("ARCHIVE")} /&gt; {" "} Archive user | {() =&gt; setType("ARCHIVE")} | Visible label, default, validation |
| [253](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHuntActionDialog.tsx#L253) | Field (input) | Recipient name | {(event) =&gt; setName(event.target.value)} | Visible label, default, validation |
| [264](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHuntActionDialog.tsx#L264) | Choice (option) | {person} | {person} | Visible label, default, validation |
| [271](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHuntActionDialog.tsx#L271) | Field (select) | Archive recipient | {(event) =&gt; setPlayer(event.target.value)} | Visible label, default, validation |
| [278](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHuntActionDialog.tsx#L278) | Choice (option) | Choose someone |  | Visible label, default, validation |
| [280](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHuntActionDialog.tsx#L280) | Choice (option) | {person.displayName} | {person.id} | Visible label, default, validation |
| [295](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHuntActionDialog.tsx#L295) | Field (select) | Record as | {(event) =&gt; setKind(event.target.value as typeof kind) } | Visible label, default, validation |
| [303](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHuntActionDialog.tsx#L303) | Choice (option) | Given away | GIFT | Visible label, default, validation |
| [304](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHuntActionDialog.tsx#L304) | Choice (option) | Traded away | TRADE | Visible label, default, validation |
| [326](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHuntActionDialog.tsx#L326) | Submit (button) | {busy ? "Checking confirmation…" : frozen ? "Check same confirmation" : commit ? `Confirm commit |  | Verb, pending, receipt, retry |

## components/CollectorView.tsx

Possible routes: /collector

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [46](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L46) | Navigate (Link) | {set.name} | {{pathname: "/collector", query: {set: set.code, view: mode}}} | Destination, active state, Back |
| [51](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L51) | Action (button) | Retry {set.code.toUpperCase()} | {() =&gt; {setError(""); setValue(undefined); setRetry(n =&gt; n + 1);}} | Name, enabled state, result, focus |
| [121](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L121) | Navigate (Link) | Back to all sets | /collector | Destination, active state, Back |
| [125](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L125) | Field (select) | Grouped cards Printing / finish variants | {event =&gt; {setMode(event.target.value as CollectorMode); changePage(1);}} | Visible label, default, validation |
| [127](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L127) | Choice (option) | Grouped cards | grouped | Visible label, default, validation |
| [127](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L127) | Choice (option) | Printing / finish variants | variants | Visible label, default, validation |
| [129](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L129) | Field (input) | {setMissingOnly(event.target.checked); changePage(1);}} /&gt; Missing only | {event =&gt; {setMissingOnly(event.target.checked); changePage(1);}} | Visible label, default, validation |
| [133](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L133) | Navigate (Link) | Open Set Completion wishlist | /wishlist?reason=sets | Destination, active state, Back |
| [138](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L138) | Action (button) | Retry set details | {() =&gt; {setError(""); setRetry(n =&gt; n + 1);}} | Name, enabled state, result, focus |
| [144](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L144) | Action (button) | Add all missing to Wishlist | {() =&gt; void addToWishlist()} | Name, enabled state, result, focus |
| [165](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L165) | Action (button) | Add to Wishlist | {() =&gt; void addToWishlist(row.id)} | Name, enabled state, result, focus |
| [172](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L172) | Action (button) | Previous | {() =&gt; changePage(value.page - 1)} | Name, enabled state, result, focus |
| [174](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L174) | Action (button) | Next | {() =&gt; changePage(value.page + 1)} | Name, enabled state, result, focus |
| [208](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L208) | Navigate (Link) | Back to all sets | /collector | Destination, active state, Back |
| [215](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L215) | Disclosure (summary) | What counts toward completion? |  | Expanded state, keyboard, focus |
| [221](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L221) | Field (select) | Grouped cards Printing / finish variants | {event =&gt; setMode(event.target.value as typeof mode)} | Visible label, default, validation |
| [222](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L222) | Choice (option) | Grouped cards | grouped | Visible label, default, validation |
| [222](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L222) | Choice (option) | Printing / finish variants | variants | Visible label, default, validation |
| [224](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L224) | Field (input) | Set name or code | {event =&gt; {setSearch(event.target.value); setPage(0);}} | Visible label, default, validation |
| [225](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L225) | Field (input) | {setHideEmpty(event.target.checked); setPage(0);}} /&gt; Only sets with English inventory | {event =&gt; {setHideEmpty(event.target.checked); setPage(0);}} | Visible label, default, validation |
| [233](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L233) | Action (button) | Previous | {() =&gt; setPage(n =&gt; n - 1)} | Name, enabled state, result, focus |
| [235](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CollectorView.tsx#L235) | Action (button) | Next | {() =&gt; setPage(n =&gt; n + 1)} | Name, enabled state, result, focus |

## components/MemberWishlist.tsx

Possible routes: /wishlist

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [43](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/MemberWishlist.tsx#L43) | Navigate (Link) | {preview ? "View all member wishes" : "Manage in Trades"} | {preview ? membersHref : "/trades?view=wishlist"} | Destination, active state, Back |
| [77](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/MemberWishlist.tsx#L77) | Navigate (Link) | Previous | {`${membersHref}&memberPage=${currentPage - 1}`} | Destination, active state, Back |
| [83](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/MemberWishlist.tsx#L83) | Navigate (Link) | Next | {`${membersHref}&memberPage=${currentPage + 1}`} | Destination, active state, Back |

## components/PublicWishlistCategoryFilter.tsx

Possible routes: /public/wishlist/[username]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [15](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PublicWishlistCategoryFilter.tsx#L15) | Field (select) | Wishlist category | {event =&gt; { const params = new URLSearchParams(query); params.delete("page"); if (event.target. | Visible label, default, validation |
| [19](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PublicWishlistCategoryFilter.tsx#L19) | Choice (option) | All shared wishes |  | Visible label, default, validation |
| [20](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PublicWishlistCategoryFilter.tsx#L20) | Choice (option) | Unavailable category | {category} | Visible label, default, validation |
| [21](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PublicWishlistCategoryFilter.tsx#L21) | Choice (option) | {option.label} ( {option.count} ) | {option.value} | Visible label, default, validation |

## components/SetCompletionWishlist.tsx

Possible routes: /wishlist

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [37](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SetCompletionWishlist.tsx#L37) | Navigate (Link) | {preview ? "View all Set Completion wishes" : "Open Collector"} | {preview ? setCompletionHref : "/collector"} | Destination, active state, Back |
| [57](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SetCompletionWishlist.tsx#L57) | Navigate (Link) | {wish.setCode.toUpperCase()} | {{pathname: "/collector", query: {set: wish.setCode, view: wish.mode}}} | Destination, active state, Back |
| [71](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SetCompletionWishlist.tsx#L71) | Disclosure (summary) | Preferences for {wish.cardName} |  | Expanded state, keyboard, focus |
| [76](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SetCompletionWishlist.tsx#L76) | Field (input) | Allow another set | allowOtherSets | Visible label, default, validation |
| [80](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SetCompletionWishlist.tsx#L80) | Field (input) | Allow a different finish | allowOtherFinishes | Visible label, default, validation |
| [83](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SetCompletionWishlist.tsx#L83) | Submit (SubmitButton) | Save preferences |  | Verb, pending, receipt, retry |
| [87](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SetCompletionWishlist.tsx#L87) | Submit (SubmitButton) | Remove wish |  | Verb, pending, receipt, retry |
| [101](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SetCompletionWishlist.tsx#L101) | Navigate (Link) | Previous | {`${setCompletionHref}&setPage=${currentPage - 1}`} | Destination, active state, Back |
| [105](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SetCompletionWishlist.tsx#L105) | Navigate (Link) | Next | {`${setCompletionHref}&setPage=${currentPage + 1}`} | Destination, active state, Back |

## components/TradeBuilder.tsx

Possible routes: /trades

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [126](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeBuilder.tsx#L126) | Action (div) | {title} {dragOver ? ( Drop to add ) : ( Drop cards here )} {lines.length} {lines.length === 1 ?  |  | Name, enabled state, result, focus |
| [214](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeBuilder.tsx#L214) | Action (button) | {`Remove ${item.cardName}`} | {() =&gt; onRemove(item.id)} | Name, enabled state, result, focus |
| [224](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeBuilder.tsx#L224) | Field (input) | Qty onQuantityChange(item.id, Number(event.target.value)) } className="ml-1 w-14 rounded border  | {(event) =&gt; onQuantityChange(item.id, Number(event.target.value)) } | Visible label, default, validation |
| [315](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeBuilder.tsx#L315) | Disclosure (summary) | {title} {subtitle} {state.loading ? "Searching..." : state.query.trim().length |  | Expanded state, keyboard, focus |
| [331](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeBuilder.tsx#L331) | Field (input) | Card, set, collector number | {(event) =&gt; setState((current) =&gt; ({ ...current, query: event.target.value })) } | Visible label, default, validation |
| [350](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeBuilder.tsx#L350) | Action (button) | {item.imageUri ? ( ) : ( )} {item.cardName} {[formatItemMeta(item), item.locationName] .filter(B | {() =&gt; onSelect(item)} | Name, enabled state, result, focus |
| [583](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeBuilder.tsx#L583) | Action (TradeDeckPicker) |  | {setOfferedDecks} | Name, enabled state, result, focus |
| [584](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeBuilder.tsx#L584) | Action (TradeDeckPicker) |  | {setRequestedDecks} | Name, enabled state, result, focus |
| [627](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeBuilder.tsx#L627) | Disclosure (summary) | Add message or notes |  | Expanded state, keyboard, focus |
| [634](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeBuilder.tsx#L634) | Field (textarea) | Add context, condition notes, or negotiation details. | {(event) =&gt; setMessage(event.target.value)} | Visible label, default, validation |
| [650](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeBuilder.tsx#L650) | Submit (SubmitButton) | Submit Proposal |  | Verb, pending, receipt, retry |

## components/TradeCardPreview.tsx

Possible routes: /trades

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [69](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeCardPreview.tsx#L69) | Action (button) | {`Open details for ${card.name}`} | {() =&gt; setOpen(true)} | Name, enabled state, result, focus |
| [83](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeCardPreview.tsx#L83) | Action (button) | {`Open details for ${card.name}`} | {() =&gt; setOpen(true)} | Name, enabled state, result, focus |
| [110](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeCardPreview.tsx#L110) | Action (button) | {`Open details for ${card.name}`} | {() =&gt; setOpen(true)} | Name, enabled state, result, focus |
| [162](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeCardPreview.tsx#L162) | Action (div) | event.stopPropagation()} &gt; {card.name} {[card.roleLabel, card.ownerLabel] .filter(Boolean) .join | {() =&gt; setOpen(false)} | Name, enabled state, result, focus |
| [166](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeCardPreview.tsx#L166) | Action (aside) | {card.name} {[card.roleLabel, card.ownerLabel] .filter(Boolean) .join(" / ")} setOpen(false)} cl | {(event) =&gt; event.stopPropagation()} | Name, enabled state, result, focus |
| [179](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeCardPreview.tsx#L179) | Action (button) | Close | {() =&gt; setOpen(false)} | Name, enabled state, result, focus |

## components/TradeDestinationSelect.tsx

Possible routes: /trades

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [15](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDestinationSelect.tsx#L15) | Field (select) | Choose a destination location {locations.map((location) =&gt; ( {location.path} ))} | destinationLocationId | Visible label, default, validation |
| [21](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDestinationSelect.tsx#L21) | Choice (option) | Choose a destination location |  | Visible label, default, validation |
| [25](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDestinationSelect.tsx#L25) | Choice (option) | {location.path} | {location.id} | Visible label, default, validation |

## components/TradePairingCard.tsx

Possible routes: /trades

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [46](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradePairingCard.tsx#L46) | Action (article) | {payload ? pairing ? "Drop to pair both cards" : "Drag to proposal or opposite card" : "No exact |  | Name, enabled state, result, focus |
| [114](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradePairingCard.tsx#L114) | Action (button) | {justAdded ? "Added to proposal" : addLabel} | {() =&gt; addItem(payload)} | Name, enabled state, result, focus |

## components/WishlistSearchAdd.tsx

Possible routes: /wishlist

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [63](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistSearchAdd.tsx#L63) | Disclosure (summary) | Add a manual wishlist card Search a printing, then set quantity and preferences. |  | Expanded state, keyboard, focus |
| [72](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistSearchAdd.tsx#L72) | Action (form) | Card search setQuery(event.target.value)} className={cn(filterInputClass, "mt-1 block min-w-72") | {(event) =&gt; { event.preventDefault(); search(false); }} | Name, enabled state, result, focus |
| [81](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistSearchAdd.tsx#L81) | Field (input) | Card name or Scryfall query, e.g. command tower set:c20 | {(event) =&gt; setQuery(event.target.value)} | Visible label, default, validation |
| [89](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistSearchAdd.tsx#L89) | Submit (button) | Search local |  | Verb, pending, receipt, retry |
| [96](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistSearchAdd.tsx#L96) | Action (button) | Search Scryfall | {() =&gt; search(true)} | Name, enabled state, result, focus |
| [115](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistSearchAdd.tsx#L115) | Field (select) | {response.results.map((result) =&gt; ( {result.name} — {result.setCode.toUpperCase()} # {result.col | {(event) =&gt; setSelected( response.results.find( (result) =&gt; result.cardId === event.target.valu | Visible label, default, validation |
| [127](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistSearchAdd.tsx#L127) | Choice (option) | {result.name} — {result.setCode.toUpperCase()} # {result.collectorNumber} · owned {result.ownedE | {result.cardId} | Visible label, default, validation |
| [149](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistSearchAdd.tsx#L149) | Field (input) | Quantity | quantity | Visible label, default, validation |
| [159](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistSearchAdd.tsx#L159) | Field (input) | High | priority | Visible label, default, validation |
| [167](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistSearchAdd.tsx#L167) | Field (input) | Promo, budget, etc. | notes | Visible label, default, validation |
| [174](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistSearchAdd.tsx#L174) | Field (input) | Finish | desiredFinish | Visible label, default, validation |
| [179](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistSearchAdd.tsx#L179) | Field (input) | Condition | desiredCondition | Visible label, default, validation |
| [184](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistSearchAdd.tsx#L184) | Field (input) | Language | desiredLanguage | Visible label, default, validation |
| [190](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistSearchAdd.tsx#L190) | Action (button) | Add wishlist |  | Name, enabled state, result, focus |

## components/WishlistTable.tsx

Possible routes: /wishlist

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [112](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L112) | Disclosure (summary) | {`Actions for ${row.card.name}`} |  | Expanded state, keyboard, focus |
| [119](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L119) | Action (button) | View details | {onDetails} | Name, enabled state, result, focus |
| [129](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L129) | Action (button) | Quick add manual quantity |  | Name, enabled state, result, focus |
| [136](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L136) | Action (button) | Remove manual wishlist entry |  | Name, enabled state, result, focus |
| [142](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L142) | Navigate (Link) | View deck | {`/decks/${firstDeckNeed.deckId}`} | Destination, active state, Back |
| [150](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L150) | Navigate (Link) | View in inventory | {`/inventory?q=${encodeURIComponent(row.card.name)}`} | Destination, active state, Back |
| [209](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L209) | Field (input) | Card name or Scryfall query | {(event) =&gt; setQuery(event.target.value)} | Visible label, default, validation |
| [216](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L216) | Action (button) | Search local | {() =&gt; search(false)} | Name, enabled state, result, focus |
| [224](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L224) | Action (button) | Search Scryfall | {() =&gt; search(true)} | Name, enabled state, result, focus |
| [242](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L242) | Field (select) | {results.map((result) =&gt; ( {result.name} — {result.setCode.toUpperCase()} # {result.collectorNum | {(event) =&gt; setSelected( results.find( (result) =&gt; result.cardId === event.target.value, ) ?? n | Visible label, default, validation |
| [254](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L254) | Choice (option) | {result.name} — {result.setCode.toUpperCase()} # {result.collectorNumber} · owned {result.ownedE | {result.cardId} | Visible label, default, validation |
| [261](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L261) | Submit (SubmitButton) | Change printing |  | Verb, pending, receipt, retry |
| [285](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L285) | Action (div) | event.stopPropagation()} &gt; {row.card.name} {row.sourceLabel} · need {row.needQuantity} · ready{" | {onClose} | Name, enabled state, result, focus |
| [286](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L286) | Action (div) | {row.card.name} {row.sourceLabel} · need {row.needQuantity} · ready{" "} {row.readyQuantity} · g | {(event) =&gt; event.stopPropagation()} | Name, enabled state, result, focus |
| [298](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L298) | Action (button) | Close | {onClose} | Name, enabled state, result, focus |
| [375](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L375) | Field (input) | Qty | quantity | Visible label, default, validation |
| [385](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L385) | Field (input) | Priority | priority | Visible label, default, validation |
| [394](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L394) | Field (input) | Notes | notes | Visible label, default, validation |
| [401](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L401) | Submit (SubmitButton) | Save |  | Verb, pending, receipt, retry |
| [407](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L407) | Submit (SubmitButton) | Remove | {removeManualWishlistItem} | Verb, pending, receipt, retry |
| [424](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L424) | Field (input) | Qty | quantity | Visible label, default, validation |
| [434](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L434) | Field (input) | Priority | priority | Visible label, default, validation |
| [442](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L442) | Field (input) | Notes | notes | Visible label, default, validation |
| [448](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L448) | Submit (SubmitButton) | Add manual quantity |  | Verb, pending, receipt, retry |
| [470](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L470) | Navigate (Link) | {need.deckName} | {`/decks/${need.deckId}`} | Destination, active state, Back |
| [503](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L503) | Field (select) | {need.commitOptions.map((option) =&gt; ( {option.locationName}: {option.quantity}{" "} {option.exac | inventoryItemId | Visible label, default, validation |
| [508](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L508) | Choice (option) | {option.locationName} : {option.quantity} {" "} {option.exact ? "exact" : "other printing"} | {option.inventoryItemId} | Visible label, default, validation |
| [520](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L520) | Field (input) | Qty | quantity | Visible label, default, validation |
| [529](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L529) | Submit (SubmitButton) | Commit available copy |  | Verb, pending, receipt, retry |
| [552](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L552) | Submit (SubmitButton) | Use owned printing for this deck card |  | Verb, pending, receipt, retry |
| [566](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L566) | Submit (SubmitButton) | Use cheapest printing for this deck card |  | Verb, pending, receipt, retry |
| [573](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L573) | Navigate (Link) | View deck | {`/decks/${need.deckId}`} | Destination, active state, Back |
| [663](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L663) | Submit (SubmitButton) | Use owned printing |  | Verb, pending, receipt, retry |
| [676](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L676) | Submit (SubmitButton) | Use cheapest printing |  | Verb, pending, receipt, retry |
| [793](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L793) | Field (input) | Select all wishlist rows | {(event) =&gt; setSelectedKeys( event.target.checked ? new Set(data.map((row) =&gt; row.key)) : new S | Visible label, default, validation |
| [807](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L807) | Field (input) | {`Select ${row.original.card.name}`} | {(event) =&gt; setSelectedKeys((current) =&gt; { const next = new Set(current); if (event.target.chec | Visible label, default, validation |
| [828](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L828) | Action (button) | {row.original.card.name} | {() =&gt; setDetailRow(row.original)} | Name, enabled state, result, focus |
| [961](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L961) | Action (button) | Table View | {() =&gt; { setActiveViewMode("table"); localStorage.setItem("wishlistViewMode", "table"); }} | Name, enabled state, result, focus |
| [971](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L971) | Action (button) | Binder View | {() =&gt; { setActiveViewMode("binder"); localStorage.setItem("wishlistViewMode", "binder"); }} | Name, enabled state, result, focus |
| [985](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L985) | Action (button) | {size[0].toUpperCase() + size.slice(1)} | {() =&gt; { setCardSize(size); localStorage.setItem("wishlistCardSize", size); }} | Name, enabled state, result, focus |
| [1014](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L1014) | Disclosure (summary) | Columns |  | Expanded state, keyboard, focus |
| [1020](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L1020) | Field (input) | {" "} {column.columnDef.header as string} | {column.getToggleVisibilityHandler()} | Visible label, default, validation |
| [1036](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L1036) | Action (th) | {flexRender( header.column.columnDef.header, header.getContext(), )} {{ asc: " ↑", desc: " ↓" }[ | {header.column.getToggleSortingHandler()} | Name, enabled state, result, focus |
| [1088](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L1088) | Action (button) | {row.card.imageUri ? ( ) : ( No image )} {row.card.name} {row.card.typeLine} {row.sourceLabel} { | {() =&gt; setDetailRow(row)} | Name, enabled state, result, focus |
| [1137](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L1137) | Navigate (a) | Previous | {hrefFor({ page: Math.max(1, page - 1) })} | Destination, active state, Back |
| [1143](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/WishlistTable.tsx#L1143) | Navigate (a) | Next | {hrefFor({ page: Math.min(totalPages, page + 1) })} | Destination, active state, Back |
