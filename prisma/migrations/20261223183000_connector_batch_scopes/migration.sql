-- Existing grants are unchanged. Batch management and aggregate reporting
-- require new consent, independently of all-user scan review.
ALTER TABLE "ScanConnectorGrant"
  DROP CONSTRAINT "ScanConnectorGrant_scopes_check",
  ADD CONSTRAINT "ScanConnectorGrant_scopes_check" CHECK (
    "scopes" <@ ARRAY['scans:read','scans:confirm','scans:all-users','archive:read','archive:write',
      'admin:users:read','admin:deliveries:read','admin:processing:read',
      'scans:manage','admin:scans:manage','admin:statistics:read']::text[]
    AND ("scopes" && ARRAY['scans:read','archive:read']::text[])
    AND (NOT ("scopes" && ARRAY['scans:confirm','scans:all-users']::text[]) OR 'scans:read' = ANY("scopes"))
    AND (NOT ("scopes" && ARRAY['archive:write','admin:users:read','admin:deliveries:read',
      'admin:processing:read','admin:statistics:read']::text[]) OR 'archive:read' = ANY("scopes"))
    AND (NOT 'scans:manage' = ANY("scopes") OR "scopes" @> ARRAY['scans:read','archive:read','archive:write']::text[])
    AND (NOT 'admin:scans:manage' = ANY("scopes") OR "scopes" @> ARRAY['scans:manage','scans:all-users']::text[])
  );
