-- A version is private even when its source deck is published or traded.
CREATE UNIQUE INDEX "DeckPlanVersion_ownerUserId_sourceDeckId_id_key"
    ON "DeckPlanVersion"("ownerUserId", "sourceDeckId", "id");

CREATE TABLE "DeckGameResult" (
    "id" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "sourceDeckId" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1 CHECK ("revision" > 0),
    "gameType" TEXT NOT NULL CHECK ("gameType" IN ('CASUAL', 'TOURNAMENT', 'LEAGUE')),
    "leagueGameId" TEXT,
    "playedOn" DATE,
    "playerCount" INTEGER CHECK ("playerCount" BETWEEN 2 AND 32),
    "outcome" TEXT CHECK ("outcome" IN ('WIN', 'LOSS', 'DRAW', 'INCOMPLETE')),
    "turns" INTEGER CHECK ("turns" BETWEEN 1 AND 10000),
    "opponents" JSONB NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DeckGameResult_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "DeckGameResult_ownerUserId_sourceDeckId_versionId_fkey"
        FOREIGN KEY ("ownerUserId", "sourceDeckId", "versionId")
        REFERENCES "DeckPlanVersion"("ownerUserId", "sourceDeckId", "id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    -- Keep only a reference. Never copy an official score or cascade a change
    -- to a league game into a player's private notes.
    CONSTRAINT "DeckGameResult_source_check" CHECK (
        ("gameType" = 'LEAGUE' AND "leagueGameId" IS NOT NULL AND
            "playedOn" IS NULL AND "playerCount" IS NULL AND "outcome" IS NULL)
        OR ("gameType" <> 'LEAGUE' AND "leagueGameId" IS NULL)
    ),
    CONSTRAINT "DeckGameResult_opponents_check" CHECK (
        jsonb_typeof("opponents") = 'array' AND jsonb_array_length("opponents") < COALESCE("playerCount", 32)
    )
);

CREATE UNIQUE INDEX "DeckGameResult_ownerUserId_leagueGameId_key"
    ON "DeckGameResult"("ownerUserId", "leagueGameId");
CREATE INDEX "DeckGameResult_ownerUserId_sourceDeckId_versionId_idx"
    ON "DeckGameResult"("ownerUserId", "sourceDeckId", "versionId");
