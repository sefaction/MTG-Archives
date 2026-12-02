ALTER TABLE "User"
  ADD COLUMN "defaultCardView" TEXT,
  ADD COLUMN "scanOnlyWithSpace" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "moveOnlyWithSpace" BOOLEAN NOT NULL DEFAULT false;
