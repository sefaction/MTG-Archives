BEGIN;

-- A freshness hint, never the catalog identity. The snapshot loader still hashes
-- the entire ordered projection for every changed or uncertain generation.
CREATE SEQUENCE recognition_catalog_signal AS bigint CACHE 1 NO CYCLE;
SELECT nextval('recognition_catalog_signal');

CREATE FUNCTION signal_recognition_catalog() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Writers can overlap. Until the last commits or aborts, no reader may
  -- remember the (non-transactional) sequence value as an observed generation.
  PERFORM pg_advisory_xact_lock_shared(1390, 1);
  PERFORM nextval('recognition_catalog_signal');
  RETURN NULL;
END $$;

-- One increment per statement, including COPY and bulk refresh. False positives
-- (a no-op UPDATE or a rollback) are safe. No price or stock updates here.
CREATE TRIGGER recognition_catalog_change
AFTER INSERT OR DELETE OR TRUNCATE OR UPDATE OF
  id, "scryfallId", name, "printedName", "cardFaces", "setCode", "collectorNumber",
  lang, digital, layout
ON "Card" FOR EACH STATEMENT EXECUTE FUNCTION signal_recognition_catalog();
ALTER TABLE "Card" ENABLE ALWAYS TRIGGER recognition_catalog_change;
COMMIT;
