import { NextResponse } from "next/server";
import { getAccessScope, getCurrentUser } from "@/lib/auth";
import { readInventoryList } from "@/lib/inventory-list";
import { leagueInventoryScope } from "@/lib/league-inventory-scope";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const params = new URL(request.url).searchParams;
  if (params.has("leagueId")) {
    const season = await leagueInventoryScope(params.get("leagueId") ?? "", user.id);
    if (!season) return NextResponse.json({ error: "League unavailable" }, { status: 404 });
    return NextResponse.json(await readInventoryList(params, user, false, season));
  }
  const accessScope = await getAccessScope(user);
  return NextResponse.json(await readInventoryList(params, user, accessScope?.mode === "admin"));
}
