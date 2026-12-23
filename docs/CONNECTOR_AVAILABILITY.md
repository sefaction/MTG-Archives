# Checking physical availability

These four read-only tools use the linked member’s stock. Results reflect one database snapshot per call. Start again after scanning, trading or moving cards. Use `offset` and `limit` to page through results until `nextOffset` is null.

## Search and pull

- `search_available_cards` matches `name`, `rulesText`, `typeLine` and `manaCost` across faces. Mana value, allowed colors (`colorIdentity`) and `format` use the whole card. An empty color list selects only colorless cards. Legality includes restricted cards, whose copy limits still apply. Missing required metadata cannot pass the corresponding filter.
- `mode: "any"` groups by Oracle identity, falling back to normalized names for missing IDs. Supply a `cardId` and `mode: "printing"` to isolate one printing. Refine with `setCode`, `finish`, `locationIds`, `bulkOnly` or USD price bounds. Set `usableOnly` to false to see blocked groups. Each group shows up to 20 stacks and the omitted count. Totals include all matching stacks.
- `find_proxy_replacements` plans one deck, a folder or all your personal decks. Each free copy can be assigned once across all pages. Requested printings and finishes win ties. A different finish on the same printing is an alternate when the row specifies a finish. Set `priorityDeckIds` to override the order, or `exactOnly` to exclude substitutes. The route on each page follows box and section order. The deck summaries cover the entire plan. Recheck stock and confirm the physical replacement separately.
- Both tools accept an ISO timestamp in `acquiredSince`, a `scanBatchNumber` or an `importBatchId`. Only recorded inventory counts. The date filter requires a new lot with a receipt. Batch matching uses scan receipts or newly created import stacks. Splits and merged imports can lack sufficient attribution. Omit these filters to reconcile all current stock.

## Copies and demand

`owned = committed + reserved + restricted + usable`. A reserved copy in a deck is already counted in `committed`. Its overlapping reservation is reported in `reservedInDeck`. Pull eligibility follows Card Hunt’s active storage rules, including unassigned copies. System storage excluded by Card Hunt stays restricted. Outgoing trade lots are held. A selected `leagueId` uses your active linked boxes in that league and requires active membership. Personal searches exclude season stock.

`find_unused_cards` shows how much usable stock is already planned for a deck and how much is spare. It assigns requested printings first and cheaper quoted substitutes next. Spare value uses dated USD quotes for the actual finishes. Missing, undated or other-currency quotes remain visible and contribute to `unpricedSpare`.

`get_cross_deck_demand` counts proxy slots toward real demand once. `releaseDeckId` simulates removing a personal deck’s needs and adding back only its active, assigned, unreserved physical copies. Locked decks cannot be released. Actual stock, deck lists and wishes remain unchanged. Both planning tools accept a deck or folder filter. Other decks in the same pool still compete for the selected cards. Maybeboard rows are omitted unless requested.

## Local verification

Run `npx tsx --test tests/connector-availability.test.ts`. For the database checks set `DATABASE_URL` to a disposable PostgreSQL database named `connector_availability` on `127.0.0.1`, apply `npm run prisma:migrate`, then run `npx tsx scripts/verify-connector-availability.ts`. The script rolls back its fixtures.
