# Plan purchases and trades across personal decks

These three tools need archive read access. They do not place orders, contact members, reserve copies, change decklists or edit wishes.

## Cost to finish

Give `get_deck_acquisition_cost` one to fifty personal `deckIds` in priority order. It counts real copies already committed to each deck, then assigns each available spare once. A proxy still needs one real copy. Maybeboards and League pools are excluded. Inside a deck the planner checks more constrained rows first and prefers the exact printing.

The planner respects requested finishes, locked rows, excluded printings and owned-only preferences. Set `exactOnly` to require the chosen printing or `finish` to narrow acceptable finishes. Otherwise the planner considers eligible paper printings with the same Oracle identity. The cost comparison starts after the priority-based allocation of owned cards.

The estimate uses the lowest current supported USD unit price per row from the member's preferred provider and the site's fallbacks. The default maximum quote age is 30 days. Set `maxPriceAgeDays` to change it. Missing, undated, stale and non-USD prices stay separate from the known subtotal. A null completion cost means at least one copy has no usable price or cannot be acquired under the selected rules. Prices exclude taxes and shipping. Follow `nextOffset` for all outstanding rows.

## Which purchases help most?

Use `find_purchase_priorities` with the same deck selection. Its optional `budgetUsd` applies across all decks alongside saved per-deck budgets. It proposes up to five copies by default. Adjust `limit` to compare up to 100.

- **Cheapest** takes the lowest eligible unit prices first.
- **Maximum coverage** buys a first copy for as many distinct decks as possible before filling more slots.

Read the scenarios independently. Each step shows the recipient deck, cost and remaining shortage. For a wishlist follow-up, review current totals with `list_manual_wishes` and ask for approval before using `set_manual_wish` for an exact printing.

## Find trade opportunities

Use `find_trade_opportunities` with optional `partnerPlayerId` and `deckIds`. The planner matches your selected shortages, proxy replacements and wishes against public stock. In the other direction it uses only shared wishes and requests addressed to you. It keeps copies needed for your own decks aside. Existing offers and accepted exchanges with the same partner are compared by printing, so check their finishes as well.

The results show one option per partner. Mutual opportunities rank first, then proxy replacements and useful quantities. A smaller estimated value gap breaks further ties when prices are available. Set `includeValues` to false to omit quotes. One-sided results are labeled and have no proposed exchange. The same spare can appear in different alternatives. A wishlist match does not imply consent.

When the member requests a proposal, pass the selected `preview` as `change` to `preview_member_change` for fresh visibility and stock checks. Show the exact proposed copies and terms. Wait for explicit confirmation in a later chat message before using `confirm_member_change`.
