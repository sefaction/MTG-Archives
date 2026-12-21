BEGIN;
-- A writer only updates its own backend's row. Concurrent inventory writes
-- never need a common generation lock. A rolled-back change rolls back its
-- marker as well. Readers compare the whole visible set, not max(revision).
CREATE TABLE inventory_browse_revision (
  backend integer PRIMARY KEY,
  revision uuid NOT NULL DEFAULT gen_random_uuid()
);

CREATE FUNCTION inventory_browse_changed() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- One marker per transaction also covers catalog imports issuing many
  -- statements. Only committed snapshots from other transactions are cached.
  IF EXISTS (SELECT FROM inventory_browse_revision WHERE backend = pg_backend_pid()
             AND xmin = pg_current_xact_id_if_assigned()::xid) THEN RETURN NULL; END IF;
  UPDATE inventory_browse_revision SET revision = gen_random_uuid() WHERE backend = pg_backend_pid();
  IF NOT FOUND THEN
    INSERT INTO inventory_browse_revision (backend) VALUES (pg_backend_pid());
    -- Retire disconnected writers when a new backend first writes. Never
    -- wait behind a writer or discard another live backend's marker.
    DELETE FROM inventory_browse_revision WHERE backend IN (
      SELECT backend FROM inventory_browse_revision
      WHERE backend <> pg_backend_pid()
        AND NOT EXISTS (SELECT FROM pg_stat_activity WHERE pid = backend)
      FOR UPDATE SKIP LOCKED
    );
  END IF;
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
