-- A League deck gets its month when it is submitted for a game, not when it is created.
ALTER TABLE "CommanderLeagueDeck" ALTER COLUMN "roundId" DROP NOT NULL;

-- Decks that were never submitted become drafts. Submitted decks keep their month.
UPDATE "CommanderLeagueDeck" d SET "roundId" = NULL
WHERE NOT EXISTS (SELECT 1 FROM "CommanderLeagueDeckSubmission" s WHERE s."sourceLeagueDeckId" = d.id);
