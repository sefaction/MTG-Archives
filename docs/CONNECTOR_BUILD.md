# Planning with available stock

Both tools read the linked owner’s stock using the [availability rules](CONNECTOR_AVAILABILITY.md). Neither tool edits a deck or handles a physical card.

## Evaluate new arrivals

Use `find_recent_upgrades` with `acquiredSince` (a timestamp with zone), `scanBatchNumber` or `importBatchId`. Optionally select a deck or folder. A new inventory row alone can be a storage move. The timestamp search reports how many recent free stacks lack receipt evidence. Recheck `search_available_cards` for split or mixed lots.

The list puts exact proxy replacements first, then alternate printings, followed by strategic options. Each stack shows the suggested proxy allocations and any competing needs. Upgrade suggestions for the same card are alternatives. Even an unallocated copy may be needed by a different deck. The proposed cut omits commanders, lands, locked rows, committed cards and marked proxies. It shows which estimated roles would change. Supply a literal theme term or let the tool use the first saved goal. Check the proposed change against the deck’s bracket and play intent before previewing an edit.

## Draft a Commander list

Use `plan_deck_from_pool` with optional `locationIds`, `bulkOnly`, `theme`, `bracket`, `excludeCardIds` and `landTarget`. Supply both `leagueId` and `roundId` to use only registered stock with submitted opening evidence through that round. No basic lands are assumed. The planner excludes names protected by the owner’s locked deck rows. For targets 1 through 3 it also skips known Game Changers, a conservative preference. Missing bracket data and strategic fit still require review.

Choose one or two `commanderCardIds` for a specific commander or compatible pair. Otherwise the tool ranks individual commanders by support in the selected pool. It fills a 100-card plan, aiming for 37 lands by default. Review role estimates, mana sources, local format checks and the storage route. Insufficient stock produces a partial plan with shortages.

For a complete draft, submit its `previewChange` to `preview_member_change`, review the proposed private import and confirm only with the owner’s approval. Saving creates a list. It leaves physical stock and any league submissions untouched. Check availability again before pulling.

## Verification

Run `npx tsx --test tests/connector-build.test.ts`. On the same disposable local database as the availability checks, apply the deck plan and settings migrations, then run `npx tsx scripts/verify-connector-build.ts`. It checks a two-commander draft, a simulated acquisition, competing uses, a private import and unchanged stock in one rolled-back transaction.
