-- AlterEnum
ALTER TYPE "CommanderLeagueGameStatus" ADD VALUE 'DRAFT';

-- AlterTable
ALTER TABLE "CommanderLeague" ADD COLUMN     "prizeRollWinners" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "seasonLocationTypeId" TEXT;

-- AlterTable
ALTER TABLE "CommanderLeagueRound" ADD COLUMN     "packsPerPlayer" INTEGER,
ADD COLUMN     "podRollWinners" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "prizePacks" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "setCode" TEXT,
ADD COLUMN     "tradeLimit" INTEGER;

-- AlterTable
ALTER TABLE "CommanderLeagueGame" ADD COLUMN     "finalizedAt" TIMESTAMP(3),
ADD COLUMN     "outcomeRecorded" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "podNumber" INTEGER;

-- AlterTable
ALTER TABLE "CommanderLeagueGameParticipant" ADD COLUMN     "absent" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "finishGroupSize" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "CommanderLeagueDeckSubmission" ADD COLUMN     "submittedByUserId" TEXT;

-- CreateTable
CREATE TABLE "LeagueOpening" (
    "id" TEXT NOT NULL,
    "leagueId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "openingMonth" INTEGER NOT NULL,
    "gameMonth" INTEGER NOT NULL,
    "scanSessionId" TEXT,
    "draft" JSONB NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "createdByUserId" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3),
    "submittedByUserId" TEXT,
    "errorFlag" TEXT,

    CONSTRAINT "LeagueOpening_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeagueOpeningCopy" (
    "id" TEXT NOT NULL,
    "openingId" TEXT NOT NULL,
    "inventoryItemId" TEXT NOT NULL,
    "originalCardId" TEXT NOT NULL,

    CONSTRAINT "LeagueOpeningCopy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaguePrintingCorrection" (
    "id" TEXT NOT NULL,
    "copyId" TEXT NOT NULL,
    "previousCardId" TEXT NOT NULL,
    "correctedCardId" TEXT NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeaguePrintingCorrection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeagueSeasonTrade" (
    "id" TEXT NOT NULL,
    "leagueId" TEXT NOT NULL,
    "month" INTEGER NOT NULL,
    "proposerId" TEXT NOT NULL,
    "receiverId" TEXT NOT NULL,
    "offeredCopyId" TEXT NOT NULL,
    "requestedCopyId" TEXT NOT NULL,
    "proposedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),
    "proposerConfirmedAt" TIMESTAMP(3),
    "receiverConfirmedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "cancelledByUserId" TEXT,

    CONSTRAINT "LeagueSeasonTrade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeagueSeasonWish" (
    "id" TEXT NOT NULL,
    "leagueId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "cardName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fulfilledAt" TIMESTAMP(3),

    CONSTRAINT "LeagueSeasonWish_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LeagueOpening_scanSessionId_key" ON "LeagueOpening"("scanSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "LeagueOpening_leagueId_memberId_gameMonth_key" ON "LeagueOpening"("leagueId", "memberId", "gameMonth");

-- CreateIndex
CREATE UNIQUE INDEX "LeagueOpeningCopy_inventoryItemId_key" ON "LeagueOpeningCopy"("inventoryItemId");

-- CreateIndex
CREATE INDEX "LeagueOpeningCopy_openingId_idx" ON "LeagueOpeningCopy"("openingId");

-- CreateIndex
CREATE INDEX "LeaguePrintingCorrection_copyId_recordedAt_idx" ON "LeaguePrintingCorrection"("copyId", "recordedAt");

-- CreateIndex
CREATE INDEX "LeagueSeasonTrade_leagueId_month_proposerId_receiverId_idx" ON "LeagueSeasonTrade"("leagueId", "month", "proposerId", "receiverId");

-- CreateIndex
CREATE INDEX "LeagueSeasonTrade_offeredCopyId_acceptedAt_idx" ON "LeagueSeasonTrade"("offeredCopyId", "acceptedAt");

-- CreateIndex
CREATE INDEX "LeagueSeasonTrade_requestedCopyId_acceptedAt_idx" ON "LeagueSeasonTrade"("requestedCopyId", "acceptedAt");

-- CreateIndex
CREATE INDEX "LeagueSeasonWish_leagueId_nameKey_fulfilledAt_idx" ON "LeagueSeasonWish"("leagueId", "nameKey", "fulfilledAt");

-- CreateIndex
CREATE UNIQUE INDEX "CommanderLeague_seasonLocationTypeId_key" ON "CommanderLeague"("seasonLocationTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "CommanderLeagueGame_roundId_podNumber_key" ON "CommanderLeagueGame"("roundId", "podNumber");

-- AddForeignKey
ALTER TABLE "CommanderLeague" ADD CONSTRAINT "CommanderLeague_seasonLocationTypeId_fkey" FOREIGN KEY ("seasonLocationTypeId") REFERENCES "LocationType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeagueOpening" ADD CONSTRAINT "LeagueOpening_leagueId_fkey" FOREIGN KEY ("leagueId") REFERENCES "CommanderLeague"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeagueOpening" ADD CONSTRAINT "LeagueOpening_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CommanderLeagueMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeagueOpening" ADD CONSTRAINT "LeagueOpening_scanSessionId_fkey" FOREIGN KEY ("scanSessionId") REFERENCES "AcquisitionSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeagueOpeningCopy" ADD CONSTRAINT "LeagueOpeningCopy_openingId_fkey" FOREIGN KEY ("openingId") REFERENCES "LeagueOpening"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeagueOpeningCopy" ADD CONSTRAINT "LeagueOpeningCopy_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId") REFERENCES "InventoryItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaguePrintingCorrection" ADD CONSTRAINT "LeaguePrintingCorrection_copyId_fkey" FOREIGN KEY ("copyId") REFERENCES "LeagueOpeningCopy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeagueSeasonTrade" ADD CONSTRAINT "LeagueSeasonTrade_leagueId_fkey" FOREIGN KEY ("leagueId") REFERENCES "CommanderLeague"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeagueSeasonTrade" ADD CONSTRAINT "LeagueSeasonTrade_proposerId_fkey" FOREIGN KEY ("proposerId") REFERENCES "CommanderLeagueMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeagueSeasonTrade" ADD CONSTRAINT "LeagueSeasonTrade_receiverId_fkey" FOREIGN KEY ("receiverId") REFERENCES "CommanderLeagueMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeagueSeasonTrade" ADD CONSTRAINT "LeagueSeasonTrade_offeredCopyId_fkey" FOREIGN KEY ("offeredCopyId") REFERENCES "LeagueOpeningCopy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeagueSeasonTrade" ADD CONSTRAINT "LeagueSeasonTrade_requestedCopyId_fkey" FOREIGN KEY ("requestedCopyId") REFERENCES "LeagueOpeningCopy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeagueSeasonWish" ADD CONSTRAINT "LeagueSeasonWish_leagueId_fkey" FOREIGN KEY ("leagueId") REFERENCES "CommanderLeague"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeagueSeasonWish" ADD CONSTRAINT "LeagueSeasonWish_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CommanderLeagueMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE UNIQUE INDEX "LeagueSeasonWish_active_name" ON "LeagueSeasonWish" ("leagueId","memberId","nameKey") WHERE "fulfilledAt" IS NULL;

ALTER TABLE "LeagueSeasonTrade" ADD CHECK ("month" BETWEEN 1 AND 12 AND "proposerId" <> "receiverId" AND "offeredCopyId" <> "requestedCopyId"),
  ADD CHECK (("proposerConfirmedAt" IS NULL AND "receiverConfirmedAt" IS NULL) OR "acceptedAt" IS NOT NULL);
ALTER TABLE "LeagueOpening" ADD CHECK ("openingMonth" BETWEEN 1 AND 12 AND "gameMonth" BETWEEN 1 AND 12);
ALTER TABLE "CommanderLeagueGame" ADD CHECK ("podNumber" IS NULL OR "podNumber" IN (1, 2));

-- A season tracks one physical copy per inventory row. Generic inventory writes
-- must not combine, split or transfer that row independently of its season history.
CREATE FUNCTION protect_league_copy() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE season_type text;
BEGIN
  SELECT t.name INTO season_type FROM "LeagueOpeningCopy" c
    JOIN "LeagueOpening" o ON o.id = c."openingId"
    JOIN "CommanderLeague" l ON l.id = o."leagueId"
    JOIN "LocationType" t ON t.id = l."seasonLocationTypeId" WHERE c."inventoryItemId" = OLD.id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  IF NEW.quantity <> 1 OR NEW."originalOpenerId" IS DISTINCT FROM OLD."originalOpenerId" THEN
    RAISE EXCEPTION 'A League copy must retain its individual quantity and opener.';
  END IF;
  IF (NEW."cardId" <> OLD."cardId" OR NEW."currentOwnerId" <> OLD."currentOwnerId")
    AND current_setting('mtg.league_copy_write', true) IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Use season trading or an organizer printing correction for this League copy.';
  END IF;
  IF (NEW."locationId" IS DISTINCT FROM OLD."locationId" OR NEW."currentOwnerId" <> OLD."currentOwnerId") AND NOT EXISTS (
    SELECT FROM "InventoryLocation" WHERE id = NEW."locationId" AND active AND type = season_type AND "ownerPlayerId" = NEW."currentOwnerId"
  ) THEN RAISE EXCEPTION 'Choose a personal location of the season type for this League copy.'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER protect_league_copy BEFORE UPDATE OF quantity, "originalOpenerId", "cardId", "currentOwnerId", "locationId" ON "InventoryItem"
  FOR EACH ROW EXECUTE FUNCTION protect_league_copy();

-- Keep existing pool queries and ordinary trade exclusions synchronized when
-- a member adds, retypes, or archives a location from the Locations workspace.
CREATE FUNCTION sync_season_location_links() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (OLD.type IS DISTINCT FROM NEW.type OR OLD.active IS DISTINCT FROM NEW.active OR OLD."ownerPlayerId" <> NEW."ownerPlayerId")
    AND EXISTS (SELECT FROM "InventoryItem" i JOIN "LeagueOpeningCopy" c ON c."inventoryItemId" = i.id WHERE i."locationId" = NEW.id) THEN
    RAISE EXCEPTION 'Move the tracked League copies to another season location before changing this location.';
  END IF;
  DELETE FROM "CommanderLeagueLocation" link USING "CommanderLeague" l
    WHERE link."leagueId" = l.id AND l."seasonLocationTypeId" IS NOT NULL AND link."locationId" = NEW.id;
  INSERT INTO "CommanderLeagueLocation" ("leagueId", "locationId", "addedAt")
    SELECT l.id, NEW.id, NOW() FROM "CommanderLeague" l JOIN "LocationType" t ON t.id = l."seasonLocationTypeId"
    WHERE NEW.active AND NEW.kind = 'NORMAL' AND NEW.type = t.name AND EXISTS (
      SELECT FROM "CommanderLeagueMember" m JOIN "User" u ON u.id = m."userId"
      WHERE m."leagueId" = l.id AND m.active AND u."playerId" = NEW."ownerPlayerId"
    ) ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER sync_season_location_links AFTER INSERT OR UPDATE OF type, active, kind, "ownerPlayerId" ON "InventoryLocation"
  FOR EACH ROW EXECUTE FUNCTION sync_season_location_links();
