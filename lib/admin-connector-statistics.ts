import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import { connectorAccess, ConnectorAuthorizationError } from "./scan-connector-auth";
import { connectorChallenge } from "./scan-connector-http";

const scopes = ["archive:read", "admin:statistics:read"];
type Counts = {
  copies: number; distinctCards: number; printings: number;
  openBatches: number; unresolvedScans: number; readyBatches: number;
};
type Row = Counts & { playerId: string | null; displayName: string | null };

// Aggregate stock and batches separately. Joining candidate rows to inventory
// would multiply quantities. Global distinct counts must span owner boundaries.
async function statistics(tx: Prisma.TransactionClient, afterId: string | undefined, limit: number) {
  const data = await tx.$queryRaw<Row[]>`
    WITH owners AS (
      SELECT id, "displayName" FROM "Player" WHERE active
    ), collection AS (
      SELECT i."currentOwnerId" AS owner, SUM(i.quantity)::bigint AS copies,
        COUNT(DISTINCT lower(c.name)) AS names, COUNT(DISTINCT i."cardId") AS printings
      FROM "InventoryItem" i JOIN owners p ON p.id=i."currentOwnerId"
      JOIN "Card" c ON c.id=i."cardId" WHERE i.quantity>0
      GROUP BY GROUPING SETS ((i."currentOwnerId"), ())
    ), batches AS (
      SELECT s."ownerPlayerId" AS owner, s.phase, COUNT(c.id) AS pending,
        COUNT(c.id) FILTER (WHERE COALESCE(c.review->>'cardId','')='' OR COALESCE(c.review->>'condition','')=''
          OR COALESCE(c.review->>'language','')='' OR COALESCE(c.review->>'finish','UNKNOWN')='UNKNOWN') AS unresolved,
        l.id IS NOT NULL AND NOT EXISTS (
          SELECT FROM "ScannerRun" sr WHERE sr."acquisitionRunId"=r.id AND NOT (
            sr.status IN ('DRAINED','CANCELLED_BEFORE_START') OR
            sr.status='ERROR' AND sr.outcome IS NOT NULL AND sr.outcome<>'null'::jsonb)
        ) AS settled
      FROM "AcquisitionSession" s JOIN owners p ON p.id=s."ownerPlayerId"
      JOIN "AcquisitionRun" r ON r."sessionId"=s.id
      LEFT JOIN "InventoryLocation" l ON l.id=s."locationId" AND l.active AND l.kind='NORMAL'
        AND NOT l."systemManaged" AND l."ownerPlayerId"=p.id
      LEFT JOIN "AcquisitionCandidate" c ON c."runId"=r.id AND NOT c.excluded AND NOT c.ignored
        AND NOT EXISTS (SELECT FROM "AcquisitionCommitMember" m WHERE m."candidateId"=c.id)
      WHERE s."deletedAt" IS NULL AND s."trashedAt" IS NULL AND s."cancelledAt" IS NULL
        AND s.phase<>'CANCELLED' AND r."providerId" IN ('phone-photo-v1','windows-scanner-simplex-v1')
      GROUP BY s.id, r.id, l.id
    ), backlog AS (
      SELECT owner, COUNT(*) FILTER (WHERE phase<>'COMPLETE' OR pending>0) AS open,
        SUM(unresolved) AS unresolved,
        COUNT(*) FILTER (WHERE settled AND phase='COMPLETE' AND pending>0 AND unresolved=0) AS ready
      FROM batches GROUP BY GROUPING SETS ((owner), ())
    ), page AS (
      SELECT id, "displayName" FROM owners WHERE id>${afterId ?? ""} ORDER BY id LIMIT ${limit+1}
    )
    SELECT p.id AS "playerId", p."displayName",
      COALESCE(i.copies,0) AS copies, COALESCE(i.names,0) AS "distinctCards", COALESCE(i.printings,0) AS printings,
      COALESCE(b.open,0) AS "openBatches", COALESCE(b.unresolved,0)::bigint AS "unresolvedScans",
      COALESCE(b.ready,0) AS "readyBatches"
    FROM (SELECT * FROM page UNION ALL SELECT NULL, NULL) p
    LEFT JOIN collection i ON i.owner IS NOT DISTINCT FROM p.id
    LEFT JOIN backlog b ON b.owner IS NOT DISTINCT FROM p.id
    ORDER BY p.id NULLS FIRST`;
  const [overall, ...rows] = data.map(row => ({
    playerId: row.playerId, displayName: row.displayName,
    copies: Number(row.copies), distinctCards: Number(row.distinctCards), printings: Number(row.printings),
    openBatches: Number(row.openBatches), unresolvedScans: Number(row.unresolvedScans), readyBatches: Number(row.readyBatches),
  }));
  const [clock] = await tx.$queryRaw<{ asOf: Date }[]>`SELECT transaction_timestamp() AS "asOf"`;
  return {
    asOf: clock.asOf, overall, rows: rows.slice(0, limit),
    nextAfterId: rows.length > limit ? rows[limit - 1].playerId : null,
    coverage: "Active players, positive stock, distinct card names and printing IDs. Totals span every page. Each request uses a new snapshot.",
    backlog: "Open phone and scanner batches exclude cancelled, deleted and trashed batches. Unresolved counts uncommitted, non-ignored, included scans missing printing or attributes. Ready means capture complete, settled, assigned storage and all remaining scans confirmed. Recheck capacity and eligibility before committing.",
  };
}

export function registerAdminStatistics(server: McpServer, db: PrismaClient, token: string) {
  server.registerTool("get_admin_statistics", {
    description: "Read collection and pending scan totals across active players. Page through rows without adding the overall counts together.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    _meta: { securitySchemes: [{ type: "oauth2", scopes }] },
    inputSchema: { afterId: z.string().min(1).max(200).optional(), limit: z.number().int().min(1).max(100).default(25) },
  }, async ({ afterId, limit }) => {
    try {
      const result = await db.$transaction(async tx => {
        await connectorAccess(tx, token, scopes);
        return statistics(tx, afterId, limit);
      }, { isolationLevel: "RepeatableRead", timeout: 15000 });
      return { content: [{ type: "text" as const, text: JSON.stringify(result) }] };
    } catch (error) {
      return {
        isError: true, content: [{ type: "text" as const, text: "Statistics unavailable. An administrator must authorize collection and scan totals." }],
        ...(error instanceof ConnectorAuthorizationError ? { _meta: { "mcp/www_authenticate": [connectorChallenge(error.scopes)] } } : {}),
      };
    }
  });
}
