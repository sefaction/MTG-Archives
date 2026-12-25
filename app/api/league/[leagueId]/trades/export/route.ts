import { requireLogin } from "@/lib/auth";
import { leagueMonthName } from "@/lib/league-months";
import { readLeagueTradeBoard } from "@/lib/league-trade-board";
import { browseLeagueHistory, leagueTradeLabels } from "@/lib/league-trade-status";
import { buildCsv, csvDownload } from "@/lib/list-csv";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request, { params }: { params: Promise<{ leagueId: string }> }) {
  const user = await requireLogin();
  const { leagueId } = await params;
  const me = await prisma.commanderLeagueMember.findFirst({
    where: { leagueId, userId: user.id, active: true, league: { seasonLocationTypeId: { not: null } } },
    select: { id: true, role: true, user: { select: { playerId: true } }, league: { select: { createdByUserId: true } } },
  });
  if (!me) return Response.json({ error: "League unavailable" }, { status: 404 });
  const { history } = await readLeagueTradeBoard({ leagueId, me, organizer: me.league.createdByUserId === user.id });
  const rows = browseLeagueHistory(history, Object.fromEntries(new URL(request.url).searchParams));
  return csvDownload("league-trade-history.csv", buildCsv(
    ["Trade ID", "League month", "Proposer", "Offered card", "Receiver", "Requested card", "Status", "Proposed at", "Accepted at", "Cancelled at"],
    rows.map((trade) => [trade.id, leagueMonthName(trade.month), trade.proposerName, trade.cardNames[0], trade.receiverName,
      trade.cardNames[1], leagueTradeLabels[trade.state], trade.proposedAt.toISOString(), trade.acceptedAt?.toISOString(), trade.cancelledAt?.toISOString()]),
  ));
}
