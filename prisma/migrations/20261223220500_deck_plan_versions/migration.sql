ALTER TABLE "DeckCard" ADD COLUMN "requestedFinish" "FoilStatus";

CREATE TABLE "DeckPlanVersion" (
    "id" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "sourceDeckId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "deckName" TEXT NOT NULL,
    "format" "DeckFormat" NOT NULL,
    "rows" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DeckPlanVersion_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "DeckPlanVersion_ownerUserId_fkey" FOREIGN KEY ("ownerUserId")
        REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "DeckPlanVersion_ownerUserId_sourceDeckId_createdAt_id_idx"
    ON "DeckPlanVersion"("ownerUserId", "sourceDeckId", "createdAt", "id");
