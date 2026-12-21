import assert from "node:assert/strict";
import { PrismaClient, type Prisma } from "@prisma/client";
import { tradeVisibilityWhere, tradeViewWhere } from "../../lib/trade-browse";

type Plan = { "Node Type": string; "Index Name"?: string; "Actual Rows": number; Plans?: Plan[] };

function flatten(node: Plan): Plan[] {
  return [node, ...(node.Plans ?? []).flatMap(flatten)];
}

async function explain(tx: Prisma.TransactionClient, label: string, query: Prisma.QueryEvent | undefined, indexes: string[]) {
  // Replay only SELECTs generated below by Prisma with the same bound parameters.
  assert(query && query.query.startsWith("SELECT "), "expected a Prisma SELECT for " + label);
  const [row] = await tx.$queryRawUnsafe<Array<{ "QUERY PLAN": Array<{ Plan: Plan }> }>>(
    "EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) " + query.query, ...JSON.parse(query.params));
  const nodes = flatten(row["QUERY PLAN"][0].Plan);
  console.log(label, nodes.map(node => [node["Node Type"], node["Index Name"], node["Actual Rows"]].filter(x => x != null).join(" ")).join(", "));
  for (const name of indexes) {
    assert(nodes.some(node => node["Index Name"] === name && node["Actual Rows"] > 0), label + " should use " + name);
  }
}

// Called from trade-audit-history only after verifying the disposable hosted database.
export async function verifyTradeIndexPlans() {
  const db = new PrismaClient({ log: [{ emit: "event", level: "query" }] });
  const queries: Prisma.QueryEvent[] = [];
  db.$on("query", query => queries.push(query));
  const rollback = new Error("Roll back the synthetic trade list");
  try {
    await db.$transaction(async tx => {
      assert.equal(await tx.trade.count(), 0);
      await tx.player.createMany({ data: ["a", "b", "c", "d"].map(key => ({
        id: "plan-" + key, name: "plan-" + key, displayName: "plan-" + key,
      })) });
      // Four uneven participants. Most trades have closed. The fourth player
      // has appeared in both roles and has multiple pages of history.
      await tx.$executeRaw`INSERT INTO "Trade" (id, "proposerPlayerId", "receiverPlayerId", status, "proposedAt", "updatedAt")
        SELECT 'trade-' || i,
          CASE WHEN i % 100 = 1 THEN 'plan-d' WHEN i % 3 = 0 THEN 'plan-c' ELSE 'plan-a' END,
          CASE WHEN i % 100 = 2 THEN 'plan-d' ELSE 'plan-b' END,
          (CASE WHEN i % 101 = 0 THEN 'PROPOSED' WHEN i % 11 = 0 THEN 'DECLINED' ELSE 'COMPLETED' END)::"TradeStatus",
          now() - i * interval '1 minute', now()
        FROM generate_series(1, 12000) i`;
      await tx.$executeRaw`INSERT INTO "TradeEvent" (id, "tradeId", "eventType", "createdAt")
        SELECT id || '-' || n, id, 'event-' || n, "proposedAt" + n * interval '1 second'
        FROM "Trade" CROSS JOIN generate_series(1, 3) n`;
      await tx.$executeRaw`ANALYZE "Trade"`;
      await tx.$executeRaw`ANALYZE "TradeEvent"`;
      const orderBy = [{ proposedAt: "desc" }, { id: "desc" }] satisfies Prisma.TradeOrderByWithRelationInput[];
      const selectFrom = (table: "Trade" | "TradeEvent") =>
        queries.find(event => event.query.includes('FROM "public"."' + table + '"'));
      queries.length = 0;
      const history = await tx.trade.findMany({
        where: tradeViewWhere(tradeVisibilityWhere(false, "plan-d"), { view: "history" }),
        take: 25, skip: 25, orderBy, include: { events: { orderBy: { createdAt: "asc" } } },
      });
      assert.equal(history.length, 25);
      assert(history.every(row => row.events.length === 3));
      await explain(tx, "Member history", selectFrom("Trade"), ["Trade_proposerPlayerId_idx", "Trade_receiverPlayerId_idx"]);
      await explain(tx, "Trade events", selectFrom("TradeEvent"), ["TradeEvent_tradeId_createdAt_idx"]);
      queries.length = 0;
      const active = await tx.trade.findMany({
        where: tradeViewWhere(tradeVisibilityWhere(true, null), { view: "active" }), orderBy,
      });
      assert.equal(active.length, 118);
      await explain(tx, "Active trades", selectFrom("Trade"), ["Trade_status_proposedAt_id_idx"]);
      throw rollback;
    }, { timeout: 60_000 });
  } catch (error) {
    if (error !== rollback) throw error;
  } finally {
    await db.$disconnect();
  }
}
