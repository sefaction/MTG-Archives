-- Private snapshots stay with the member across deck edits, trades and deletion.
CREATE TABLE "ConnectorSimulation" (
    "id" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "sourceDeckId" TEXT NOT NULL,
    "summary" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ConnectorSimulation_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ConnectorSimulation_ownerUserId_fkey" FOREIGN KEY ("ownerUserId")
        REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "ConnectorSimulation_ownerUserId_createdAt_id_idx"
    ON "ConnectorSimulation"("ownerUserId", "createdAt", "id");
CREATE INDEX "ConnectorSimulation_ownerUserId_sourceDeckId_createdAt_id_idx"
    ON "ConnectorSimulation"("ownerUserId", "sourceDeckId", "createdAt", "id");
