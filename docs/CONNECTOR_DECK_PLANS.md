# Reviewed deck plans

Use `read_deck_plan` with archive read consent. Changing an ordinary deck you own requires archive write consent too. League decks stay in the league workflow. Only the owner can read saved versions, even when the current deck is public.

## Read and review

Pass an `operation` to `read_deck_plan`.

- `inspect` takes a `deckId`. Keep the returned `sourceRevision` and row IDs. It also lists private versions, 50 at a time. Use `nextVersionOffset` as `versionOffset` for another page.
- `compare` takes `before` and `after` objects. Each takes a `deckId` and optional `versionId`. Omitting the version selects the current list. Check quantities and printing choices on both sides of each move.
- `import` takes decklist `text` and an optional destination `deckId`. Review resolved, ambiguous and rejected lines by original line number. Supply `selections` with `lineNumber` and `cardId` to resolve ambiguous printings. Correct rejected names or printing hints in the input. Saving requires every card line to resolve.

The dry run uses the site's parser and the local catalog. It does not fetch or cache unknown cards. The printing policy defaults to `owned-then-cheapest`. Choose `cheapest-only` or `owned-only` as needed. A saved owned-only constraint on the destination takes precedence. Repeated rows combine within each printing, finish and section. The plan retains foil and etched requests for export as `*F*` and `*E*`. Imports accept up to 500 card lines and 32,000 characters, subject to the connector's signed preview size limit.

## Confirm one operation

Pass a change with `kind` set to `edit_deck_plan` and one `operation` to `preview_member_change`. Show the full diff, totals, audience and warnings. Wait for explicit confirmation in a later message, then submit the original token to `confirm_member_change`. Discard the token to cancel. Retry the same token during its validity window to recover the receipt without applying the change twice. Refresh the source and preview after any conflicting change.

- For `import`, send the reviewed `text`, `policy` and `selections` plus a `target`. Choose `type` of `new` with a name and optional format for a private deck, or `replace` with the existing `deckId` and `sourceRevision` for a complete replacement.
- For `edit`, provide `deckId`, `sourceRevision` and an array of `edits`. Use `add` with a card ID, section and quantity, `set` with a row ID and the fields to change, or `remove` with a row ID. Set a new `cardId` to change a printing. Each existing row can appear once. A swap can combine several edits.
- For `save`, supply `deckId`, `sourceRevision` and a version name. For `clone`, supply the same fields and optionally a source `versionId`. A clone gets a new private deck and fresh row IDs. It carries the list, format, notes and requested printings. It creates no inventory, commitments, reservations, proxy marks, locks or league permissions.
- For `restore`, supply the destination `deckId`, its current `sourceRevision` and a saved `versionId` from your own history. Restoring changes the list in place and saves a private recovery version first. The receipt includes its `savedVersionId`.

An active whole-deck trade blocks changes. Review locked, excluded or proxy-marked rows before editing. For a cut that would strand stock, use the separate reviewed `uncommit_deck_card` workflow and inspect the deck again. Plan changes never move physical cards. Known catalog legality and budget warnings are advisory. Unknown prices and missing catalog information can prevent a complete assessment.

## Local verification

Use a migrated disposable PostgreSQL database on localhost named `connector_deck_plan_*`. Run `npx tsx scripts/verify-connector-deck-plan.ts`. The verifier exercises signed previews, replay, revision conflicts, owner boundaries, physical stock and recoverable restoration inside a transaction that rolls back its fixtures.

## Goals and private proxies

Use `get_deck_preferences` to read the owner's private plan. Preview `set_deck_preferences` with a deck ID and a patch. Omitted fields keep their current values. Each supplied array replaces that list, so include every row that should stay locked. Goals and a target bracket describe play intent. A target never edits the deck's displayed bracket. Use locked row IDs and excluded printing IDs to guard changes. Review unknown prices and rule warnings separately before editing.

`list_deck_proxies` reads the planned, physical, proxied and empty quantities. Preview `set_deck_proxy` for an absolute row count, or save it in the builder's Inventory tab. A row with four planned cards, one committed copy and two proxies has one empty slot. It still needs three real copies. Markings create no stock, price, trade availability or League entitlement. Wishlist and Card Hunt continue to track the real cards.

A physical commitment consumes proxies first. Returning the card does not recreate them. Clear markings before lowering the quantity or moving a marked row. Deleting a row removes its marks. Restore and swap previews reject changes to protected or marked rows until you explicitly clear the protection. Private goals, locks and proxy counts are excluded from public views, versions, clones and exported lists.
