# Reviewing a deck in ChatGPT

These six [member connector](MEMBER_CONNECTOR.md) tools use archive read access. They never edit a list, change a bracket, purchase a card, initiate a trade or hold a copy. Each call reads one snapshot. Pass back `strategyRevision` to detect a change to the list, its catalog evidence or the owner's settings. Prices, stock and installed bracket rules are read again for each relevant call.

## What does the deck do?

Use `get_deck_analysis_context` with `deckId` for the commanders, mana curve, colored demand, sources and role counts. The analysis uses the site's mana calculations. Supply a literal `theme` such as `Wizard` to match type lines or rules text, or `focusRole` for a role the player wants to improve. The analysis can also use an exact role name in the owner's goals. It leaves other goals in the owner's words.

Use `get_deck_roles` for row IDs, quantities, matched faces and evidence. Filter by `role` and follow `nextOffset` with `offset`. Totals cover the selected sections across all pages. Commanders count by default. Set `includeCommanders` to false to omit them. Sideboard and maybeboard are excluded unless specifically requested on the roles tool.

Both tools support owned decks and published ordinary lists. Public readers see no owner goals, proxy marks, notes, stock or private settings. League analysis requires ownership and active membership. The remaining tools are owner-only.

A card can count toward several roles but contributes its quantity only once to deck size. Multiple copies of a single name still represent one distinct source. Early counts use front-face nonland spells with recorded mana value at most two. Conditional effects include triggers, costs and alternate faces. A cheap conditional card can count in both groups. The counts describe recognized patterns. They do not guarantee castability, a win or a complete interaction search.

For a missed role, pass a correction with `rowId`, `role`, `present`, `reason` and optionally `conditional`. Corrections apply only to that call. Keep unresolved printings, missing text and unclassified cards visible when discussing gaps. Use `list_deck_cards` with `includeCardDetails` to inspect the full text.

## Is this change allowed?

Use `get_deck_legality` with the current `deckId` and optional `edits` from a deck plan or suggestion. Compare the current and hypothetical lists under three separate headings.

- **Format** covers the main deck, commander eligibility and supported pairs, color identity, copy limits, printed exceptions and locally recorded format status. Constructed sideboards count toward copy limits. Commander sideboards need separate review. A missing identity differs from a recorded empty identity. Casual, Other and absent catalog evidence stay uncertain. `noViolationsFound` applies only to the checks reported at the returned catalog revision.
- **League** uses the active owner's usable stock by name in the linked pool. Basic lands are exempt. Evidence must include a submitted opening through the deck's game month with no later accepted, uncancelled trade. A shortfall can reflect held, out-of-pool, later or undated stock. Current stock cannot establish historical ownership. The result lists affected deck rows without revealing draft openings or another member's inventory.
- **Advisory** gives the assigned and desired brackets, installed rule version and guidance, matching Game Changers, possible tutors and extra turns. A missing Game Changer list is reported as null. Possible lines include sacrifice outlets with death payoffs and paired life-gain and life-loss triggers. Each identifies pieces, setup, assumptions and possible conflicts. Check timing and actual costs before describing a loop. Coverage is partial.

Construction references include the [Comprehensive Rules](https://magic.wizards.com/en/rules), [Commander](https://magic.wizards.com/en/formats/commander), [Vintage](https://magic.wizards.com/en/formats/vintage), [restricted cards](https://magic.wizards.com/en/banned-restricted-list), [Vehicle and Spacecraft eligibility](https://magic.wizards.com/en/news/announcements/edge-of-eternities-update-bulletin) and [partner variants](https://magic.wizards.com/en/news/feature/teenage-mutant-ninja-turtles-mechanics). The tools use local catalog data and make no live rules request.

## Which swap should I review?

| Tool | Request |
| --- | --- |
| `find_functional_alternatives` | Select a mainboard `rowId` for a different card. For a free sacrifice outlet, choose `essentialRoles: ["freeSacrificeOutlet"]` to allow losing mana, or `["freeManaOutlet"]` to require it on the same ability. Use `find_proxy_replacements` for another copy of the original card. |
| `find_synergy_candidates` | Supply a `theme` and optionally a role `goal`. Additions must match the theme. |
| `find_upgrade_candidates` | Supply a role `goal` such as `interaction` or `draw`. Choose `priority: "theme"` with a theme to protect it, or `"efficiency"` to emphasize lower mana value. |

The search normally considers usable owned cards. Use `candidateCardIds` to narrow the pool to up to 100 printings. Add `includeUnowned: true` to consider those catalog IDs even without stock. Catalog options carry zero usable copies and a nonfoil reference quote if available.

- `functional` ranks by shared effects, additions, losses, theme fit, availability and mana value. `upgrade` requires a new effect or lower mana value. `budget` ranks eligible quotes by price first.
- `owned` requires usable stock. `trade` searches only current public matches for your wishes. The reported quantity belongs to the selected lot or trade match. No other member's location is shown.
- A supplied `budgetUsd` limits the combined quoted value of additions, even for owned cards. A saved deck budget also covers the resulting plan across all sections, using the deck preview’s finish-specific pricing. Missing or non-USD quotes cannot satisfy a budget. A quote does not represent an agreed exchange or sale price.
- Saved locks, excluded printings, ownership restrictions and league rules still apply. Strategy exclusions recognize role names and the labels “extra turns”, “tutors”, “sacrifice”, “aristocrats” and “board wipes”. Unrecognized exclusions yield a no-change explanation. Review text matches for exceptions. The tools skip commanders, lands, fully committed cuts and candidates without verified format or printing evidence.

Suggestions are independent one-copy swaps. The preview initially covers the highest-ranked pair. Pass up to eight returned `selection` objects as `selected` with the same criteria for a fresh combined preview. Choose each cut and new card name once. If one pair becomes unavailable the selection fails together. Review size, mana, all role changes, stock, quotes, league evidence, possible interactions and bracket drivers. No result is a valid outcome when constraints conflict.

For an ordinary deck, inspect `read_deck_plan` for the current editing `sourceRevision`. Request a separate `preview_member_change` for `edit_deck_plan` using the reviewed edits. Resolve any proxy marks or commitments separately and wait for explicit confirmation. Use the league workflow for league decks.

## Focused verification

Run `npx tsx --test tests/connector-strategy.test.ts`. For PostgreSQL coverage, configure a freshly migrated local database named `acquisition_strategy` on `127.0.0.1` and run `npx tsx scripts/verify-connector-strategy.ts`. The script checks its target and rolls back synthetic fixtures.
