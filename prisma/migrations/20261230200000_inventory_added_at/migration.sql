-- "createdAt" is when a stack's row was made, which is also what a split, partial
-- move or deck commit does to old cards. "addedAt" is when its copies last joined
-- the owner's collection.
ALTER TABLE "InventoryItem" ADD COLUMN "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Existing stacks start from their own row date.
CREATE TEMP TABLE added_at_split AS
SELECT DISTINCT ON (child.id) child.id AS child, parent.id AS parent
FROM "InventoryAuditLog" a
JOIN "InventoryItem" child ON child.id = a."inventoryItemId"
CROSS JOIN LATERAL (VALUES
  (1, a."beforeJson"->>'createdFromDeckInventoryItemId'),
  (2, a."afterJson"->>'splitSourceInventoryItemId'),
  (3, a."afterJson"->>'sourceInventoryItemId'),
  (4, a."beforeJson"->>'inventoryItemId'),
  (5, a."beforeJson"->>'id')
) AS source(rank, id)
JOIN "InventoryItem" parent ON parent.id = source.id
WHERE parent.id <> child.id
  -- Only the record written with the row itself describes where it came from.
  AND a."createdAt" BETWEEN child."createdAt" - INTERVAL '1 minute' AND child."createdAt" + INTERVAL '1 minute'
  AND parent."createdAt" < child."createdAt"
  AND parent."currentOwnerId" = child."currentOwnerId"
  AND a."changeType" NOT IN ('trade_completed', 'trade_deck_completed', 'card_received', 'inventory_added', 'import_committed', 'acquisition_committed')
ORDER BY child.id, source.rank, a."createdAt", a.id;

-- Later additions to a stack that already existed. Undone ones do not count.
CREATE TEMP TABLE added_at_event AS
SELECT a."inventoryItemId" AS id, a."createdAt" AS at
FROM "InventoryAuditLog" a JOIN "InventoryItem" i ON i.id = a."inventoryItemId"
WHERE a."changeType" IN ('inventory_added', 'import_committed', 'acquisition_committed')
  AND NOT EXISTS (SELECT 1 FROM "InventoryAuditLog" u WHERE u."inventoryItemId" = a."inventoryItemId"
    AND (u."afterJson"->>'undoOfAuditId' = a.id
      OR (u."changeType" = 'import_undo' AND u."afterJson"->>'importBatchItemId' = a."afterJson"->>'importBatchItemId')))
UNION ALL
-- A whole deck or League copy changes owner without a new row.
SELECT a."inventoryItemId", a."createdAt"
FROM "InventoryAuditLog" a JOIN "InventoryItem" i ON i.id = a."inventoryItemId"
WHERE a."changeType" IN ('trade_deck_completed', 'league_trade_accepted')
  AND a."afterJson"->>'currentOwnerId' = i."currentOwnerId"
UNION ALL
-- Imports from before each row kept its own record.
SELECT r."inventoryItemId", b."createdAt"
FROM "ImportBatchItem" r JOIN "ImportBatch" b ON b.id = r."importBatchId"
WHERE r."inventoryItemId" IS NOT NULL AND r."updatedExistingInventoryItem" AND r.status = 'imported';

CREATE INDEX ON added_at_event (id, at);
ANALYZE added_at_split;
ANALYZE added_at_event;

WITH RECURSIVE lineage AS (
  SELECT child AS id, parent AS ancestor, 1 AS depth FROM added_at_split
  UNION ALL
  SELECT l.id, s.parent, l.depth + 1 FROM lineage l JOIN added_at_split s ON s.child = l.ancestor WHERE l.depth < 50
), inherited AS (
  -- A split takes the oldest row date in its line, or a later addition made to that line before the split.
  SELECT l.id, GREATEST(min(p."createdAt"), max(e.at)) AS at
  FROM lineage l
  JOIN "InventoryItem" child ON child.id = l.id
  JOIN "InventoryItem" p ON p.id = l.ancestor
  LEFT JOIN added_at_event e ON e.id = l.ancestor AND e.at <= child."createdAt"
  GROUP BY l.id
), additions AS (
  SELECT id, max(at) AS at FROM added_at_event GROUP BY id
)
UPDATE "InventoryItem" i SET "addedAt" = GREATEST(COALESCE(h.at, i."createdAt"), a.at)
FROM "InventoryItem" own LEFT JOIN inherited h ON h.id = own.id LEFT JOIN additions a ON a.id = own.id
WHERE own.id = i.id;

DROP TABLE added_at_split, added_at_event;
