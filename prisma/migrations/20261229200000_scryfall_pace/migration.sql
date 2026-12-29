-- One row. Times are milliseconds since 1970 by this database's clock.
CREATE TABLE "ScryfallPace" (
    "id" INTEGER NOT NULL,
    "nextRequestAt" BIGINT NOT NULL DEFAULT 0,
    "nextSearchAt" BIGINT NOT NULL DEFAULT 0,
    "pausedUntil" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "ScryfallPace_pkey" PRIMARY KEY ("id")
);
