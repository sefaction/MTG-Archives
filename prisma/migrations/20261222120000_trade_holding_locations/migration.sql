-- Trade holding locations (#1401). Each owner gets at most one of each, created
-- on demand at the root with a reserved name, so the existing root-name unique
-- index keeps them unique per owner.
ALTER TYPE "InventoryLocationKind" ADD VALUE IF NOT EXISTS 'TRADE_OUTGOING';
ALTER TYPE "InventoryLocationKind" ADD VALUE IF NOT EXISTS 'TRADE_RECEIVED';
