# Advanced manual playtest

Issues #167 / #162 and #222. Device-local tabletop only; no rules engine, networking, server game saves, or mutations to saved decks/inventory.

## Playing a game

- The bar shows life (− and +, or type a total), the turn, Next turn, Draw, Undo and Redo. Everything else is in three menus, on the page and on the full table:
  - **Library**: search, shuffle, mill, and scry, surveil or reveal.
  - **Battlefield**: tokens, all creatures, untap all, and either layout and card size (on the page) or line up cards (on the full table).
  - **Game**: new game, repeat a shuffle, draw each turn on or off, players and commander damage, coin and dice, save or load, shortcuts, close table.
- While cards are selected, the line under the bar holds what to do with them.
- A game starts with seven cards to keep or mulligan. Each mulligan draws seven again, and keeping puts one card on the bottom per mulligan. With a commander, life starts at 40 and the first mulligan is free. Otherwise life starts at 20.
- Click a card in hand or the command zone to play it. Instants and sorceries go to the graveyard; everything else goes to the battlefield. Playing a commander adds 2 to its tax. Click a battlefield card to tap or untap it. Click a card anywhere else to view it larger. Costs and rules are not checked.
- Right-click, long press or the ⋯ button opens the card's menu, so nothing needs dragging. Dragging works with a mouse, pen or finger, and Escape cancels it.
- D draws, N starts the next turn (untap and, unless Draw each turn is off, draw), U untaps, S shuffles, Z and Y undo and redo, K and M keep and mulligan. Keys for the card under the pointer are listed under Shortcuts. On a phone, a bar at the bottom holds Draw, Untap all, Next turn, Undo and Redo.
- Lands sit in their own row in the grid layout.
- **Full table** fills the screen: a free battlefield, one row for the hand, and a pile for each other zone. A pile shows its top card; its name opens all of it. Cards stay where they are dropped, and **Line up cards** tidies them. Close table or Escape leaves.
- On the full table a finger drags a card at once (upwards from the hand, which scrolls sideways). On the ordinary page it holds the card first, so swiping still scrolls. Holding still opens the menu. A mouse drag near the top or bottom of the page scrolls it.
- Planeswalkers enter with their loyalty, battles with their defense and sagas with one lore counter. The − and + on a card's counter, or the − and + keys, change it. On a creature those keys change +1/+1 counters.
- **Counters, power, abilities** in the card menu (X) works on one card, the selected cards or all your creatures. **All creatures** (A) opens it for every creature. Power, toughness and abilities can last until end of turn, which Next turn ends, or while the card is on the battlefield. An exact size replaces the printed one.
- A card shows its current power and toughness once they differ from the printed ones, in green or red. This counts +1/+1 and −1/−1 counters. A size such as * keeps its symbol, with what was added beside it.
- A card that leaves the battlefield loses its counters and changes, and turns back to its front face.
- **Tokens** lists the tokens the deck's cards make, with art. Any other token can be added by name.

## Controls

- Library search matches the complete library before limiting the displayed, alphabetized results to 50. Narrow the query to find other matches.
- Select cards with the checkbox that appears on hover, or Select in the card menu, then move the selection or shuffle it into the library. One bulk operation is one undo step.
- Battlefield layout can be a wrapping grid, sorted group labels, or a scrollable free-position tabletop. Drag in free layout, use arrow keys on a focused card, or adjust X/Y sliders in Counters, power, abilities. Card size is adjustable. Layout and size are view preferences for this visit; positions/group labels are game state.
- Any counter or ability can be typed in. The same panel holds a card's group label and position. Tokens have art when the deck makes them, or a custom label. Token/copy badges distinguish them from deck cards; only temporary cards can be removed outright. Apart from sizes and starting counters, nothing is automatic: no damage, deaths, triggers or lore counters after the first.
- Scry, surveil and reveal-top inspect a fixed set of up to 50 cards; rearrange top/bottom, or put surveilled cards in the graveyard. Moving one does not reveal a replacement. Displayed order follows the actual library, top first. Close the tool when finished. Coin/dice results are seeded, reproducible and undoable, not cryptographic randomness.
- Add up to seven named player panels with life and per-commander damage. A Me panel can track damage received. Damage does not also subtract life or declare a loss. The main life counter remains separate.

## Persistence contract

- Browser key scopes saves to viewer and deck, including a separate anonymous identity. No remote writes occur. Device storage and downloaded files may expose private deck names to someone with access to the device; clear them on shared machines.
- Version 1 files are limited to 1 MB, 1,000 total runtime cards, bounded strings/numbers/counters/player panels, and strict object shapes. History is bounded to 100 actions and is not exported.
- Positions are shares of the board, so a game fits another screen size. A token stores which of the deck's own tokens it is, in an optional field; art is shown only if the deck still makes that token. Images load from Scryfall by card id.
- Set sizes, abilities and this turn's effects are optional fields, so older version 1 files still load. A card already on the battlefield in one is not given starting counters.
- Files contain deck-entry references and runtime annotations, not arbitrary card metadata or image URLs. Restore reconstructs cards from the currently authorized snapshot, validates unique instances, and requires every original deck card exactly once. Temporary IDs and commander tax sources are validated too.
- A deck signature covers entry identity, name, printing, quantity, section and commander designation. A changed/different deck produces a visible refusal, leaves the old save untouched and pauses autosave. No silent partial restore. Clear or explicitly resume saving to replace a stale save.
- An untouched game is not saved, so looking at the playtester while building a deck never leaves a stale save. While saving is paused, a notice above the board says why and offers to resume. An opening hand still being decided is saved in an optional field, so older version 1 files still load.
- Clear and start fresh removes that viewer/deck key and restarts locally with saving paused. Explicit resume re-enables saving. Imported valid files are undoable; if saving is active, they replace the current device save. Invalid files do not change game state.
- Metadata-only updates to a printing use current authorized metadata; they do not require stale-save rejection. No deck data is loaded from another user or server by an imported file.

## Verification

Reducer/storage tests cover full-library matching, bulk order/card conservation, same-library reordering, temporary copies/tokens, counters, P/T, positions, players/damage, deterministic random tools, history/runtime bounds, round trips, stale signatures, malformed/oversized/duplicate/missing/injected files and viewer key separation.

Opt-in `tests/ui/playtest-advanced.spec.ts` creates a unique private 80-card fixture and cleans it up. It searches a known card initially beyond index 50, exercises advanced controls, exports/restores, rejects malformed and changed-deck state, checks responsive layouts/private access and asserts no browser writes after entering the sandbox. Existing core playtest tests now verify device restoration and clear-session behavior. Exact final build/test evidence belongs in the PR and WORK_CHECKPOINT.md.
