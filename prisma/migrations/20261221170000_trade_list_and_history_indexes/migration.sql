-- Owner visibility matches either role. PostgreSQL can combine both indexes
-- with a BitmapOr. A single-status page can scan the ordered key backwards.
CREATE INDEX "Trade_proposerPlayerId_idx" ON "Trade" ("proposerPlayerId");
CREATE INDEX "Trade_receiverPlayerId_idx" ON "Trade" ("receiverPlayerId");
CREATE INDEX "Trade_status_proposedAt_id_idx" ON "Trade" ("status", "proposedAt", "id");
CREATE INDEX "TradeEvent_tradeId_createdAt_idx" ON "TradeEvent" ("tradeId", "createdAt");
