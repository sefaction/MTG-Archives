import { scanOwner } from "@/lib/scan-owner";
import { prisma } from "@/lib/prisma";
import { acquisitionActor, acquisitionError } from "@/lib/acquisition-api";
import { scannerTransaction } from "@/lib/scanner-store";
import { readScannerCapacitySnapshot } from "@/lib/scanner-capacity";
import { z } from "zod";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const actor = await acquisitionActor(request), params = new URL(request.url).searchParams;
    const locationId = z.string().min(1).max(200).parse(params.get("location"));
    const section = z.string().max(100).parse(params.get("section") ?? "");
    const capacity = await scannerTransaction(prisma, async tx => {
      const ownerPlayerId = await scanOwner(tx, actor, params.get("ownerPlayerId") ?? undefined);
      return readScannerCapacitySnapshot(tx, { locationId, section, ownerPlayerId });
    });
    return Response.json({ locationId, section, remaining: capacity.remaining,
      pendingSection: capacity.pendingSection, pendingTotal: capacity.pendingTotal,
      destination: capacity.destination }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return acquisitionError(error); }
}
