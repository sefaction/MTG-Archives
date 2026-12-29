# Deck builder workspace

For current acceptance, review dependencies and reliability status, see [UI acceptance status](UI_ACCEPTANCE_STATUS.md). Historical follow-up statements below are superseded by that dated reconciliation and live GitHub.


First implementation batch for #268. The existing deck routes, data model and mutations are retained.

| Capability | Home | Scope |
| --- | --- | --- |
| Deck identity, format, bracket, visibility and essential copy totals | Compact builder header | Existing owner/public/League policy |
| Banner art, description, tags, detailed coverage/value and section totals | Expandable Deck details, art & coverage | Existing presentation retained |
| Add a card by name | Quick add box above the cards | Enter adds the match; a leading number sets the count. Prefers the printing already in the deck, then a free owned copy, then the cheapest. Editable decks only; League decks offer League cards, and season decks the player's own cards and basic lands |
| Search filters in the add box | Quick add box, with examples under Search tips | Scryfall syntax such as `t:elf cmc<=3`, read by the same parser as Inventory. `id:bg` means "fits in black and green" here, as on Scryfall. Shows up to 40 cards, owned first, and stays open to add several |
| Only cards that fit this deck | Checkbox beside the add box, on by default | Commander colors and format legality. League decks use the colors only. Adding to Commander ignores the colors. A card typed in full is still offered, with a warning |
| Copy deck | Manage deck menu, Copy to my decks | Anyone signed in who can see the deck. Makes a private deck of their own with the list and card tags. Notes, description, folder and deck tags are copied only from your own deck; physical copies, proxies and history never are |
| Add exact printing, commander or section; optional physical-copy workflow | Edit list menu | Editable decks only; League search restrictions retained |
| Paste and review decklist | Paste decklist beside the deck tools | Existing management/locked-deck guards |
| Export deck list | Export list beside the deck tools | Text lines use quantity, card name and optional set/collector number, grouped by Commander, Mainboard, Sideboard and Maybeboard; available to anyone allowed to view the deck |
| Card drawer: count, section and remove on top; Card, My copies, Printing, and Notes and tags tabs below | Click a card | Viewers see Card, plus notes and tags when there are any. League decks have no My copies tab |
| Put my copies in the deck, take them out, proxies, add a new copy | My copies tab | Owner and admins with an Inventory. Lowering the count below the copies in the deck, or removing the card, leads here to take them out first |
| Take all copies out, settings, banner editing, safe delete | My copies menu for taking out; Manage deck menu for settings and delete | Existing forms and confirmation rules |
| Plus, minus, move to a section, make commander, remove | On each card: buttons, a right-click, long-press or ⋯ menu, and keys (listed under Shortcuts) | Editable decks only. Refused while it would leave physical copies or proxies without a listed card; the message says what to do. The message offers Undo |
| Overlapping stacks for each group (the default view) | Card list | Shows each title; a dot marks cards that are missing copies. An explicit Compact, Table or Binder account default still applies |
| My copies menu: put in the free ones, take all out, match the list to my copies, show missing cards | Toolbar, labelled with how many copies are in the deck | Owner and admins with an Inventory. An item shows only when there is something to do |
| Offer in a trade; Shortcuts | Manage deck menu | Offer: the owner of an ordinary deck that is not reserved. Viewers see only Export list, and Copy to my decks when signed in |
| Card stacks, Compact text, Detailed table and Card pictures with a size slider; grouping and sorting | Builder toolbar and card list | Public viewers retain browsing only |
| Find in this deck | Beside View, Group by and Sort by | Only filters existing entries. Filters reveals section, card type and permitted copy or pool choices. Collapsing preserves filters, counts, selection warnings and Clear card filters |
| Select all/current/missing/unowned, optimize subsets | Select cards… dialog | Selection shortcuts available before selecting; mutations only after selection |
| Selected move/remove/take out/printing preview | Same dialog, shown only with selection | Existing server operations and confirmations |
| Mana curve, colors, card types, price, format rules and tokens | Under the cards, for anyone who can see the deck; the header shows the price and a link to rule problems | Uses the stored card data. Casual and Other have no rules to check |
| Card tags | Card menu, Shift+click or `T`; Group by Tag; `#Tag` in Edit as text | Anyone who can see the deck sees its tags. A card shows under each of its tags. Dragging between tag groups changes them |
| Tags from other decks | Tag dialog; Edit list menu, Use tags from my other decks | The deck's owner only, since tags can come from private decks. The menu item tags every untagged card the way the owner tagged it elsewhere, as one step to undo |
| History and undo | Edit list menu, the result message and Ctrl+Z | Only people who can edit the deck. A database trigger records every change to the list, whichever tool made it. Undo steps back one save at a time and refuses to strand physical copies or proxies. Deleting a deck deletes its history |
| Edit as text | Edit list menu | Editable decks only. Saves only the lines that differ, so other cards keep their notes and printings. If any line cannot be read, nothing is saved |
| Drag a card to another section or off the deck | Any view, with a mouse | Same limits as the card menu. Touch screens use the card menu |
| Fold a group; group by subtype or artist | Card list | Folding lasts until the page is left |
| Analysis, Sample Hands, Playtest | Shared Deck tools navigation; Back to deck on each tool | Same deck context, including public and League; sandbox remains device-local |
| Primer | Shared Deck tools navigation | A written guide with headings, lists, links and `[[Card Name]]` links that open the card. Anyone who can see the deck can read it; only people who can edit the deck write it, and a locked League deck keeps the one it has. Versions share the primer of their Main deck. Copying your own deck copies it. The primer moves with a deck traded whole |
| Folders, tags, bracket filters, library views and creation | Existing Decks library | Unchanged in this batch |

The site says "put in deck" and "take out" for real cards. "Commit" remains in the code, the audit trail, the Wishlist and trades.

Native dialogs contain keyboard focus, restore the opener on close/Escape and scroll within the viewport. The toolbar groups the deck tools in three menus (`ToolbarMenu`) that work with the arrow keys and Escape. The old unbounded action/selection menus are removed. Detailed art and statistics remain available without preceding the working card list on initial load.

The deck-list download uses a common paste-list syntax for sites such as Moxfield. It round-trips through MTG Archives' own Paste decklist importer. In local review, the user imported the downloaded list into Moxfield and confirmed that the card lines and Commander, Sideboard and Maybeboard sections worked.

## Verification and remaining scope

The pre-change 1366×768 baseline placed the builder at y=629, leaving only the start of card content at the screen edge. The same deck now starts its builder at y=350. Current verification results and review image/commit belong in WORK_CHECKPOINT.md and LOCAL_REVIEW_BUILD.md.

The new disposable browser fixture checks actual Add card persistence without physical inventory changes, empty and populated decks, all card views, selection-only actions, keyboard focus/Escape, options/delete reachability without deletion, import/tool return links, anonymous public/private boundaries, four viewport widths, six themes and enlarged text. A second fixture cancels whole-deck return and verifies that returning selected committed copies conserves four physical copies while preserving the four-card deck list. Full regression passed 49/49, including pasted import, League lifecycle, analysis/hands/playtest, inventory and storage; both Decks fixtures passed again after final CSS polish.

This batch does not complete #268. Library layout/organization polish and regrouping frequent versus advanced playtest tools remain follow-up work. It does not add persistence for builder view/sort selection across route navigation, alter sandbox saves or claim to resolve #220/#260/#280.
