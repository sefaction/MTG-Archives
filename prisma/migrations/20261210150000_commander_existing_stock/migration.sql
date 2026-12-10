-- AlterTable
ALTER TABLE "LeagueOpeningCopy" ADD COLUMN     "leagueId" TEXT,
ADD COLUMN     "sourceInventoryItemId" TEXT,
ALTER COLUMN "openingId" DROP NOT NULL;

UPDATE "LeagueOpeningCopy" copy SET "leagueId" = opening."leagueId" FROM "LeagueOpening" opening WHERE opening.id = copy."openingId";
ALTER TABLE "LeagueOpeningCopy" ALTER COLUMN "leagueId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "LeagueOpeningCopy_leagueId_idx" ON "LeagueOpeningCopy"("leagueId");

-- AddForeignKey
ALTER TABLE "LeagueOpeningCopy" ADD CONSTRAINT "LeagueOpeningCopy_leagueId_fkey" FOREIGN KEY ("leagueId") REFERENCES "CommanderLeague"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeagueOpeningCopy" ADD CONSTRAINT "LeagueOpeningCopy_originalCardId_fkey" FOREIGN KEY ("originalCardId") REFERENCES "Card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaguePrintingCorrection" ADD CONSTRAINT "LeaguePrintingCorrection_previousCardId_fkey" FOREIGN KEY ("previousCardId") REFERENCES "Card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaguePrintingCorrection" ADD CONSTRAINT "LeaguePrintingCorrection_correctedCardId_fkey" FOREIGN KEY ("correctedCardId") REFERENCES "Card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE OR REPLACE FUNCTION protect_league_copy() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE season_type text;
BEGIN
  SELECT t.name INTO season_type FROM "LeagueOpeningCopy" c
    JOIN "CommanderLeague" l ON l.id = c."leagueId"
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

-- Receipt through any season location fulfills the request across all owners.
CREATE FUNCTION fulfill_received_league_wish() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.quantity <= 0 OR NEW."locationId" IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW."currentOwnerId" = OLD."currentOwnerId" AND NEW."locationId" IS NOT DISTINCT FROM OLD."locationId"
    AND NEW.quantity <= OLD.quantity THEN RETURN NEW; END IF;
  UPDATE "LeagueSeasonWish" w SET "fulfilledAt" = CURRENT_TIMESTAMP
    FROM "CommanderLeagueLocation" link, "CommanderLeagueMember" m, "User" u, "Card" card
    WHERE link."locationId" = NEW."locationId" AND link."leagueId" = w."leagueId" AND m.id = w."memberId"
      AND m.active AND u.id = m."userId" AND u."playerId" = NEW."currentOwnerId" AND card.id = NEW."cardId"
      AND w."nameKey" = lower(card.name) AND w."fulfilledAt" IS NULL
      AND current_setting('mtg.registering_existing_league_stock', true) IS DISTINCT FROM w."leagueId"
      AND (TG_OP = 'INSERT' OR NEW."currentOwnerId" <> OLD."currentOwnerId" OR NEW.quantity > OLD.quantity
        OR NOT EXISTS (SELECT FROM "CommanderLeagueLocation" previous WHERE previous."leagueId" = w."leagueId" AND previous."locationId" = OLD."locationId"));
  RETURN NEW;
END $$;
CREATE TRIGGER fulfill_received_league_wish AFTER INSERT OR UPDATE OF quantity, "locationId", "currentOwnerId" ON "InventoryItem"
  FOR EACH ROW EXECUTE FUNCTION fulfill_received_league_wish();
