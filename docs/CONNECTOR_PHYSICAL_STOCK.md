# Reviewed stock and storage changes

These operations use the existing member preview and confirmation tools, with archive read and write consent. Pass one change to `preview_member_change`, show the full summary, and wait for explicit confirmation in a later message. Send the original token to `confirm_member_change`. Cancelling requires no action. If state changes, obtain a fresh preview. Retry the same confirmed token to recover a receipt during its validity window.

## Correct selected copies

Choose explicit stacks from personal Inventory. For `update_inventory_bulk`, supply up to 50 rows with inventoryItemId, quantity, locationId and section (null for unsectioned). Include sourceBatch to require receipts from a single matching batch covering the current quantity. Provide a reason and set one or more of condition, language and finish. Finish and language changes need matching catalog evidence. Changing to another printing requires the site's printing editor.

Review blocked rows and before and after values. Unselected copies retain their attributes. A partial correction splits off a new lot with the original notes and provenance. Lots never merge automatically. Scan receipts remain historical references to the original stack. Check the changed and skipped copy counts on the receipt.

## Edit personal storage

For `update_location`, specify locationId and a new name, a full replacement layout, or both. A layout contains capacity and an ordered list of sections with name and capacity. Use null for an unlimited capacity. Check existing occupancy, pending scans, reservations and any over-capacity warnings. As on Locations, removing a configured section preserves existing physical labels as custom sections. To relabel physical cards, move them explicitly. Verify the resulting layout with `find_storage_space` and onlyWithSpace set to false.

## Return cards from a deck

Use `uncommit_deck_card` for an owned non-league deck. Select the actual inventoryItemId assigned to the deckCardId, quantity, destinationLocationId and section. Ask the owner to confirm physical placement before setting physicallyReturned to true. Review the destination and the projected shortage before recording the return. It leaves the planned row and requested printing in place. Check the remaining need in Card Hunt.
