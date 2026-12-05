-- Each deleted inventory entry checks its referencing rows, including historical imports and audits.
CREATE INDEX "InventoryAuditLog_inventoryItemId_idx" ON "InventoryAuditLog" ("inventoryItemId");
CREATE INDEX "ImportBatchItem_inventoryItemId_idx" ON "ImportBatchItem" ("inventoryItemId");
CREATE INDEX "Trade_offeredInventoryItemId_idx" ON "Trade" ("offeredInventoryItemId");
CREATE INDEX "Trade_requestedInventoryItemId_idx" ON "Trade" ("requestedInventoryItemId");
