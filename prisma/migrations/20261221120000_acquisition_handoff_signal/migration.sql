BEGIN;
-- A hint only. Queue state and admission stay in their original tables.
CREATE SEQUENCE acquisition_handoff_signal AS bigint CACHE 1 NO CYCLE;
SELECT nextval('acquisition_handoff_signal');

CREATE FUNCTION signal_acquisition_handoff() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Concurrent writers share this lock. A poll cannot remember an empty
  -- scan against the counter from an as-yet uncommitted transaction.
  PERFORM pg_advisory_xact_lock_shared(1347, 1);
  PERFORM nextval('acquisition_handoff_signal');
  RETURN NULL;
END $$;

DO $$
DECLARE source text;
BEGIN
  FOREACH source IN ARRAY ARRAY['AcquisitionProcessingJob','AcquisitionCandidate','AcquisitionRun',
    'AcquisitionSession','AcquisitionCommitMember','AcquisitionPhoto','AcquisitionCaptureSlot',
    'AcquisitionArtifact'] LOOP
    -- A zero-row lease or recovery UPDATE must not wake every replica.
    EXECUTE format('CREATE TRIGGER acquisition_handoff_change AFTER INSERT OR UPDATE OR DELETE
      ON %I FOR EACH ROW EXECUTE FUNCTION signal_acquisition_handoff()', source);
  END LOOP;
END $$;
CREATE TRIGGER acquisition_handoff_player AFTER UPDATE OF active ON "Player"
  FOR EACH ROW WHEN (OLD.active IS DISTINCT FROM NEW.active) EXECUTE FUNCTION signal_acquisition_handoff();
CREATE TRIGGER acquisition_handoff_user AFTER UPDATE OF "isActive", "forcePasswordChange" ON "User"
  FOR EACH ROW WHEN (OLD."isActive" IS DISTINCT FROM NEW."isActive" OR
    OLD."forcePasswordChange" IS DISTINCT FROM NEW."forcePasswordChange") EXECUTE FUNCTION signal_acquisition_handoff();
COMMIT;
