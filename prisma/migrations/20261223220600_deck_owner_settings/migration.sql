-- Neither private intent nor stand-in counts are a property of a traded deck.
CREATE TABLE "DeckOwnerSettings" (
  "ownerUserId" TEXT NOT NULL REFERENCES "User"(id) ON UPDATE CASCADE ON DELETE CASCADE,
  "deckId" TEXT NOT NULL REFERENCES "Deck"(id) ON UPDATE CASCADE ON DELETE CASCADE,
  preferences JSONB NOT NULL,
  PRIMARY KEY ("ownerUserId", "deckId")
);
CREATE INDEX "DeckOwnerSettings_deckId_idx" ON "DeckOwnerSettings" ("deckId");

CREATE TABLE "DeckProxyCount" (
  "ownerUserId" TEXT NOT NULL REFERENCES "User"(id) ON UPDATE CASCADE ON DELETE CASCADE,
  "deckCardId" TEXT NOT NULL REFERENCES "DeckCard"(id) ON UPDATE CASCADE ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  PRIMARY KEY ("ownerUserId", "deckCardId")
);
CREATE INDEX "DeckProxyCount_deckCardId_idx" ON "DeckProxyCount" ("deckCardId");
