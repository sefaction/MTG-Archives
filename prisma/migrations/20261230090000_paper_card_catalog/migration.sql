-- Set on cards loaded only so the site knows every paper card. Cleared once someone uses the card.
ALTER TABLE "Card" ADD COLUMN "catalogOnly" BOOLEAN NOT NULL DEFAULT false;

-- One row: when to look for new cards next, and how the last look went.
CREATE TABLE "PaperCardUpdate" (
    "id" INTEGER NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'WAITING',
    "nextCheckAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastCheckedAt" TIMESTAMP(3),
    "setCounts" JSONB NOT NULL DEFAULT '{}',
    "fileNeededAt" TIMESTAMP(3),
    "loadedFileAt" TIMESTAMP(3),
    "lastAdded" INTEGER NOT NULL DEFAULT 0,
    "totalAdded" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PaperCardUpdate_pkey" PRIMARY KEY ("id")
);
