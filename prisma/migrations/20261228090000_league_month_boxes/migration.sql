-- Each League month can open several products. The round keeps the totals.
CREATE TABLE "CommanderLeagueBox" (
  "id" TEXT NOT NULL,
  "roundId" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "product" TEXT,
  "boxes" INTEGER NOT NULL,
  "packsPerBox" INTEGER NOT NULL,
  "packsPerPlayer" INTEGER NOT NULL,
  "leftoverToPrizes" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "CommanderLeagueBox_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CommanderLeagueBox_counts_check" CHECK ("boxes" > 0 AND "packsPerBox" > 0 AND "packsPerPlayer" >= 0)
);
CREATE UNIQUE INDEX "CommanderLeagueBox_roundId_position_key" ON "CommanderLeagueBox"("roundId", "position");
ALTER TABLE "CommanderLeagueBox" ADD CONSTRAINT "CommanderLeagueBox_roundId_fkey"
  FOREIGN KEY ("roundId") REFERENCES "CommanderLeagueRound"("id") ON DELETE CASCADE ON UPDATE CASCADE;
