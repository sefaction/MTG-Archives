import { cardNameContains } from "@/lib/card-name-search";
import { NextRequest } from "next/server";
import { requireLogin } from "@/lib/auth";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const user = await requireLogin();
  const params = request.nextUrl.searchParams;
  const member = await prisma.commanderLeagueMember.findFirst({
    where: {
      leagueId: params.get("leagueId") ?? "",
      userId: user.id,
      active: true,
      league: { seasonLocationTypeId: { not: null } },
    },
    select: { id: true },
  });
  if (!member) return Response.json([], { status: 403 });
  const q = (params.get("q") ?? "").trim().slice(0, 160);
  if (q.length < 2) return Response.json([]);
  const [name, set = "", number = ""] = q.split("|").map((part) => part.trim());
  const where = {
    OR: [{ digital: false }, { digital: null }],
    ...cardNameContains(name),
    ...(number ? { collectorNumber: number } : {}),
  };
  const find = (setCode: Prisma.CardWhereInput) => prisma.card.findMany({
    where: { AND: [where, setCode] },
    select: {
      id: true,
      name: true,
      setCode: true,
      collectorNumber: true,
      lang: true,
      imageUri: true,
      finishes: true,
    },
    orderBy: [
      { name: "asc" },
      { releasedAt: "desc" },
      { collectorNumber: "asc" },
      { id: "asc" },
    ],
    take: 100,
  });
  if (set) return Response.json(await find({ setCode: { equals: set, mode: "insensitive" } }));
  // The month's own sets first: those are the packs being opened. A product name matches no set.
  const prefer = (params.get("preferSet") ?? "").slice(0, 600).split(",").map((code) => code.trim()).filter(Boolean);
  if (!prefer.length) return Response.json(await find({}));
  const [first, rest] = await Promise.all([
    find({ setCode: { in: prefer, mode: "insensitive" } }),
    find({ setCode: { notIn: prefer, mode: "insensitive" } }),
  ]);
  return Response.json([...first, ...rest].slice(0, 100));
}
