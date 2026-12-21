BEGIN;
-- A non-cycling sequence is an invalidation signal, never an inventory fact.
-- A rollback can cost one cache miss. Do not cache sequence values per backend.
CREATE SEQUENCE inventory_browse_revision AS bigint NO CYCLE CACHE 1;

CREATE FUNCTION inventory_browse_changed() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Writers share the lock. A reader probes it only during a standalone
  -- statement before opening its snapshot, never while loading the page.
  PERFORM pg_advisory_xact_lock_shared(1111, 1174);
  PERFORM nextval('inventory_browse_revision');
  RETURN NULL;
END $$;

DO $$
DECLARE source text;
BEGIN
  FOREACH source IN ARRAY ARRAY['InventoryItem','InventoryLocation','Card','CardQueryText',
      'Trade','TradeLine','LeagueOpeningCopy','CommanderLeague','CommanderLeagueLocation'] LOOP
    EXECUTE format('CREATE TRIGGER inventory_browse_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE
      ON %I FOR EACH STATEMENT EXECUTE FUNCTION inventory_browse_changed()', source);
  END LOOP;
END $$;
COMMIT;
