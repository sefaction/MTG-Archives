# Decks and league controls

[Control index](../CONTROLS.md)

## app/decks/[deckId]/analysis/page.tsx

Possible routes: /decks/[deckId]/analysis

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [36](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/analysis/page.tsx#L36) | Navigate (Link) | &larr; Back to deck | {`/decks/${deck.id}`} | Destination, active state, Back |

## app/decks/[deckId]/hands/page.tsx

Possible routes: /decks/[deckId]/hands

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [33](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/hands/page.tsx#L33) | Navigate (Link) | &larr; Back to deck | {`/decks/${deck.id}`} | Destination, active state, Back |

## app/decks/[deckId]/page.tsx

Possible routes: /decks/[deckId]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [514](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L514) | Navigate (Link) | Open Active Trades | /trades?view=active | Destination, active state, Back |
| [517](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L517) | Navigate (Link) | &larr; {leagueDeck ? "League decks" : "Decks"} | { leagueDeck ? `/league/${leagueDeck.leagueId}/decks` : "/decks" } | Destination, active state, Back |
| [530](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L530) | Navigate (Link) | Offer whole deck | {`/trades?offerDeckId=${encodeURIComponent(deck.id)}`} | Destination, active state, Back |
| [531](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L531) | Navigate (a) | Export deck list | {`/api/decks/${deck.id}/export`} | Destination, active state, Back |
| [557](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L557) | Disclosure (summary) | Deck details, art &amp; coverage |  | Expanded state, keyboard, focus |
| [606](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L606) | Navigate (Link) | {tag.name} | {`/decks?tag=${encodeURIComponent(tag.id)}`} | Destination, active state, Back |
| [699](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L699) | Navigate (Link) | League dashboard | {`/league/${leagueDeck.leagueId}`} | Destination, active state, Back |
| [715](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L715) | Submit (SubmitButton) | Match committed printings |  | Verb, pending, receipt, retry |
| [768](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L768) | Navigate (Link) | Open deck import page | {`/decks/${deck.id}/import`} | Destination, active state, Back |
| [796](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L796) | Submit (SubmitButton) | Return all committed cards |  | Verb, pending, receipt, retry |
| [821](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L821) | Field (input) | Name | name | Visible label, default, validation |
| [830](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L830) | Field (textarea) | Description | description | Visible label, default, validation |
| [839](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L839) | Field (input) | cEDH, upgraded precon, loaner | tags | Visible label, default, validation |
| [853](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L853) | Field (select) | {Object.values(DeckFormat).map((format) =&gt; ( {deckFormatLabel(format)} ))} | format | Visible label, default, validation |
| [859](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L859) | Choice (option) | {deckFormatLabel(format)} | {format} | Visible label, default, validation |
| [867](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L867) | Field (select) | {Object.values(Visibility).map((visibility) =&gt; ( {visibilityLabel(visibility)} ))} | visibility | Visible label, default, validation |
| [873](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L873) | Choice (option) | {visibilityLabel(visibility)} | {visibility} | Visible label, default, validation |
| [881](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L881) | Field (select) | {bracketSelectOptions().map((option) =&gt; ( {option.label} ))} | bracket | Visible label, default, validation |
| [887](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L887) | Choice (option) | {option.label} | {option.value} | Visible label, default, validation |
| [898](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L898) | Field (select) | Uncategorized {folderOptions.map((folder) =&gt; ( {folderSelectLabel(folder)} ))} | folderId | Visible label, default, validation |
| [903](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L903) | Choice (option) | Uncategorized |  | Visible label, default, validation |
| [905](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L905) | Choice (option) | {folderSelectLabel(folder)} | {folder.id} | Visible label, default, validation |
| [920](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L920) | Submit (SubmitButton) | Save deck settings |  | Verb, pending, receipt, retry |
| [945](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L945) | Field (select) | Choose a location… {normalReturnLocations.map((location) =&gt; ( {location.name} ))} | destinationLocationId | Visible label, default, validation |
| [950](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L950) | Choice (option) | Choose a location… |  | Visible label, default, validation |
| [952](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L952) | Choice (option) | {location.name} | {location.id} | Visible label, default, validation |
| [960](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L960) | Field (input) | Type DELETE to confirm | strongConfirmation | Show scope and consequence, cancel safely |
| [967](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/page.tsx#L967) | Submit (SubmitButton) | {committedSummary.committedQuantity &gt; 0 ? "Return committed cards and delete deck" : "Delete dec |  | Show scope and consequence, cancel safely |

## app/decks/[deckId]/playtest/page.tsx

Possible routes: /decks/[deckId]/playtest

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [35](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/decks/[deckId]/playtest/page.tsx#L35) | Navigate (Link) | &larr; Back to deck | {`/decks/${deck.id}`} | Destination, active state, Back |

## app/inventory/handoffs/page.tsx

Possible routes: /inventory/handoffs

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [44](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/handoffs/page.tsx#L44) | Navigate (Link) | Start over | /inventory/handoffs | Destination, active state, Back |
| [49](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/handoffs/page.tsx#L49) | Field (select) | {owners.map((p) =&gt; ( {p.displayName} ))} | owner | Visible label, default, validation |
| [51](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/handoffs/page.tsx#L51) | Choice (option) | {p.displayName} | {p.id} | Visible label, default, validation |
| [57](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/handoffs/page.tsx#L57) | Action (button) | View history |  | Name, enabled state, result, focus |
| [75](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/handoffs/page.tsx#L75) | Navigate (Link) | Inventory | /inventory | Destination, active state, Back |
| [82](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/handoffs/page.tsx#L82) | Navigate (Link) | Negotiated trade history | /trades?view=history | Destination, active state, Back |
| [95](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/handoffs/page.tsx#L95) | Field (select) | {owners.map((p) =&gt; ( {p.displayName} ))} | owner | Visible label, default, validation |
| [101](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/handoffs/page.tsx#L101) | Choice (option) | {p.displayName} | {p.id} | Visible label, default, validation |
| [113](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/handoffs/page.tsx#L113) | Field (input) | Search cards or people | q | Visible label, default, validation |
| [123](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/handoffs/page.tsx#L123) | Field (select) | Given / traded away Received Both directions | direction | Visible label, default, validation |
| [128](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/handoffs/page.tsx#L128) | Choice (option) | Given / traded away | given | Visible label, default, validation |
| [129](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/handoffs/page.tsx#L129) | Choice (option) | Received | received | Visible label, default, validation |
| [130](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/handoffs/page.tsx#L130) | Choice (option) | Both directions | all | Visible label, default, validation |
| [133](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/handoffs/page.tsx#L133) | Action (button) | Filter history |  | Name, enabled state, result, focus |
| [134](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/handoffs/page.tsx#L134) | Navigate (Link) | Clear filters | /inventory/handoffs | Destination, active state, Back |
| [192](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/handoffs/page.tsx#L192) | Navigate (Link) | Newest handoffs | { "/inventory/handoffs?" + new URLSearchParams({ ...Object.fromEntries(nextQuery), before: "",  | Destination, active state, Back |
| [206](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/inventory/handoffs/page.tsx#L206) | Navigate (Link) | Older handoffs | {"/inventory/handoffs?" + nextQuery} | Destination, active state, Back |

## app/league/[leagueId]/decks/page.tsx

Possible routes: /league/[leagueId]/decks

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [120](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L120) | Disclosure (summary) | Create submitted deck |  | Expanded state, keyboard, focus |
| [127](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L127) | Field (select) | {(canAssignPlayers ? league.members : [myMembership]).map( (member) =&gt; ( {member.user.displayNam | memberId | Visible label, default, validation |
| [134](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L134) | Choice (option) | {member.user.displayName} | {member.id} | Visible label, default, validation |
| [143](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L143) | Field (select) | {league.rounds.map((round) =&gt; ( {round.name} {league.year} ))} | roundId | Visible label, default, validation |
| [149](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L149) | Choice (option) | {round.name} {league.year} | {round.id} | Visible label, default, validation |
| [157](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L157) | Field (input) | Deck name | name | Visible label, default, validation |
| [166](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L166) | Field (textarea) | Description | description | Visible label, default, validation |
| [173](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L173) | Action (button) | Create league deck |  | Name, enabled state, result, focus |
| [194](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L194) | Field (input) | Search league decks | q | Visible label, default, validation |
| [204](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L204) | Field (select) | All months {league.rounds.map((round) =&gt; ( {round.name} ))} | round | Visible label, default, validation |
| [209](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L209) | Choice (option) | All months |  | Visible label, default, validation |
| [211](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L211) | Choice (option) | {round.name} | {round.id} | Visible label, default, validation |
| [219](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L219) | Field (select) | All players {league.members.map((member) =&gt; ( {member.user.displayName} ))} | player | Visible label, default, validation |
| [224](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L224) | Choice (option) | All players |  | Visible label, default, validation |
| [226](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L226) | Choice (option) | {member.user.displayName} | {member.id} | Visible label, default, validation |
| [234](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L234) | Field (select) | All decks Editable Frozen | status | Visible label, default, validation |
| [239](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L239) | Choice (option) | All decks |  | Visible label, default, validation |
| [240](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L240) | Choice (option) | Editable | editable | Visible label, default, validation |
| [241](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L241) | Choice (option) | Frozen | frozen | Visible label, default, validation |
| [246](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L246) | Field (select) | {listPageSizes.map((size) =&gt; ( {size} ))} | pageSize | Visible label, default, validation |
| [252](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L252) | Choice (option) | {size} | {size} | Visible label, default, validation |
| [258](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L258) | Action (button) | Filter decks |  | Name, enabled state, result, focus |
| [261](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L261) | Navigate (Link) | Clear | {`/league/${league.id}/decks`} | Destination, active state, Back |
| [289](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/decks/page.tsx#L289) | Navigate (Link) | {deck.round.name} · {member.user.displayName} {member.id === myMembership.id ? " · Yours" : ""}  | {`/league/${league.id}/decks/${deck.id}`} | Destination, active state, Back |

## app/league/[leagueId]/page.tsx

Possible routes: /league/[leagueId]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [216](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/page.tsx#L216) | Navigate (Link) | Season standings | {`/league/${league.id}`} | Destination, active state, Back |
| [224](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/page.tsx#L224) | Navigate (Link) | Record game | {`/league/${league.id}?view=record`} | Destination, active state, Back |
| [232](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/page.tsx#L232) | Navigate (Link) | Game history | {`/league/${league.id}?view=history`} | Destination, active state, Back |
| [239](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/page.tsx#L239) | Navigate (Link) | {isAdmin ? "Manage season" : "Players & locations"} | {`/league/${league.id}?view=manage`} | Destination, active state, Back |
| [337](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/page.tsx#L337) | Navigate (Link) | {round.name.slice(0, 3)} {count} {count === 1 ? "game" : "games"} | {`/league/${league.id}?view=history&round=${round.id}`} | Destination, active state, Back |
| [382](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/page.tsx#L382) | Field (select) | Round | round | Visible label, default, validation |
| [388](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/page.tsx#L388) | Choice (option) | All rounds |  | Visible label, default, validation |
| [390](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/page.tsx#L390) | Choice (option) | {round.name} | {round.id} | Visible label, default, validation |
| [396](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/page.tsx#L396) | Action (button) | View history |  | Name, enabled state, result, focus |
| [505](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/page.tsx#L505) | Action (button) | Add |  | Name, enabled state, result, focus |
| [551](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/page.tsx#L551) | Action (button) | Remove |  | Name, enabled state, result, focus |
| [577](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/page.tsx#L577) | Action (button) | Add |  | Name, enabled state, result, focus |

## app/league/[leagueId]/stats/page.tsx

Possible routes: /league/[leagueId]/stats

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [180](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/stats/page.tsx#L180) | Field (select) | Overall league {league.members.map((member) =&gt; ( {member.user.displayName} ))} | player | Visible label, default, validation |
| [185](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/stats/page.tsx#L185) | Choice (option) | Overall league |  | Visible label, default, validation |
| [187](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/stats/page.tsx#L187) | Choice (option) | {member.user.displayName} | {member.id} | Visible label, default, validation |
| [195](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/stats/page.tsx#L195) | Field (select) | Whole season {Array.from({ length: 12 }, (_, i) =&gt; ( {new Intl.DateTimeFormat("en-US", { month:  | month | Visible label, default, validation |
| [200](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/stats/page.tsx#L200) | Choice (option) | Whole season |  | Visible label, default, validation |
| [202](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/stats/page.tsx#L202) | Choice (option) | {new Intl.DateTimeFormat("en-US", { month: "long" }).format( new Date(league.year, i, 1), )} | {i + 1} | Visible label, default, validation |
| [210](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/stats/page.tsx#L210) | Action (button) | View |  | Name, enabled state, result, focus |
| [225](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/[leagueId]/stats/page.tsx#L225) | Navigate (a) | {label} | {viewHref(value)} | Destination, active state, Back |

## app/league/page.tsx

Possible routes: /league

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [78](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/page.tsx#L78) | Navigate (Link) | {league.year} · {league.status.toLowerCase()} {league.name} {league._count.members} players · {l | {`/league/${league.id}`} | Destination, active state, Back |
| [104](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/page.tsx#L104) | Disclosure (summary) | Create a yearly league |  | Expanded state, keyboard, focus |
| [115](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/page.tsx#L115) | Field (input) | League name | name | Visible label, default, validation |
| [124](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/page.tsx#L124) | Field (input) | Year | year | Visible label, default, validation |
| [136](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/page.tsx#L136) | Field (input) | Win points | winPoints | Visible label, default, validation |
| [147](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/page.tsx#L147) | Field (input) | Draw | drawPoints | Visible label, default, validation |
| [157](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/page.tsx#L157) | Field (input) | Loss | lossPoints | Visible label, default, validation |
| [169](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/page.tsx#L169) | Field (textarea) | Description | description | Visible label, default, validation |
| [205](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/app/league/page.tsx#L205) | Action (button) | Create Commander league |  | Name, enabled state, result, focus |

## components/CardHandoffDialog.tsx

Possible routes: /card-hunt, /imports/scan, /inventory, /public/inventory/[username], /public/inventory, /public/wishlist/[username]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [217](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHandoffDialog.tsx#L217) | Action (button) | Close | {onClose} | Name, enabled state, result, focus |
| [230](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHandoffDialog.tsx#L230) | Navigate (a) | Open Card Hunt to check it. | /card-hunt | Destination, active state, Back |
| [246](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHandoffDialog.tsx#L246) | Action (form) | {pending ? ( Verify the previous confirmation: {pending.input.quantity} ×{" "} {pending.cardName | {(e) =&gt; { e.preventDefault(); void submit(); }} | Name, enabled state, result, focus |
| [264](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHandoffDialog.tsx#L264) | Field (select) | {options.lots.map((l) =&gt; ( {l.location} {l.section ? " / " + l.section : ""} · {l.finish} ·{" "} | {(e) =&gt; { setSource(e.target.value); setQuantity(1); }} | Visible label, default, validation |
| [274](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHandoffDialog.tsx#L274) | Choice (option) | {l.location} {l.section ? " / " + l.section : ""} · {l.finish} · {" "} {l.condition} · {l.langua | {l.id} | Visible label, default, validation |
| [301](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHandoffDialog.tsx#L301) | Field (input) | Copies setQuantity(Number(e.target.value))} className={filterInputClass + " mt-1 w-full"} disabl | {(e) =&gt; setQuantity(Number(e.target.value))} | Visible label, default, validation |
| [314](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHandoffDialog.tsx#L314) | Field (select) | Given away Traded away | {(e) =&gt; setKind(e.target.value as typeof kind)} | Visible label, default, validation |
| [320](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHandoffDialog.tsx#L320) | Choice (option) | Given away | GIFT | Visible label, default, validation |
| [321](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHandoffDialog.tsx#L321) | Choice (option) | Traded away | TRADE | Visible label, default, validation |
| [328](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHandoffDialog.tsx#L328) | Field (input) | setType("EXTERNAL")} disabled={disabled} /&gt; Outside Archive | {() =&gt; setType("EXTERNAL")} | Visible label, default, validation |
| [338](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHandoffDialog.tsx#L338) | Field (input) | setType("ARCHIVE")} disabled={disabled} /&gt; Archive user | {() =&gt; setType("ARCHIVE")} | Visible label, default, validation |
| [350](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHandoffDialog.tsx#L350) | Field (input) | Recipient name setName(e.target.value)} className={filterInputClass + " mt-1 w-full"} disabled={ | {(e) =&gt; setName(e.target.value)} | Visible label, default, validation |
| [362](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHandoffDialog.tsx#L362) | Choice (option) | {n} | {n} | Visible label, default, validation |
| [369](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHandoffDialog.tsx#L369) | Field (select) | Choose a person {options.recipients.map((p) =&gt; ( {p.displayName} ))} | {(e) =&gt; setPlayer(e.target.value)} | Visible label, default, validation |
| [376](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHandoffDialog.tsx#L376) | Choice (option) | Choose a person |  | Visible label, default, validation |
| [378](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHandoffDialog.tsx#L378) | Choice (option) | {p.displayName} | {p.id} | Visible label, default, validation |
| [394](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHandoffDialog.tsx#L394) | Submit (button) | {busy ? "Confirming…" : pending ? "Retry same confirmation" : `Confirm ${kind === "TRADE" ? "tra |  | Verb, pending, receipt, retry |
| [410](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/CardHandoffDialog.tsx#L410) | Navigate (a) | Handoff history | /inventory/handoffs | Destination, active state, Back |

## components/DeckActionPanels.tsx

Possible routes: /decks/[deckId]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [104](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckActionPanels.tsx#L104) | Action (button) | Add card | {() =&gt; setActivePanel("add-card")} | Name, enabled state, result, focus |
| [112](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckActionPanels.tsx#L112) | Navigate (a) | Paste decklist | {pasteDecklistHref} | Destination, active state, Back |
| [116](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckActionPanels.tsx#L116) | Action (button) | Paste decklist | {() =&gt; setActivePanel("paste-decklist")} | Name, enabled state, result, focus |
| [124](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckActionPanels.tsx#L124) | Action (button) | Deck options | {() =&gt; setActivePanel("settings")} | Name, enabled state, result, focus |
| [145](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckActionPanels.tsx#L145) | Navigate (a) | {action.label} | {action.href} | Destination, active state, Back |
| [153](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckActionPanels.tsx#L153) | Action (button) | {action.label} | {() =&gt; setActivePanel(action.id)} | Name, enabled state, result, focus |

## components/DeckBannerEditor.tsx

Possible routes: /decks/[deckId]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [75](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckBannerEditor.tsx#L75) | Action (div) | Drag to reposition the deck banner image |  | Name, enabled state, result, focus |
| [116](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckBannerEditor.tsx#L116) | Field (input) | Zoom setZoom(Number(event.target.value))} className="mt-2 w-full accent-cyan-500" /&gt; | {(event) =&gt; setZoom(Number(event.target.value))} | Visible label, default, validation |
| [125](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckBannerEditor.tsx#L125) | Action (button) | Reset banner | {() =&gt; { setPositionX(50); setPositionY(50); setZoom(100); }} | Show scope and consequence, cancel safely |

## components/DeckBulkActions.tsx

Possible routes: Shared, indirect or currently unreferenced

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [122](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckBulkActions.tsx#L122) | Action (button) | Select all deck entries | {() =&gt; setSelectedIds(rows.map((row) =&gt; row.id))} | Name, enabled state, result, focus |
| [129](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckBulkActions.tsx#L129) | Action (button) | Select all missing/unowned rows | {() =&gt; setSelectedIds(missingIds)} | Name, enabled state, result, focus |
| [136](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckBulkActions.tsx#L136) | Action (button) | Select exact-not-owned but other-owned | {() =&gt; setSelectedIds(otherOwnedIds)} | Name, enabled state, result, focus |
| [143](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckBulkActions.tsx#L143) | Action (button) | Clear selection | {() =&gt; setSelectedIds([])} | Name, enabled state, result, focus |
| [157](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckBulkActions.tsx#L157) | Field (input) | setSelected((current) =&gt; { const next = new Set(current); if (event.target.checked) next.add(row | {(event) =&gt; setSelected((current) =&gt; { const next = new Set(current); if (event.target.checked) | Visible label, default, validation |
| [181](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckBulkActions.tsx#L181) | Action (button) | Switch selected to owned printings | {() =&gt; loadPreview("owned", [...selected])} | Name, enabled state, result, focus |
| [189](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckBulkActions.tsx#L189) | Action (button) | Switch selected to cheapest printings | {() =&gt; loadPreview("cheapest", [...selected])} | Name, enabled state, result, focus |
| [197](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckBulkActions.tsx#L197) | Action (button) | Switch missing to owned printings | {() =&gt; loadPreview("owned", otherOwnedIds)} | Name, enabled state, result, focus |
| [205](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckBulkActions.tsx#L205) | Action (button) | Switch missing to cheapest printings | {() =&gt; loadPreview("cheapest", missingIds)} | Name, enabled state, result, focus |
| [238](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckBulkActions.tsx#L238) | Field (input) | setIncluded((current) =&gt; { const next = new Set(current); if (event.target.checked) next.add(row | {(event) =&gt; setIncluded((current) =&gt; { const next = new Set(current); if (event.target.checked) | Visible label, default, validation |
| [292](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckBulkActions.tsx#L292) | Action (button) | Apply changes | {applyPreview} | Name, enabled state, result, focus |
| [304](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckBulkActions.tsx#L304) | Action (button) | Cancel preview | {() =&gt; setPreview(null)} | Name, enabled state, result, focus |

## components/DeckCardPicker.tsx

Possible routes: /decks/[deckId]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [87](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L87) | Field (input) | Card name or Scryfall query, e.g. command tower set:c20 | {(event) =&gt; { const next = event.target.value; setQuery(next); setSelected(null); setCommitImme | Visible label, default, validation |
| [103](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L103) | Field (input) | { setIncludeScryfall(event.target.checked); setSelected(null); setCommitImmediately(false); setR | {(event) =&gt; { setIncludeScryfall(event.target.checked); setSelected(null); setCommitImmediately | Visible label, default, validation |
| [128](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L128) | Action (button) | {result.imageUri ? ( ) : ( )} {result.name} {result.typeLine} {result.setName} · #{result.collec | {() =&gt; { setSelected(result); setCommitImmediately(false); }} | Name, enabled state, result, focus |
| [191](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L191) | Field (select) | {sections.map((section) =&gt; ( {deckSectionLabel(section)} ))} | section | Visible label, default, validation |
| [197](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L197) | Choice (option) | {deckSectionLabel(section)} | {section} | Visible label, default, validation |
| [205](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L205) | Field (input) | Quantity | quantity | Visible label, default, validation |
| [218](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L218) | Field (input) | { setCommitImmediately(event.target.checked); if (event.target.checked) setAddInventoryCopy(fals | {(event) =&gt; { setCommitImmediately(event.target.checked); if (event.target.checked) setAddInven | Visible label, default, validation |
| [248](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L248) | Field (select) | {selectedAvailableLocations.map((location) =&gt; ( {location.locationName} · {location.quantity} av | inventoryItemId | Visible label, default, validation |
| [255](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L255) | Choice (option) | {location.locationName} · {location.quantity} available | {location.inventoryItemId} | Visible label, default, validation |
| [270](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L270) | Field (input) | { setAddInventoryCopy(event.target.checked); if (event.target.checked) setCommitImmediately(fals | {(event) =&gt; { setAddInventoryCopy(event.target.checked); if (event.target.checked) setCommitImm | Visible label, default, validation |
| [300](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L300) | Field (input) | Physical quantity | inventoryQuantity | Visible label, default, validation |
| [310](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L310) | Field (select) | Nonfoil Foil Etched | inventoryFoilStatus | Visible label, default, validation |
| [315](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L315) | Choice (option) | Nonfoil | {FoilStatus.NONFOIL} | Visible label, default, validation |
| [316](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L316) | Choice (option) | Foil | {FoilStatus.FOIL} | Visible label, default, validation |
| [317](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L317) | Choice (option) | Etched | {FoilStatus.ETCHED} | Visible label, default, validation |
| [322](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L322) | Field (input) | Condition | inventoryCondition | Visible label, default, validation |
| [330](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L330) | Field (input) | Language | inventoryLanguage | Visible label, default, validation |
| [338](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L338) | Field (select) | {locations.map((location) =&gt; ( {location.name} ))} | inventoryLocationId | Visible label, default, validation |
| [345](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L345) | Choice (option) | {location.name} | {location.id} | Visible label, default, validation |
| [352](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L352) | Field (input) | setCommitNewInventoryCopy(event.target.checked) } /&gt; Commit the new copy to this deck immediatel | {(event) =&gt; setCommitNewInventoryCopy(event.target.checked) } | Visible label, default, validation |
| [367](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L367) | Field (input) | Notes | notes | Visible label, default, validation |
| [369](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckCardPicker.tsx#L369) | Submit (SubmitButton) | Add selected printing |  | Verb, pending, receipt, retry |

## components/DeckListEditor.tsx

Possible routes: /decks/[deckId]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [222](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L222) | Action (button) | {currentLabel} | {() =&gt; setShowBack((value) =&gt; !value)} | Name, enabled state, result, focus |
| [824](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L824) | Action (form) | Filter deck cards | {(event) =&gt; event.preventDefault()} | Name, enabled state, result, focus |
| [831](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L831) | Field (input) | Card name… | {(event) =&gt; setCardFilter("cardQ", event.target.value)} | Visible label, default, validation |
| [842](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L842) | Field (select) | All sections {sections.map((section) =&gt; ( {deckSectionLabel(section)} ))} | {(event) =&gt; setCardFilter("cardSection", event.target.value) } | Visible label, default, validation |
| [849](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L849) | Choice (option) | All sections |  | Visible label, default, validation |
| [851](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L851) | Choice (option) | {deckSectionLabel(section)} | {section} | Visible label, default, validation |
| [859](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L859) | Field (select) | All types {deckCardTypes.map((type) =&gt; ( {type} ))} | {(event) =&gt; setCardFilter("cardType", event.target.value)} | Visible label, default, validation |
| [864](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L864) | Choice (option) | All types |  | Visible label, default, validation |
| [866](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L866) | Choice (option) | {type} | {type} | Visible label, default, validation |
| [877](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L877) | Field (select) | All entries {showPrivateInventory ? ( &lt;&gt; Missing copies Enough exact copies Other printings owne | {(event) =&gt; setCardFilter("cardStatus", event.target.value) } | Visible label, default, validation |
| [884](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L884) | Choice (option) | All entries | all | Visible label, default, validation |
| [887](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L887) | Choice (option) | Missing copies | missing | Visible label, default, validation |
| [888](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L888) | Choice (option) | Enough exact copies | exact | Visible label, default, validation |
| [889](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L889) | Choice (option) | Other printings owned | other | Visible label, default, validation |
| [890](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L890) | Choice (option) | Committed copies | committed | Visible label, default, validation |
| [895](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L895) | Choice (option) | Exact printing in pool | pool-exact | Visible label, default, validation |
| [896](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L896) | Choice (option) | Other printing in pool | pool-other | Visible label, default, validation |
| [897](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L897) | Choice (option) | Outside pool | pool-outside | Visible label, default, validation |
| [904](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L904) | Action (button) | Clear card filters | {clearCardFilters} | Name, enabled state, result, focus |
| [939](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L939) | Action (button) | Show all {outsidePoolRows.length} outside-pool entries | {() =&gt; changeBrowse((params) =&gt; { for (const key of ["cardQ", "cardSection", "cardType"]) param | Name, enabled state, result, focus |
| [963](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L963) | Action (button) | Selection {selectedRows.length ? ` (${selectedRows.length})` : " & printing tools"} | {() =&gt; setSelectionOpen(true)} | Name, enabled state, result, focus |
| [986](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L986) | Action (button) | Select all in current view | {() =&gt; selectIds(currentGroupRows.map((row) =&gt; row.id)) } | Name, enabled state, result, focus |
| [995](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L995) | Action (button) | Select all missing | {() =&gt; selectIds(missingIds)} | Name, enabled state, result, focus |
| [1002](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1002) | Action (button) | Select all unowned exact printings | {() =&gt; selectIds(unownedExactIds)} | Name, enabled state, result, focus |
| [1009](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1009) | Action (button) | Clear selection | {() =&gt; selectIds([])} | Name, enabled state, result, focus |
| [1021](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1021) | Action (LocationSearchSelect) |  | {setReturnDestinationId} | Name, enabled state, result, focus |
| [1030](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1030) | Action (button) | Preview missing to owned | {() =&gt; loadPreview("owned", otherOwnedIds)} | Name, enabled state, result, focus |
| [1041](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1041) | Action (button) | Preview missing to cheapest | {() =&gt; loadPreview("cheapest", missingIds)} | Name, enabled state, result, focus |
| [1063](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1063) | Action (button) | Switch selected to owned printings | {() =&gt; loadPreview("owned", [...selected])} | Name, enabled state, result, focus |
| [1074](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1074) | Action (button) | Switch selected to cheapest printings | {() =&gt; loadPreview("cheapest", [...selected]) } | Name, enabled state, result, focus |
| [1087](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1087) | Field (select) | Move selected to section | {(event) =&gt; setMoveSection(event.target.value as DeckSection) } | Visible label, default, validation |
| [1096](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1096) | Choice (option) | {deckSectionLabel(section)} | {section} | Visible label, default, validation |
| [1101](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1101) | Action (button) | Return selected committed cards | {returnSelectedCommitted} | Name, enabled state, result, focus |
| [1116](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1116) | Action (button) | Move selected | {bulkMove} | Name, enabled state, result, focus |
| [1124](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1124) | Action (button) | Remove selected | {bulkRemove} | Name, enabled state, result, focus |
| [1147](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1147) | Field (select) | {viewModes.map((mode) =&gt; ( {mode.label} ))} | {(event) =&gt; setViewMode(event.target.value as DeckViewMode) } | Visible label, default, validation |
| [1155](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1155) | Choice (option) | {mode.label} | {mode.value} | Visible label, default, validation |
| [1163](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1163) | Field (select) | {groupModes.map((mode) =&gt; ( {mode.label} ))} | {(event) =&gt; setGroupMode(event.target.value as DeckGroupMode) } | Visible label, default, validation |
| [1171](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1171) | Choice (option) | {mode.label} | {mode.value} | Visible label, default, validation |
| [1179](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1179) | Field (select) | {sortModes.map((mode) =&gt; ( {mode.label} ))} | {(event) =&gt; setSortMode(event.target.value as DeckSortMode) } | Visible label, default, validation |
| [1187](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1187) | Choice (option) | {mode.label} | {mode.value} | Visible label, default, validation |
| [1291](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1291) | Action (button) | Clear card filters | {clearCardFilters} | Name, enabled state, result, focus |
| [1459](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1459) | Field (input) | {`Select ${row.cardName}`} | {(event) =&gt; props.toggleSelected(row.id, event.target.checked) } | Visible label, default, validation |
| [1473](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1473) | Action (button) | {row.cardName} | {() =&gt; props.setExpanded(row.id)} | Name, enabled state, result, focus |
| [1500](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1500) | Action (button) | {`Open details for ${row.cardName}`} | {() =&gt; props.setExpanded(row.id)} | Name, enabled state, result, focus |
| [1595](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1595) | Field (input) | {`Select ${row.cardName}`} | {(event) =&gt; props.toggleSelected(row.id, event.target.checked) } | Visible label, default, validation |
| [1609](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1609) | Action (button) | {row.cardName} | {() =&gt; props.setExpanded(row.id)} | Name, enabled state, result, focus |
| [1678](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1678) | Field (input) | {`Select ${row.cardName}`} | {(event) =&gt; props.toggleSelected(row.id, event.target.checked) } | Visible label, default, validation |
| [1688](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1688) | Action (button) | {row.quantity} {row.cardName} {row.card?.setCode.toUpperCase() ?? "—"} ·{" "} {priceLabel(row.ca | {() =&gt; props.setExpanded(expanded ? null : row.id)} | Name, enabled state, result, focus |
| [1750](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1750) | Action (button) | { expanded ? "Deck entry details open" : "Open deck entry details" } | {toggleExpanded} | Name, enabled state, result, focus |
| [1856](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1856) | Action (button) | {tab.label} | {() =&gt; { if (tab.id !== activeTab && canDiscard()) setActiveTab(tab.id); }} | Name, enabled state, result, focus |
| [1957](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1957) | Action (button) | Use owned printing | {() =&gt; previewOwned(row.id)} | Name, enabled state, result, focus |
| [1967](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1967) | Action (button) | Use cheapest printing | {() =&gt; previewCheapest(row.id)} | Name, enabled state, result, focus |
| [1989](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1989) | Field (input) | Quantity | quantity | Visible label, default, validation |
| [1999](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L1999) | Field (select) | {sections.map((section) =&gt; ( {deckSectionLabel(section)} ))} | section | Visible label, default, validation |
| [2005](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2005) | Choice (option) | {deckSectionLabel(section)} | {section} | Visible label, default, validation |
| [2013](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2013) | Field (textarea) | Notes | notes | Visible label, default, validation |
| [2029](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2029) | Field (select) | Move to Maybeboard and return committed copies Move to Maybeboard but keep copies physically in  | maybeboardCommittedMode | Visible label, default, validation |
| [2034](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2034) | Choice (option) | Move to Maybeboard and return committed copies | return | Visible label, default, validation |
| [2037](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2037) | Choice (option) | Move to Maybeboard but keep copies physically in deck | keep | Visible label, default, validation |
| [2052](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2052) | Submit (SubmitButton) | Save quantity, section, notes |  | Verb, pending, receipt, retry |
| [2094](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2094) | Submit (SubmitButton) | Remove |  | Verb, pending, receipt, retry |
| [2177](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2177) | Field (select) | {options.map((option) =&gt; ( {deckCommitSourceLabel(option)} — {option.cardName} —{" "} {option.se | {(event) =&gt; setSelectedInventoryItemId(event.target.value) } | Visible label, default, validation |
| [2186](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2186) | Choice (option) | {deckCommitSourceLabel(option)} — {option.cardName} — {" "} {option.setCode.toUpperCase()} # {op | {option.inventoryItemId} | Visible label, default, validation |
| [2200](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2200) | Field (input) | Quantity | quantity | Visible label, default, validation |
| [2210](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2210) | Submit (SubmitButton) | Commit to deck |  | Verb, pending, receipt, retry |
| [2283](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2283) | Field (input) | Quantity | quantity | Visible label, default, validation |
| [2294](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2294) | Field (select) | Nonfoil Foil Etched | foilStatus | Visible label, default, validation |
| [2299](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2299) | Choice (option) | Nonfoil | {FoilStatus.NONFOIL} | Visible label, default, validation |
| [2300](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2300) | Choice (option) | Foil | {FoilStatus.FOIL} | Visible label, default, validation |
| [2301](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2301) | Choice (option) | Etched | {FoilStatus.ETCHED} | Visible label, default, validation |
| [2306](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2306) | Field (input) | Condition | condition | Visible label, default, validation |
| [2314](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2314) | Field (input) | Language | language | Visible label, default, validation |
| [2325](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2325) | Submit (SubmitButton) | Add and commit real copy |  | Verb, pending, receipt, retry |
| [2381](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2381) | Field (select) | {options.map((option) =&gt; ( {option.locationName} — {option.cardName} —{" "} {option.setCode.toUp | {(event) =&gt; setSelectedInventoryItemId(event.target.value)} | Visible label, default, validation |
| [2388](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2388) | Choice (option) | {option.locationName} — {option.cardName} — {" "} {option.setCode.toUpperCase()} # {option.colle | {option.inventoryItemId} | Visible label, default, validation |
| [2408](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2408) | Field (input) | Quantity | quantity | Visible label, default, validation |
| [2418](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2418) | Submit (SubmitButton) | Return to inventory |  | Verb, pending, receipt, retry |
| [2477](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2477) | Action (button) | Change to selected printing | {changePrinting} | Name, enabled state, result, focus |
| [2535](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2535) | Field (input) | setIncluded((current) =&gt; { const next = new Set(current); if (event.target.checked) next.add(row | {(event) =&gt; setIncluded((current) =&gt; { const next = new Set(current); if (event.target.checked) | Visible label, default, validation |
| [2597](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2597) | Action (button) | Apply selected changes | {applyPreview} | Name, enabled state, result, focus |
| [2610](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2610) | Action (button) | Cancel preview | {cancel} | Name, enabled state, result, focus |
| [2675](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2675) | Action (button) | Cancel | {cancel} | Name, enabled state, result, focus |
| [2735](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckListEditor.tsx#L2735) | Submit (SubmitButton) | Apply commit preview |  | Verb, pending, receipt, retry |

## components/DeckPrintingChooser.tsx

Possible routes: /decks/[deckId]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [103](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckPrintingChooser.tsx#L103) | Action (button) | {loading ? "Finding printings…" : "Find printings"} | {search} | Name, enabled state, result, focus |
| [118](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckPrintingChooser.tsx#L118) | Field (select) | All sets ({setOptions.length}) {setOptions.map((set) =&gt; ( {set.name} ({set.code.toUpperCase()})  | {(event) =&gt; changeSet(event.target.value)} | Visible label, default, validation |
| [123](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckPrintingChooser.tsx#L123) | Choice (option) | All sets ( {setOptions.length} ) |  | Visible label, default, validation |
| [125](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckPrintingChooser.tsx#L125) | Choice (option) | {set.name} ( {set.code.toUpperCase()} ) | {set.code} | Visible label, default, validation |
| [134](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckPrintingChooser.tsx#L134) | Action (button) | {result.name} {result.typeLine} · {result.setName} ·{" "} {result.setCode.toUpperCase()} #{resul | {() =&gt; onSelect(result)} | Name, enabled state, result, focus |

## components/DeckToolLink.tsx

Possible routes: /card-hunt, /decks/[deckId]/analysis, /decks/[deckId]/hands, /decks/[deckId], /decks/[deckId]/playtest

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [21](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckToolLink.tsx#L21) | Navigate (Link) | {children} | {deckToolContextHref(href, params)} | Destination, active state, Back |

## components/DeckToolsNav.tsx

Possible routes: /card-hunt, /decks/[deckId]/analysis, /decks/[deckId]/hands, /decks/[deckId], /decks/[deckId]/playtest

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [40](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckToolsNav.tsx#L40) | Navigate (DeckToolLink) | {tool.label} | {deckToolHref(deckId, tool.id)} | Destination, active state, Back |
| [66](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckToolsNav.tsx#L66) | Navigate (Link) | Card Hunt | {`/card-hunt?${new URLSearchParams({ deckId, from: active })}`} | Destination, active state, Back |

## components/DeckWorkspace.tsx

Possible routes: /decks, /public/decks

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [141](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L141) | Action (button) | {`Remove ${tag}`} | {() =&gt; setSelected((current) =&gt; current.filter((candidate) =&gt; candidate !== tag), ) } | Name, enabled state, result, focus |
| [155](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L155) | Field (input) | {selected.length ? "Add another tag" : "Add tags"} | {(event) =&gt; setQuery(event.target.value)} | Visible label, default, validation |
| [166](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L166) | Action (button) | {tag.name} {tag.count} | {() =&gt; addTag(tag.name)} | Name, enabled state, result, focus |
| [200](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L200) | Action (button) | {children} {active ? (direction === "asc" ? "↑" : "↓") : "↕"} | {() =&gt; onSort(field)} | Name, enabled state, result, focus |
| [259](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L259) | Action (button) | × Clear {label.toLowerCase()} | {() =&gt; onChange([], [])} | Name, enabled state, result, focus |
| [276](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L276) | Action (button) | {isExcluded ? ( Not ) : null} {option.label} {option.count !== undefined ? ( {option.count} ) :  | {() =&gt; cycle(option.id)} | Name, enabled state, result, focus |
| [564](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L564) | Action (div) | {organizationUnlocked ? ( ⠿ ) : null} setFolderFilter(folder.id)} className="min-w-0 flex-1 trun |  | Name, enabled state, result, focus |
| [594](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L594) | Action (button) | {folder.path} | {() =&gt; setFolderFilter(folder.id)} | Name, enabled state, result, focus |
| [652](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L652) | Field (input) | Search decks, folders, formats, or tags | {(event) =&gt; setSearch(event.target.value)} | Visible label, default, validation |
| [667](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L667) | Action (button) | Clear all | {() =&gt; { setSearch(""); setIncludedTagIds([]); setExcludedTagIds([]); setIncludedBrackets([]);  | Show scope and consequence, cancel safely |
| [683](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L683) | Action (button) | Create deck | {() =&gt; setCreateDeckOpen(true)} | Name, enabled state, result, focus |
| [695](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L695) | Action (button) | Table | {() =&gt; chooseView("table")} | Name, enabled state, result, focus |
| [708](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L708) | Action (button) | Cards | {() =&gt; chooseView("cards")} | Name, enabled state, result, focus |
| [725](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L725) | Action (MultiStateFilterCloud) | ({ id: tag.id, label: tag.name, count: tag.count, }))} included={includedTagIds} excluded={exclu | {(included, excluded) =&gt; { setIncludedTagIds(included); setExcludedTagIds(excluded); }} | Name, enabled state, result, focus |
| [740](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L740) | Action (MultiStateFilterCloud) | ({ id: tag.id, label: tag.name, count: tag.count, }))} included={includedTagIds} excluded={exclu | {(included, excluded) =&gt; { setIncludedBrackets(included); setExcludedBrackets(excluded); }} | Name, enabled state, result, focus |
| [768](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L768) | Disclosure (summary) | + New deck |  | Expanded state, keyboard, focus |
| [774](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L774) | Field (input) | Deck name | name | Visible label, default, validation |
| [782](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L782) | Field (select) | {formatOptions.map((option) =&gt; ( {option.label} ))} | format | Visible label, default, validation |
| [788](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L788) | Choice (option) | {option.label} | {option.value} | Visible label, default, validation |
| [796](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L796) | Field (select) | {bracketOptions.map((option) =&gt; ( {option.label} ))} | bracket | Visible label, default, validation |
| [802](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L802) | Choice (option) | {option.label} | {option.value} | Visible label, default, validation |
| [810](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L810) | Field (select) | {visibilityOptions.map((option) =&gt; ( {option.label} ))} | visibility | Visible label, default, validation |
| [816](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L816) | Choice (option) | {option.label} | {option.value} | Visible label, default, validation |
| [824](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L824) | Field (select) | Uncategorized {folders.map((folder) =&gt; ( {folder.path} ))} | folderId | Visible label, default, validation |
| [828](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L828) | Choice (option) | Uncategorized |  | Visible label, default, validation |
| [830](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L830) | Choice (option) | {folder.path} | {folder.id} | Visible label, default, validation |
| [838](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L838) | Field (textarea) | Description | description | Visible label, default, validation |
| [851](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L851) | Submit (SubmitButton) | Create deck |  | Verb, pending, receipt, retry |
| [872](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L872) | Action (button) | {organizationUnlocked ? "🔓 Lock" : "🔒 Unlock"} | {() =&gt; { setOrganizationUnlocked((current) =&gt; !current); setDraggedFolderId(""); setFolderMessa | Name, enabled state, result, focus |
| [891](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L891) | Action (button) | All decks {decks.length} | {() =&gt; setFolderFilter(ALL_FOLDERS)} | Name, enabled state, result, focus |
| [904](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L904) | Action (button) | Uncategorized {deckCountByFolder.get(UNCATEGORIZED) ?? 0} | {() =&gt; setFolderFilter(UNCATEGORIZED)} | Name, enabled state, result, focus |
| [924](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L924) | Action (div) | Drop here to move a folder to the top level |  | Name, enabled state, result, focus |
| [942](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L942) | Field (input) | Folder name | name | Visible label, default, validation |
| [948](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L948) | Field (select) | Top level {folders.map((folder) =&gt; ( Inside {folder.path} ))} | parentId | Visible label, default, validation |
| [953](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L953) | Choice (option) | Top level |  | Visible label, default, validation |
| [955](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L955) | Choice (option) | Inside {folder.path} | {folder.id} | Visible label, default, validation |
| [960](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L960) | Submit (SubmitButton) | Create folder |  | Verb, pending, receipt, retry |
| [972](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L972) | Field (select) | {folders.map((folder) =&gt; ( {folder.path} ))} | {(event) =&gt; setManagedFolderId(event.target.value)} | Visible label, default, validation |
| [978](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L978) | Choice (option) | {folder.path} | {folder.id} | Visible label, default, validation |
| [991](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L991) | Field (input) | Rename | name | Visible label, default, validation |
| [1001](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1001) | Submit (SubmitButton) | Rename |  | Verb, pending, receipt, retry |
| [1014](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1014) | Submit (SubmitButton) | Delete selected folder |  | Show scope and consequence, cancel safely |
| [1061](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1061) | Action (SortButton) | Deck |  | Name, enabled state, result, focus |
| [1072](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1072) | Action (SortButton) | Format |  | Name, enabled state, result, focus |
| [1082](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1082) | Action (SortButton) | Bracket |  | Name, enabled state, result, focus |
| [1093](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1093) | Action (SortButton) | Folder |  | Name, enabled state, result, focus |
| [1103](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1103) | Action (SortButton) | Cards |  | Name, enabled state, result, focus |
| [1113](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1113) | Action (SortButton) | Updated |  | Name, enabled state, result, focus |
| [1132](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1132) | Navigate (Link) | {deck.name} | {`/decks/${deck.id}`} | Destination, active state, Back |
| [1140](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1140) | Action (button) | {tag.name} | {() =&gt; includeTag(tag.id)} | Name, enabled state, result, focus |
| [1165](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1165) | Action (button) | {deck.folderPath} | {() =&gt; setFolderFilter(deck.folderId ?? UNCATEGORIZED) } | Name, enabled state, result, focus |
| [1187](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1187) | Navigate (Link) | Open | {`/decks/${deck.id}`} | Destination, active state, Back |
| [1194](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1194) | Action (button) | Edit | {() =&gt; { setEditError(""); setEditingDeck(deck); }} | Name, enabled state, result, focus |
| [1224](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1224) | Action (button) | Clear filters | {() =&gt; { setSearch(""); setIncludedTagIds([]); setExcludedTagIds([]); setIncludedBrackets([]);  | Name, enabled state, result, focus |
| [1239](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1239) | Action (button) | + New deck | {() =&gt; setCreateDeckOpen(true)} | Name, enabled state, result, focus |
| [1287](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1287) | Navigate (Link) | {deck.name} | {`/decks/${deck.id}`} | Destination, active state, Back |
| [1318](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1318) | Action (button) | {deck.folderPath} | {() =&gt; setFolderFilter(deck.folderId ?? UNCATEGORIZED) } | Name, enabled state, result, focus |
| [1330](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1330) | Action (button) | {tag.name} | {() =&gt; includeTag(tag.id)} | Name, enabled state, result, focus |
| [1390](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1390) | Navigate (Link) | Open deck | {`/decks/${deck.id}`} | Destination, active state, Back |
| [1397](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1397) | Action (button) | Edit | {() =&gt; { setEditError(""); setEditingDeck(deck); }} | Name, enabled state, result, focus |
| [1441](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1441) | Field (input) | Name | name | Visible label, default, validation |
| [1450](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1450) | Field (select) | {formatOptions.map((option) =&gt; ( {option.label} ))} | format | Visible label, default, validation |
| [1456](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1456) | Choice (option) | {option.label} | {option.value} | Visible label, default, validation |
| [1464](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1464) | Field (select) | {bracketOptions.map((option) =&gt; ( {option.label} ))} | bracket | Visible label, default, validation |
| [1470](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1470) | Choice (option) | {option.label} | {option.value} | Visible label, default, validation |
| [1478](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1478) | Field (select) | Uncategorized {folders.map((folder) =&gt; ( {folder.path} ))} | folderId | Visible label, default, validation |
| [1483](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1483) | Choice (option) | Uncategorized |  | Visible label, default, validation |
| [1485](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1485) | Choice (option) | {folder.path} | {folder.id} | Visible label, default, validation |
| [1493](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1493) | Field (select) | {visibilityOptions.map((option) =&gt; ( {option.label} ))} | visibility | Visible label, default, validation |
| [1499](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1499) | Choice (option) | {option.label} | {option.value} | Visible label, default, validation |
| [1516](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1516) | Navigate (Link) | Open full deck settings | {`/decks/${editingDeck.id}`} | Destination, active state, Back |
| [1526](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1526) | Action (button) | Cancel | {closeEditor} | Name, enabled state, result, focus |
| [1534](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspace.tsx#L1534) | Submit (SubmitButton) | Save changes |  | Verb, pending, receipt, retry |

## components/DeckWorkspaceDialog.tsx

Possible routes: /decks/[deckId], /decks, /public/decks

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [46](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspaceDialog.tsx#L46) | Action (dialog) | {title} Close {children} | {(event) =&gt; { if ( closeOnBackdrop && dismissible && backdropPointer.current && event.target == | Name, enabled state, result, focus |
| [96](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/DeckWorkspaceDialog.tsx#L96) | Action (button) | Close | {onClose} | Name, enabled state, result, focus |

## components/ManaCurveAnalysis.tsx

Possible routes: /decks/[deckId]/analysis

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [121](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ManaCurveAnalysis.tsx#L121) | Field (input) | { setIncludeCommanders(event.target.checked); setSelectedBucket(null); }} className="accent-cyan | {(event) =&gt; { setIncludeCommanders(event.target.checked); setSelectedBucket(null); }} | Visible label, default, validation |
| [193](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ManaCurveAnalysis.tsx#L193) | Action (g) | {`${bucket.label} mana: ${bucket.totalQuantity} cards`} | {() =&gt; selectBucket(bucket.key)} | Name, enabled state, result, focus |
| [271](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ManaCurveAnalysis.tsx#L271) | Disclosure (summary) | Accessible curve table |  | Expanded state, keyboard, focus |
| [288](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ManaCurveAnalysis.tsx#L288) | Action (button) | {bucket.label} | {() =&gt; selectBucket(bucket.key)} | Name, enabled state, result, focus |
| [322](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ManaCurveAnalysis.tsx#L322) | Field (select) | {cardViews.map((view) =&gt; ( {view.label} ))} | {(event) =&gt; setCardView(event.target.value as AnalysisCardView) } | Visible label, default, validation |
| [330](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ManaCurveAnalysis.tsx#L330) | Choice (option) | {view.label} | {view.value} | Visible label, default, validation |
| [428](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ManaCurveAnalysis.tsx#L428) | Action (button) | {showBack ? "Show front face" : "Show back face"} | {() =&gt; setShowBack((current) =&gt; !current)} | Name, enabled state, result, focus |
| [567](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ManaCurveAnalysis.tsx#L567) | Action (button) | {`Preview ${curveCard.cardName}`} | {() =&gt; setPreviewId(curveCard.id)} | Name, enabled state, result, focus |

## components/ManaProductionAnalysis.tsx

Possible routes: /decks/[deckId]/analysis

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [108](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ManaProductionAnalysis.tsx#L108) | Action (button) | {presentation.label} {color.warning ? ( Review ) : null} | {() =&gt; setSelectedColor((current) =&gt; current === color.color ? null : color.color, ) } | Name, enabled state, result, focus |
| [217](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/ManaProductionAnalysis.tsx#L217) | Disclosure (summary) | How this comparison works |  | Expanded state, keyboard, focus |

## components/PlaytestAdvancedControls.tsx

Possible routes: /decks/[deckId]/playtest

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [44](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L44) | Field (input) | Player name dispatch({ type: "UPDATE_OPPONENT", id: opponent.id, name: event.target.value, }) }  | {(event) =&gt; dispatch({ type: "UPDATE_OPPONENT", id: opponent.id, name: event.target.value, }) } | Visible label, default, validation |
| [60](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L60) | Field (input) | Player life dispatch({ type: "UPDATE_OPPONENT", id: opponent.id, life: Number(event.target.value | {(event) =&gt; dispatch({ type: "UPDATE_OPPONENT", id: opponent.id, life: Number(event.target.valu | Visible label, default, validation |
| [76](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L76) | Action (button) | {`${delta &lt; 0 ? "Lose" : "Gain"} life for ${opponent.name}`} | {() =&gt; dispatch({ type: "UPDATE_OPPONENT", id: opponent.id, life: opponent.life + delta, }) } | Name, enabled state, result, focus |
| [93](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L93) | Action (form) | Commander damage source setSource(event.target.value)} placeholder="Commander name" /&gt; Add damag | {(event) =&gt; { event.preventDefault(); dispatch({ type: "COMMANDER_DAMAGE", id: opponent.id, sou | Name, enabled state, result, focus |
| [107](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L107) | Field (input) | Commander name | {(event) =&gt; setSource(event.target.value)} | Visible label, default, validation |
| [115](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L115) | Submit (button) | Add damage |  | Verb, pending, receipt, retry |
| [124](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L124) | Action (button) | {`Remove damage from ${name}`} | {() =&gt; dispatch({ type: "COMMANDER_DAMAGE", id: opponent.id, source: name, delta: -1, }) } | Name, enabled state, result, focus |
| [139](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L139) | Action (button) | {`Add damage from ${name}`} | {() =&gt; dispatch({ type: "COMMANDER_DAMAGE", id: opponent.id, source: name, delta: 1, }) } | Name, enabled state, result, focus |
| [156](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L156) | Action (button) | Remove player panel | {() =&gt; dispatch({ type: "REMOVE_OPPONENT", id: opponent.id })} | Name, enabled state, result, focus |
| [212](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L212) | Field (select) | Grid Group labels Free positioning | {(event) =&gt; setLayout(event.target.value)} | Visible label, default, validation |
| [217](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L217) | Choice (option) | Grid | grid | Visible label, default, validation |
| [218](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L218) | Choice (option) | Group labels | grouped | Visible label, default, validation |
| [219](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L219) | Choice (option) | Free positioning | free | Visible label, default, validation |
| [224](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L224) | Field (input) | Card size | {(event) =&gt; setScale(Number(event.target.value))} | Visible label, default, validation |
| [251](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L251) | Field (select) | Move selected cards to | {(event) =&gt; setDestination(event.target.value as PlaytestZone) } | Visible label, default, validation |
| [260](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L260) | Choice (option) | {labels[zone]} | {zone} | Visible label, default, validation |
| [265](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L265) | Action (button) | Move selected | {() =&gt; { dispatch({ type: "MOVE_CARDS", cardIds: validSelected, to: destination, }); clearSelec | Name, enabled state, result, focus |
| [280](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L280) | Action (button) | Shuffle selected into library | {() =&gt; { dispatch({ type: "SHUFFLE_SELECTED", cardIds: validSelected }); clearSelection(); }} | Name, enabled state, result, focus |
| [291](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L291) | Action (button) | Clear selection | {clearSelection} | Name, enabled state, result, focus |
| [302](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L302) | Disclosure (summary) | Tokens, library and random tools |  | Expanded state, keyboard, focus |
| [306](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L306) | Action (form) | Token name setToken(event.target.value)} className={input} placeholder="e.g. 1/1 Soldier" /&gt; = 1 | {(event) =&gt; { event.preventDefault(); dispatch({ type: "CREATE_TOKEN", name: token }); setToken | Name, enabled state, result, focus |
| [316](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L316) | Field (input) | e.g. 1/1 Soldier | {(event) =&gt; setToken(event.target.value)} | Visible label, default, validation |
| [324](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L324) | Submit (button) | Create token |  | Verb, pending, receipt, retry |
| [339](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L339) | Action (button) | Flip coin | {() =&gt; dispatch({ type: "RANDOM", sides: 2 })} | Name, enabled state, result, focus |
| [348](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L348) | Field (input) | Die sides setSides(Number(event.target.value))} /&gt; | {(event) =&gt; setSides(Number(event.target.value))} | Visible label, default, validation |
| [357](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L357) | Action (button) | Roll die | {() =&gt; dispatch({ type: "RANDOM", sides })} | Name, enabled state, result, focus |
| [374](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L374) | Field (input) | Top cards setCount(Number(event.target.value))} /&gt; | {(event) =&gt; setCount(Number(event.target.value))} | Visible label, default, validation |
| [384](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L384) | Action (button) | {tool} | {() =&gt; { setMode(tool); setRevealed( state.zones.library .slice(0, count) .map((card) =&gt; card.i | Name, enabled state, result, focus |
| [422](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L422) | Action (button) | Put {position} | {() =&gt; dispatch({ type: "MOVE_CARD", cardId: card.instanceId, from: "library", to: "library", p | Name, enabled state, result, focus |
| [440](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L440) | Action (button) | Put in graveyard | {() =&gt; dispatch({ type: "MOVE_CARD", cardId: card.instanceId, from: "library", to: "graveyard", | Name, enabled state, result, focus |
| [458](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L458) | Action (button) | Done looking | {() =&gt; setRevealed([])} | Name, enabled state, result, focus |
| [471](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L471) | Disclosure (summary) | Players and commander damage ( {state.opponents.length} ) |  | Expanded state, keyboard, focus |
| [479](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L479) | Action (form) | New player name setPlayer(event.target.value)} className={input} /&gt; = 7} &gt; Add player panel | {(event) =&gt; { event.preventDefault(); dispatch({ type: "ADD_OPPONENT", name: player }); setPlay | Name, enabled state, result, focus |
| [489](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L489) | Field (input) | New player name setPlayer(event.target.value)} className={input} /&gt; | {(event) =&gt; setPlayer(event.target.value)} | Visible label, default, validation |
| [496](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L496) | Submit (button) | Add player panel |  | Verb, pending, receipt, retry |
| [547](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L547) | Action (button) | Close | {close} | Name, enabled state, result, focus |
| [554](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L554) | Field (input) | Group label dispatch({ type: "GROUP_CARD", cardId: card.instanceId, group: event.target.value, } | {(event) =&gt; dispatch({ type: "GROUP_CARD", cardId: card.instanceId, group: event.target.value,  | Visible label, default, validation |
| [572](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L572) | Field (input) | {axis.toUpperCase()} position dispatch({ type: "POSITION_CARD", cardId: card.instanceId, x: card | {(event) =&gt; dispatch({ type: "POSITION_CARD", cardId: card.instanceId, x: card.position?.x ?? 0 | Visible label, default, validation |
| [594](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L594) | Field (input) | Named counter setCounter(event.target.value)} /&gt; | {(event) =&gt; setCounter(event.target.value)} | Visible label, default, validation |
| [603](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L603) | Action (button) | {delta &lt; 0 ? "Remove" : "Add"} named counter | {() =&gt; dispatch({ type: "NAMED_COUNTER", cardId: card.instanceId, name: counter, delta, }) } | Name, enabled state, result, focus |
| [635](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L635) | Action (button) | {stat} {delta &gt; 0 ? "+1" : "−1"} | {() =&gt; dispatch({ type: "MODIFY_PT", cardId: card.instanceId, power: stat === "power" ? delta : | Name, enabled state, result, focus |
| [654](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L654) | Action (button) | Create temporary copy | {() =&gt; dispatch({ type: "COPY_CARD", cardId: card.instanceId }) } | Name, enabled state, result, focus |
| [664](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestAdvancedControls.tsx#L664) | Action (button) | Remove temporary card | {() =&gt; { dispatch({ type: "REMOVE_TEMPORARY", cardId: card.instanceId }); close(); }} | Name, enabled state, result, focus |

## components/PlaytestSandbox.tsx

Possible routes: /decks/[deckId]/playtest

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [123](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L123) | Disclosure (summary) | {`Card actions for ${displayedName(card)}`} |  | Expanded state, keyboard, focus |
| [133](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L133) | Field (select) | {PLAYTEST_ZONES.filter((candidate) =&gt; candidate !== zone).map( (candidate) =&gt; ( {zoneLabels[cand | {(event) =&gt; setDestination(event.target.value as PlaytestZone) } | Visible label, default, validation |
| [142](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L142) | Choice (option) | {zoneLabels[candidate]} | {candidate} | Visible label, default, validation |
| [149](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L149) | Action (button) | Move card | {() =&gt; dispatch({ type: "MOVE_CARD", cardId: card.instanceId, from: zone, to: destination, }) } | Name, enabled state, result, focus |
| [165](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L165) | Action (button) | {card.tapped ? "Untap" : "Tap"} | {() =&gt; dispatch({ type: "SET_TAPPED", cardId: card.instanceId, }) } | Name, enabled state, result, focus |
| [181](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L181) | Action (button) | {`Remove counter from ${displayedName(card)}`} | {() =&gt; dispatch({ type: "ADJUST_COUNTER", cardId: card.instanceId, delta: -1, }) } | Name, enabled state, result, focus |
| [198](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L198) | Action (button) | {`Add counter to ${displayedName(card)}`} | {() =&gt; dispatch({ type: "ADJUST_COUNTER", cardId: card.instanceId, delta: 1, }) } | Name, enabled state, result, focus |
| [216](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L216) | Action (button) | Flip card | {() =&gt; dispatch({ type: "FLIP_CARD", cardId: card.instanceId, zone, }) } | Name, enabled state, result, focus |
| [249](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L249) | Action (article) | {`${displayedName(card)} in ${zoneLabels[zone]}`} |  | Name, enabled state, result, focus |
| [292](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L292) | Field (input) | {`Select ${displayedName(card)}`} | {() =&gt; table.toggle(card.instanceId)} | Visible label, default, validation |
| [352](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L352) | Action (button) | Edit details | {() =&gt; table.edit(card.instanceId)} | Name, enabled state, result, focus |
| [432](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L432) | Action (section) | {zoneLabels[zone]} |  | Name, enabled state, result, focus |
| [621](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L621) | Action (button) | {`${delta &gt; 0 ? "Gain" : "Lose"} ${Math.abs(delta)} life`} | {() =&gt; dispatch({ type: "ADJUST_LIFE", delta })} | Name, enabled state, result, focus |
| [645](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L645) | Action (button) | Draw | {() =&gt; dispatch({ type: "DRAW", count: 1 })} | Name, enabled state, result, focus |
| [656](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L656) | Action (button) | Draw 7 | {() =&gt; dispatch({ type: "DRAW", count: 7 })} | Name, enabled state, result, focus |
| [664](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L664) | Action (button) | Mill | {() =&gt; dispatch({ type: "MILL", count: 1 })} | Name, enabled state, result, focus |
| [672](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L672) | Action (button) | Shuffle | {() =&gt; dispatch({ type: "SHUFFLE_LIBRARY" })} | Name, enabled state, result, focus |
| [680](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L680) | Action (button) | Next turn | {() =&gt; dispatch({ type: "UNTAP_ALL_AND_ADVANCE" })} | Name, enabled state, result, focus |
| [690](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L690) | Action (button) | Undo | {() =&gt; dispatch({ type: "UNDO" })} | Name, enabled state, result, focus |
| [698](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L698) | Action (button) | Redo | {() =&gt; dispatch({ type: "REDO" })} | Name, enabled state, result, focus |
| [714](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L714) | Disclosure (summary) | Restart or reproduce |  | Expanded state, keyboard, focus |
| [720](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L720) | Action (form) | Playtest seed setSeedInput(event.target.value)} className={cn(filterInputClass, "mt-1 w-full tex | {(event) =&gt; { event.preventDefault(); const seed = seedInput.trim() \|\| randomSeed(); setSeedInp | Name, enabled state, result, focus |
| [731](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L731) | Field (input) | Playtest seed setSeedInput(event.target.value)} className={cn(filterInputClass, "mt-1 w-full tex | {(event) =&gt; setSeedInput(event.target.value)} | Visible label, default, validation |
| [739](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L739) | Submit (button) | Restart |  | Verb, pending, receipt, retry |
| [748](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L748) | Action (button) | New shuffle | {() =&gt; { const seed = randomSeed(); setSeedInput(seed); dispatch({ type: "RESTART", entries: ca | Name, enabled state, result, focus |
| [783](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L783) | Action (button) | Clear saved session | {() =&gt; { if ( window.confirm("Clear this saved playtest and start fresh?") ) clearSession(); }} | Name, enabled state, result, focus |
| [796](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L796) | Action (button) | Resume device saving | {() =&gt; { if ( window.confirm( "Replace any existing device save with the current playtest?", )  | Name, enabled state, result, focus |
| [813](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L813) | Action (button) | Export playtest | {() =&gt; { try { const url = URL.createObjectURL( new Blob([serializePlaytest(state, cards)], { t | Name, enabled state, result, focus |
| [839](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L839) | Field (input) | Import playtest file | {async (event) =&gt; { const file = event.target.files?.[0]; event.target.value = ""; if (!file) r | Visible label, default, validation |
| [903](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L903) | Action (section) | Library |  | Name, enabled state, result, focus |
| [949](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L949) | Disclosure (summary) | Search library |  | Expanded state, keyboard, focus |
| [956](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L956) | Field (input) | Search library cards | {(event) =&gt; setSearch(event.target.value)} | Visible label, default, validation |
| [979](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L979) | Action (button) | {zoneLabels[to]} | {() =&gt; dispatch({ type: "SEARCH_LIBRARY", cardId: card.instanceId, to, }) } | Name, enabled state, result, focus |
| [1029](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L1029) | Action (button) | {`Decrease commander tax for ${card.entry.cardName}`} | {() =&gt; dispatch({ type: "ADJUST_COMMANDER_TAX", cardId: card.instanceId, delta: -2, }) } | Name, enabled state, result, focus |
| [1046](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/PlaytestSandbox.tsx#L1046) | Action (button) | {`Increase commander tax for ${card.entry.cardName}`} | {() =&gt; dispatch({ type: "ADJUST_COMMANDER_TAX", cardId: card.instanceId, delta: 2, }) } | Name, enabled state, result, focus |

## components/SampleHands.tsx

Possible routes: /decks/[deckId]/hands

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [94](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SampleHands.tsx#L94) | Action (button) | {showBack ? "Show front face" : "Show back face"} | {() =&gt; setShowBack((current) =&gt; !current)} | Name, enabled state, result, focus |
| [127](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SampleHands.tsx#L127) | Action (button) | {`${selected ? "Remove" : "Select"} ${card.entry.cardName} for mulligan bottom`} | {onToggle} | Name, enabled state, result, focus |
| [276](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SampleHands.tsx#L276) | Action (button) | Mulligan | {takeMulligan} | Name, enabled state, result, focus |
| [284](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SampleHands.tsx#L284) | Action (button) | {requiredBottom ? `Keep and bottom ${requiredBottom}` : "Keep hand"} | {keepCurrentHand} | Name, enabled state, result, focus |
| [301](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SampleHands.tsx#L301) | Action (button) | Draw card | {drawNextCard} | Name, enabled state, result, focus |
| [315](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SampleHands.tsx#L315) | Action (button) | Draw another hand | {() =&gt; deal(randomSeed())} | Name, enabled state, result, focus |
| [354](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SampleHands.tsx#L354) | Disclosure (summary) | Reproduce a hand with a seed |  | Expanded state, keyboard, focus |
| [357](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SampleHands.tsx#L357) | Action (form) | Simulation seed setSeedInput(event.target.value)} className={cn(filterInputClass, "mt-1 w-full p | {(event) =&gt; { event.preventDefault(); deal(seedInput); }} | Name, enabled state, result, focus |
| [366](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SampleHands.tsx#L366) | Field (input) | Simulation seed setSeedInput(event.target.value)} className={cn(filterInputClass, "mt-1 w-full p | {(event) =&gt; setSeedInput(event.target.value)} | Visible label, default, validation |
| [372](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/SampleHands.tsx#L372) | Submit (button) | Deal seeded hand |  | Verb, pending, receipt, retry |

## components/TradeDeckPicker.tsx

Possible routes: /trades

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [10](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDeckPicker.tsx#L10) | Disclosure (summary) | Complete deck list ( {review.cards.length} entries) |  | Expanded state, keyboard, focus |
| [15](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDeckPicker.tsx#L15) | Disclosure (summary) | Committed physical copies ( {review.committedCopies} ) |  | Expanded state, keyboard, focus |
| [81](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDeckPicker.tsx#L81) | Field (input) | {side === "offered" ? "Find your decks" : "Find partner decks"} | {event =&gt; setQuery(event.target.value)} | Visible label, default, validation |
| [83](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDeckPicker.tsx#L83) | Action (button) | Find decks | {() =&gt; search()} | Name, enabled state, result, focus |
| [90](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDeckPicker.tsx#L90) | Action (button) | {`Review ${item.name}`} | {() =&gt; inspect(item.deckId)} | Name, enabled state, result, focus |
| [93](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDeckPicker.tsx#L93) | Action (button) | Load more decks | {() =&gt; search(true)} | Name, enabled state, result, focus |
| [97](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDeckPicker.tsx#L97) | Field (input) | setConfirmed(event.target.checked)} /&gt; I reviewed the complete list and committed copies. | {event =&gt; setConfirmed(event.target.checked)} | Visible label, default, validation |
| [98](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDeckPicker.tsx#L98) | Action (button) | {selected.some(deck =&gt; deck.deckId === review.deckId) ? "Replace reviewed deck" : "Add whole dec | {() =&gt; { onChange([...selected.filter(deck =&gt; deck.deckId !== review.deckId), review]); setRevi | Name, enabled state, result, focus |
| [101](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDeckPicker.tsx#L101) | Action (button) | {`Remove ${deck.name}`} | {() =&gt; onChange(selected.filter(item =&gt; item.deckId !== deck.deckId))} | Name, enabled state, result, focus |
| [103](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDeckPicker.tsx#L103) | Disclosure (summary) | Reviewed contents |  | Expanded state, keyboard, focus |
| [104](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDeckPicker.tsx#L104) | Action (button) | Refresh review | {() =&gt; inspect(deck.deckId)} | Name, enabled state, result, focus |

## components/TradeDeckReceiptFields.tsx

Possible routes: /trades

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [25](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDeckReceiptFields.tsx#L25) | Field (select) | Choose and confirm visibility Private Public | {event =&gt; update(deck.bundleId, { visibility: event.target.value as Choice["visibility"] })} | Visible label, default, validation |
| [27](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDeckReceiptFields.tsx#L27) | Choice (option) | Choose and confirm visibility |  | Visible label, default, validation |
| [28](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDeckReceiptFields.tsx#L28) | Choice (option) | Private | PRIVATE | Visible label, default, validation |
| [28](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDeckReceiptFields.tsx#L28) | Choice (option) | Public | PUBLIC | Visible label, default, validation |
| [32](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDeckReceiptFields.tsx#L32) | Field (select) | No folder {folders.map(folder =&gt; {folder.name} )} | {event =&gt; update(deck.bundleId, { folderId: event.target.value })} | Visible label, default, validation |
| [34](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDeckReceiptFields.tsx#L34) | Choice (option) | No folder |  | Visible label, default, validation |
| [35](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDeckReceiptFields.tsx#L35) | Choice (option) | {folder.name} | {folder.id} | Visible label, default, validation |
| [40](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/TradeDeckReceiptFields.tsx#L40) | Field (input) | update(deck.bundleId, { tagIds: event.target.checked ? [...choice.tagIds, tag.id] : choice.tagId | {event =&gt; update(deck.bundleId, { tagIds: event.target.checked ? [...choice.tagIds, tag.id] : c | Visible label, default, validation |

## components/league/GameEntryForm.tsx

Possible routes: /league/[leagueId]

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [104](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L104) | Field (select) | {rounds.map((round) =&gt; ( {round.name} ))} | {(event) =&gt; { const nextRoundId = event.target.value; setRoundId(nextRoundId); setParticipants( | Visible label, default, validation |
| [125](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L125) | Choice (option) | {round.name} | {round.id} | Visible label, default, validation |
| [133](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L133) | Field (input) | Played on | playedAt | Visible label, default, validation |
| [143](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L143) | Field (input) | Notes | notes | Visible label, default, validation |
| [168](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L168) | Field (select) | Select player {members.map((option) =&gt; ( {option.name} ))} | {(event) =&gt; { const nextMember = memberMap.get(event.target.value); update(participant.key, { m | Visible label, default, validation |
| [184](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L184) | Choice (option) | Select player |  | Visible label, default, validation |
| [186](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L186) | Choice (option) | {option.name} | {option.id} | Visible label, default, validation |
| [193](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L193) | Field (select) | Select deck {(member?.decks \|\| []) .filter((deck) =&gt; deck.roundId === roundId) .map((deck) =&gt; (  | {(event) =&gt; update(participant.key, { deckId: event.target.value }) } | Visible label, default, validation |
| [202](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L202) | Choice (option) | Select deck |  | Visible label, default, validation |
| [206](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L206) | Choice (option) | {deck.name} | {deck.id} | Visible label, default, validation |
| [213](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L213) | Field (select) | Win Loss Draw | {(event) =&gt; update(participant.key, { result: event.target.value as Participant["result"], }) } | Visible label, default, validation |
| [223](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L223) | Choice (option) | Win | WIN | Visible label, default, validation |
| [224](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L224) | Choice (option) | Loss | LOSS | Visible label, default, validation |
| [225](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L225) | Choice (option) | Draw | DRAW | Visible label, default, validation |
| [229](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L229) | Field (input) | update(participant.key, { finishPosition: event.target.value, }) } type="number" min={1} max={pa | {(event) =&gt; update(participant.key, { finishPosition: event.target.value, }) } | Visible label, default, validation |
| [245](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L245) | Action (button) | Remove | {() =&gt; setParticipants((current) =&gt; current.filter( (item) =&gt; item.key !== participant.key, ),  | Name, enabled state, result, focus |
| [268](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L268) | Action (button) | Add player | {() =&gt; { const member = members.find( (item) =&gt; !participants.some((p) =&gt; p.memberId === item.i | Name, enabled state, result, focus |
| [293](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L293) | Action (button) | Mark game drawn | {setDraw} | Name, enabled state, result, focus |
| [300](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L300) | Action (button) | Reset elimination order | {resetPlacements} | Show scope and consequence, cancel safely |
| [307](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/GameEntryForm.tsx#L307) | Submit (button) | Record game and freeze decks |  | Verb, pending, receipt, retry |

## components/league/LeagueNav.tsx

Possible routes: /league/[leagueId]/decks, /league/[leagueId], /league/[leagueId]/stats, /league

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [15](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/LeagueNav.tsx#L15) | Navigate (Link) | Commander League | /league | Destination, active state, Back |
| [20](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/LeagueNav.tsx#L20) | Navigate (Link) | Standings | {`/league/${leagueId}`} | Destination, active state, Back |
| [27](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/LeagueNav.tsx#L27) | Navigate (Link) | Decks | {`/league/${leagueId}/decks`} | Destination, active state, Back |
| [34](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/LeagueNav.tsx#L34) | Navigate (Link) | Stats | {`/league/${leagueId}/stats`} | Destination, active state, Back |
| [43](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/LeagueNav.tsx#L43) | Navigate (Link) | Return to MTG Archives | /dashboard | Destination, active state, Back |

## components/league/LeaguePicker.tsx

Possible routes: /league/[leagueId], /league

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [28](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/LeaguePicker.tsx#L28) | Field (input) | Search {label.toLowerCase()} setQuery(event.target.value)} className="mt-1 w-full min-w-0 rounde | {(event) =&gt; setQuery(event.target.value)} | Visible label, default, validation |
| [57](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/LeaguePicker.tsx#L57) | Field (input) | {option.label} | {(event) =&gt; setSelected((current) =&gt; event.target.checked ? [...current, option.value] : curren | Visible label, default, validation |
| [86](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/LeaguePicker.tsx#L86) | Field (select) | Choose {label.toLowerCase()} {options .filter( (option) =&gt; visible.includes(option) \|\| selected. | {(event) =&gt; setSelected(event.target.value ? [event.target.value] : []) } | Visible label, default, validation |
| [95](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/LeaguePicker.tsx#L95) | Choice (option) | Choose {label.toLowerCase()} |  | Visible label, default, validation |
| [102](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/LeaguePicker.tsx#L102) | Choice (option) | {option.label} | {option.value} | Visible label, default, validation |

## components/league/LeagueStatsLists.tsx

Possible routes: /league/[leagueId]/stats

| Source | Type | Label or expression | Destination or behavior | Adoption check |
|---|---|---|---|---|
| [37](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/LeagueStatsLists.tsx#L37) | Action (form) | Search {label.toLowerCase()} browse.updateQuery(event.target.value)} className={cn(filterInputCl | {(event) =&gt; event.preventDefault()} | Name, enabled state, result, focus |
| [43](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/LeagueStatsLists.tsx#L43) | Field (input) | Name… | {(event) =&gt; browse.updateQuery(event.target.value)} | Visible label, default, validation |
| [53](https://github.com/sefaction/MTG-Archives/blob/9e9265c582bd25a1acdcebc46661ac2214e47565/components/league/LeagueStatsLists.tsx#L53) | Action (button) | Clear search | {() =&gt; browse.updateQuery("")} | Name, enabled state, result, focus |
