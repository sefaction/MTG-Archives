-- Tags a player puts on a card inside one deck.
ALTER TABLE "DeckCard" ADD COLUMN "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Every change to a deck list, whichever tool made it. All changes of one transaction share a batch.
CREATE TABLE "DeckCardChange" (
  "id" BIGSERIAL PRIMARY KEY,
  "deckId" TEXT NOT NULL REFERENCES "Deck"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "batch" TEXT NOT NULL,
  "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "rowId" TEXT NOT NULL,
  "before" JSONB,
  "after" JSONB,
  "isUndo" BOOLEAN NOT NULL DEFAULT false,
  "undone" BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX "DeckCardChange_deckId_id_idx" ON "DeckCardChange"("deckId", "id");

CREATE FUNCTION record_deck_card_change() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  old_row JSONB := CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END;
  new_row JSONB := CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END;
  deck TEXT := CASE WHEN TG_OP = 'DELETE' THEN OLD."deckId" ELSE NEW."deckId" END;
BEGIN
  IF TG_OP = 'UPDATE' AND old_row - 'updatedAt' = new_row - 'updatedAt' THEN RETURN NULL; END IF;
  -- Deleting a whole deck removes its cards too. Its history goes with it.
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM "Deck" WHERE id = deck) THEN RETURN NULL; END IF;
  INSERT INTO "DeckCardChange" ("deckId", "batch", "rowId", "before", "after", "isUndo")
  VALUES (deck, pg_current_xact_id()::text || ':' || extract(epoch FROM transaction_timestamp())::text,
    COALESCE(new_row, old_row)->>'id', old_row, new_row, COALESCE(current_setting('app.deck_undo', true), '') = 'on');
  RETURN NULL;
END $$;
CREATE TRIGGER deck_card_change AFTER INSERT OR UPDATE OR DELETE ON "DeckCard"
  FOR EACH ROW EXECUTE FUNCTION record_deck_card_change();
