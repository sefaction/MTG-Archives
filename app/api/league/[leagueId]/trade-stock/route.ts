import { requireLogin } from "@/lib/auth";
import { leagueInventoryScope } from "@/lib/league-inventory-scope";
import { leagueTradeStock } from "@/lib/league-trade-stock";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ leagueId: string }> },
) {
  const user = await requireLogin();
  const season = await leagueInventoryScope((await params).leagueId, user.id);
  if (!season)
    return Response.json({ error: "League unavailable" }, { status: 404 });
  const p = new URL(request.url).searchParams,
    month = Number(p.get("month")),
    query = (p.get("q") ?? "").trim().slice(0, 160);
  const owner = p.get("ownerId") ?? "";
  if (
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12 ||
    query.length < 2 ||
    !season.members.some((m) => m.user.playerId === owner)
  )
    return Response.json({ items: [] });
  return Response.json({
    items: await leagueTradeStock(
      season,
      month,
      owner,
      { query },
      user.preferredPriceProvider,
    ),
  });
}
