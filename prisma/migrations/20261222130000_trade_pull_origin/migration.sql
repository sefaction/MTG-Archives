-- Pulling a trade line moves its copies into Trade outgoing (#1401). Remember
-- where they came from so they can be put back. Plain columns: the origin may
-- be moved or deleted later, and put back checks it again.
ALTER TABLE "TradePullProgress" ADD COLUMN IF NOT EXISTS "originItemId" TEXT;
ALTER TABLE "TradePullProgress" ADD COLUMN IF NOT EXISTS "originLocationId" TEXT;
ALTER TABLE "TradePullProgress" ADD COLUMN IF NOT EXISTS "originSection" TEXT;
