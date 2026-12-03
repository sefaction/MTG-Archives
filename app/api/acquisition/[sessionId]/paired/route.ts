import { prisma } from "@/lib/prisma";
import { acquisitionActor, acquisitionError } from "@/lib/acquisition-api";
import {
  readPairedScanBatch,
  searchPairedCatalog,
} from "@/lib/paired-scan-service";
import { confirmPairedScan, pairedReviewInput } from "@/lib/paired-scan-review";
import { z } from "zod";
import { recoverPairedScan } from "@/lib/paired-scan-recovery";
import { saveAcquisitionReview } from "@/lib/acquisition-store";
type Context = { params: Promise<{ sessionId: string }> };
export async function GET(request: Request, context: Context) {
  try {
    const actor = await acquisitionActor(request),
      { sessionId } = await context.params,
      q = new URL(request.url).searchParams;
    return Response.json(
      q.has("query")
        ? await searchPairedCatalog(prisma, actor, sessionId, {
            query: q.get("query") ?? "",
            set: q.get("set") ?? "",
            collector: q.get("collector") ?? "",
            language: q.get("language") ?? "",
          })
        : await readPairedScanBatch(
            prisma,
            actor,
            sessionId,
            q.get("page") ?? 0,
            q.get("entry") === "1",
          ),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return acquisitionError(error);
  }
}
export async function POST(request: Request, context: Context) {
  try {
    const actor = await acquisitionActor(request),
      { sessionId } = await context.params,
      body = await request.json();
    if (body.action === "confirm-many") {
      const input = z
        .object({
          action: z.literal("confirm-many"),
          reviews: z.array(pairedReviewInput).min(1).max(12),
        })
        .strict()
        .parse(body);
      if (
        new Set(input.reviews.map((review) => review.slotId)).size !==
          input.reviews.length ||
        new Set(input.reviews.map((review) => review.requestKey)).size !==
          input.reviews.length
      )
        throw Error("Choose each physical item once per batch confirmation.");
      // Each immutable subrequest has its own durable receipt. Retrying the
      // complete array resumes after any acknowledged or lost-reply prefix.
      for (const review of input.reviews)
        await confirmPairedScan(prisma, actor, sessionId, review);
      return Response.json(
        { count: input.reviews.length },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const result =
      body.action === "region" || body.action === "scanner-layout"
        ? await saveAcquisitionReview(prisma, actor, sessionId, body)
        : body.action === "confirm"
          ? await confirmPairedScan(
              prisma,
              actor,
              sessionId,
              (({ action: _action, ...input }) => input)(body),
            )
          : await recoverPairedScan(prisma, actor, sessionId, body);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return acquisitionError(error);
  }
}
