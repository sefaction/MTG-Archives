-- Pull progress for accepted trades. One row per trade line, removed with the line.
CREATE TABLE "TradePullProgress" (
    "tradeLineId" TEXT NOT NULL,
    "pulledQuantity" INTEGER NOT NULL,
    "updatedByUserId" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TradePullProgress_pkey" PRIMARY KEY ("tradeLineId"),
    CONSTRAINT "TradePullProgress_pulledQuantity_check" CHECK ("pulledQuantity" > 0)
);

CREATE INDEX "TradePullProgress_updatedByUserId_idx" ON "TradePullProgress"("updatedByUserId");

ALTER TABLE "TradePullProgress" ADD CONSTRAINT "TradePullProgress_tradeLineId_fkey"
  FOREIGN KEY ("tradeLineId") REFERENCES "TradeLine"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TradePullProgress" ADD CONSTRAINT "TradePullProgress_updatedByUserId_fkey"
  FOREIGN KEY ("updatedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
