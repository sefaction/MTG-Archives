import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { readCardDrawerRow } from "@/lib/card-drawer-row";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const id = z.string().trim().min(1).max(128).optional();
const target = z.object({
  name: z.string().trim().min(1).max(512), cardId: id, scryfallId: id, oracleId: id,
  setCode: z.string().trim().min(1).max(16).optional(), collectorNumber: z.string().trim().min(1).max(32).optional(),
  finish: z.enum(["NONFOIL", "FOIL", "ETCHED"]).optional(),
}).strict();

// Catalog facts for the shared card drawer (#1437). Card data is public, but
// the drawer's prices follow the viewer's preferred provider when signed in.
export async function GET(request: Request) {
  const input = target.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!input.success) return Response.json({ error: "Invalid card selection." }, { status: 400, headers });
  const viewer = await getCurrentUser();
  const row = await readCardDrawerRow(prisma, input.data, viewer?.preferredPriceProvider);
  if (!row) return Response.json({ error: "That card is not in the catalog." }, { status: 404, headers });
  return Response.json({ row, personal: Boolean(viewer) }, { headers });
}
