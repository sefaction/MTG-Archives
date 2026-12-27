-- A version is another list kept inside a deck. The deck itself is the Main list. Existing decks are unchanged.
ALTER TABLE "Deck" ADD COLUMN "mainDeckId" TEXT;
ALTER TABLE "Deck" ADD CONSTRAINT "Deck_mainDeckId_fkey"
  FOREIGN KEY ("mainDeckId") REFERENCES "Deck"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "Deck_mainDeckId_idx" ON "Deck"("mainDeckId");
ALTER TABLE "Deck" ADD CONSTRAINT "Deck_version_private_check"
  CHECK ("mainDeckId" IS NULL OR ("mainDeckId" <> "id" AND "visibility" = 'PRIVATE' AND "folderId" IS NULL));

-- A version belongs to the owner of its Main and has no versions of its own.
CREATE FUNCTION check_deck_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."mainDeckId" IS NOT NULL AND (
    NOT EXISTS (SELECT 1 FROM "Deck" m WHERE m.id = NEW."mainDeckId" AND m."mainDeckId" IS NULL AND m."ownerUserId" = NEW."ownerUserId")
    OR EXISTS (SELECT 1 FROM "Deck" v WHERE v."mainDeckId" = NEW.id)
    OR EXISTS (SELECT 1 FROM "InventoryLocation" WHERE "deckId" = NEW.id)
    OR EXISTS (SELECT 1 FROM "TradeDeckBundle" WHERE "deckId" = NEW.id)
    OR EXISTS (SELECT 1 FROM "CommanderLeagueDeck" WHERE "archiveDeckId" = NEW.id)
  ) THEN
    RAISE EXCEPTION 'A deck version must belong to a Main deck of the same owner and hold no cards of its own.' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW."ownerUserId" <> OLD."ownerUserId"
    AND EXISTS (SELECT 1 FROM "Deck" v WHERE v."mainDeckId" = NEW.id) THEN
    RAISE EXCEPTION 'Separate the versions of a deck before it changes owner.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER deck_version_check BEFORE INSERT OR UPDATE OF "mainDeckId", "ownerUserId" ON "Deck"
  FOR EACH ROW EXECUTE FUNCTION check_deck_version();

-- Real cards, trades and League entries always belong to the Main list.
CREATE FUNCTION refuse_deck_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Deck" WHERE id = to_jsonb(NEW)->>TG_ARGV[0] AND "mainDeckId" IS NOT NULL) THEN
    RAISE EXCEPTION 'A deck version cannot hold real cards, be traded or be entered in a League.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER deck_version_location BEFORE INSERT OR UPDATE OF "deckId" ON "InventoryLocation"
  FOR EACH ROW WHEN (NEW."deckId" IS NOT NULL) EXECUTE FUNCTION refuse_deck_version('deckId');
CREATE TRIGGER deck_version_trade BEFORE INSERT OR UPDATE OF "deckId" ON "TradeDeckBundle"
  FOR EACH ROW WHEN (NEW."deckId" IS NOT NULL) EXECUTE FUNCTION refuse_deck_version('deckId');
CREATE TRIGGER deck_version_league BEFORE INSERT OR UPDATE OF "archiveDeckId" ON "CommanderLeagueDeck"
  FOR EACH ROW EXECUTE FUNCTION refuse_deck_version('archiveDeckId');
