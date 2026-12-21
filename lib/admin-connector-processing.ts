import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { PrismaClient } from "@prisma/client";
import { connectorAccess, ConnectorAuthorizationError } from "./scan-connector-auth";
import { connectorChallenge } from "./scan-connector-http";

const scopes = ["archive:read", "admin:processing:read"];

export function registerAdminProcessingTool(server: McpServer, db: PrismaClient, token: string) {
  server.registerTool("get_admin_processing_health", {
    description: "Read archive-wide scan processing job counts by stage and status and the latest catalog refresh. Counts are retained job records, not unique scans or cards. Queue counts cannot establish whether a worker is running.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    _meta: { securitySchemes: [{ type: "oauth2", scopes }] },
    inputSchema: {},
  }, async () => {
    try {
      const result = await db.$transaction(async tx => {
        await connectorAccess(tx, token, scopes);
        const jobs = await tx.acquisitionProcessingJob.groupBy({
          by: ["stage", "status"], orderBy: [{ stage: "asc" }, { status: "asc" }],
          _count: { _all: true }, _max: { updatedAt: true },
        });
        const latestCatalogRefresh = await tx.acquisitionCatalogRefresh.findFirst({
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          select: {
            status: true, sourceUpdatedAt: true, expectedRows: true, processedRows: true,
            createdCards: true, updatedCards: true, preservedCards: true,
            createdAt: true, updatedAt: true, completedAt: true,
          },
        });
        return {
          totalJobs: jobs.reduce((sum, job) => sum + job._count._all, 0),
          jobs: jobs.map(job => ({
            stage: job.stage, status: job.status, count: job._count._all, lastUpdated: job._max.updatedAt,
          })),
          latestCatalogRefresh,
        };
      }, { isolationLevel: "RepeatableRead" });
      return { content: [{ type: "text" as const, text: JSON.stringify(result) }] };
    } catch (error) {
      if (error instanceof ConnectorAuthorizationError) {
        return {
          isError: true, content: [{ type: "text" as const, text: "An administrator must authorize processing health in Admin Mode." }],
          _meta: { "mcp/www_authenticate": [connectorChallenge(error.scopes)] },
        };
      }
      return { isError: true, content: [{ type: "text" as const, text: "Processing health is unavailable." }] };
    }
  });
}
