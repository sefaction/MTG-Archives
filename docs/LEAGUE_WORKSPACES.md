# League task workspaces

Issues #272 and #319 reorganize the independent Commander League context. League authority, public-printing scope, scoring and permanent game/deck snapshots remain unchanged.

The League menu (December 25, 2026) is one list in `lib/league-menu.ts`: Home, Inventory,
Decks, Wishlist, Trades, Games, Stats and Manage. "Season play" is gone. Its addresses still
work: pack openings are under Inventory, pods and prize packs under Games, and month settings
under Manage. Leagues without season storage show Home, Decks, Games, Stats and Manage.

## Everyday season work (December 25, 2026)

Brian asked for League tasks to follow the normal Archive screens.

- **Scanning.** Packs lists every player with a Scan button that opens the normal Scan page
  with the player, League storage and month chosen. "Add to Inventory" there records the packs;
  there is no separate League submission. Scanning for someone else needs an Archive admin
  who is the League organizer, and turns Admin mode on. Cards sent to bulk stay ordinary stock.
- **Trades.** The Trade desk, Active trades and History use the same parts as Trades
  (`components/TradeLayout.tsx`, `components/TradeHistoryControls.tsx`). A trade stays one card
  for one card, with the monthly limit for each pair. A counter offer closes the offer it answers.
- **Inventory.** The same sorts, filters, views and page sizes as Inventory, plus Owner.
- **Home.** Shows each player's packs, deck, trades and pod for the current game, and what the
  organizer still has to do.
- **Decks.** Brian's rule: a League deck is visible only to its player until a game it was
  played in is finished. `canViewDeck` and `publicDeckWhere` in `lib/decks.ts` hold the rule.
  An organizer needs Archive Admin mode to open or edit another player's hidden deck.

## Decks and months

A League deck is a draft with no month. A player can keep several drafts and start a new one from any
of their earlier decks. Submitting a draft for a drawn pod gives it that month and freezes it; each
player has one deck per month. The organizer can submit a player's only draft without seeing its name.
With several drafts, the player chooses, or the organizer turns on Admin mode. In a league without
season storage, recording a game does the same to the decks played.

## Practice month (December 25, 2026)

Two months were played with eight players on a throwaway local database. What changed:

- **Building.** A season deck shows its player's own League cards with filters and one-tap Add,
  plus buttons for basic lands. Players supply basics, so they never count as outside the pool.
  A new deck can start from the player's last League deck.
- **Submitting.** A deck is submitted from its own page once the pods are drawn, or from Pods.
- **Results.** The organizer picks finishing places only. One player alone in 1st wins; several
  in 1st draw. An absent player gets no place to fill in and takes 4th.
- **Month settings.** A month lists each product opened, with boxes bought, packs per box and packs per
  player (December 26, 2026). Sets are chosen from the set list and shown as "FRA 2x30, MBC 2x24": boxes by packs per box. Prize packs are what is left after every active player's packs, unless a product's
  leftovers are not set aside. The first product's numbers and the trade limit can be copied to every
  later month without a game. The set is still chosen month by month, and a trade limit never goes down.
  Months saved before this keep their totals until they are saved again.
- **Trade desk.** Both players' League cards are listed before anything is typed.

Collector pricing and Card Hunt are not needed for the League (Brian, December 25, 2026).

| Task | Home |
| --- | --- |
| Find or create a yearly league | `/league`; member leagues first, creation disclosure opens for a new member or validation error |
| Season summary and standings | `/league/:id`; monthly counts link to scoped game history |
| Record a completed game | `?view=record`, organizer only; explicit permanent deck-freeze wording and existing elimination/draw validation |
| Browse completed games | `?view=history`, with round filter and bounded read-only history |
| Players and linked public locations | `?view=manage`; members can view, only League organizers can modify |
| Submitted deck library | `/league/:id/decks`; searchable by player/name and month, bounded results, editable/frozen status and creation disclosure |
| Deck structure, card usage or win rates | `/league/:id/stats`; task views preserve selected player/month scope |

Large creation pickers are searchable and bounded. Checked choices remain submitted even when search hides them; the creator remains an automatic member. Management selectors retain their native keyboard controls and existing server authorization. Form errors return to the task that owns the action. A successful game returns to history with stale validation feedback removed.

Unsaved form entries remain local to their current page; navigating away does not save or record them. No new season-editing authority, game-history editing, physical inventory commitments, or playtest changes are introduced. Library/history regions bound the rendered workspace, not database query size. Statistics still use immutable match snapshots, exclude sideboards/maybeboards, and preserve the existing basic-land distinctions.

## Validation

The populated baseline audit exercised the entire two-member season, linked printing scope, submitted decks, rejected/corrected game entry, win/draw games, frozen snapshots and conservation before UI edits. It reproduced a 390px season overflow (#319). Baseline screenshots also covered deck library/detail and every statistics section.

The expanded `tests/ui/league-lifecycle.spec.ts` keeps all prior invariants and adds task/role navigation, searched-away selection persistence, frozen library state, deck/history filters, player/month context between statistics views, all task views at 1366/390/320px, themes and enlarged text. Exact passes, failures, application/image IDs and limits belong in WORK_CHECKPOINT.md and LOCAL_REVIEW_BUILD.md. No production deployment or merge is authorized by these checks.
