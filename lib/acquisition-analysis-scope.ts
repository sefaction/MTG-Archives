import { Prisma } from "@prisma/client";
import {
  acquisitionManualAnalysisSchema,
  sameAcquisitionManualRegion,
  type AcquisitionManualAnalysis,
} from "./acquisition-manual-region";
import { z } from "zod";

const pairedAnalyses = z
  .object({
    version: z.literal(2),
    photos: z.record(z.string().uuid(), acquisitionManualAnalysisSchema),
  })
  .strict();
export function withAcquisitionPhotoAnalysis(
  current: unknown,
  intent: AcquisitionManualAnalysis,
  paired: boolean,
) {
  if (!paired) return intent;
  const previous = pairedAnalyses.safeParse(current);
  const single = acquisitionManualAnalysisSchema.safeParse(current);
  const photos = previous.success
    ? previous.data.photos
    : single.success
      ? { [single.data.photoId]: single.data }
      : {};
  return {
    version: 2,
    photos: Object.fromEntries(
      Object.entries({ ...photos, [intent.photoId]: intent }).map(
        ([id, value]) => [
          id,
          { ...value, candidateRevision: intent.candidateRevision },
        ],
      ),
    ),
  };
}

// A repair is a separate analysis instruction, never a replacement human review.
export function acquisitionAnalysisForPhoto(
  candidate: { manualAnalysis: unknown },
  photo: {
    id: string;
    digest: string;
    generation: number;
  },
): AcquisitionManualAnalysis | null {
  const paired = pairedAnalyses.safeParse(candidate.manualAnalysis);
  const parsed = acquisitionManualAnalysisSchema.safeParse(
    paired.success ? paired.data.photos[photo.id] : candidate.manualAnalysis,
  );
  return parsed.success &&
    parsed.data.photoId === photo.id &&
    parsed.data.digest === photo.digest &&
    parsed.data.generation === photo.generation
    ? parsed.data
    : null;
}

// These predicates are deliberately fixed to the queue's c/j aliases. Source
// preparation is immutable and has no repair envelope; downstream jobs do.
const intent = Prisma.sql`(CASE WHEN c."manualAnalysis"->>'version'='2'
  THEN c."manualAnalysis"->'photos'->(j.input->>'photoId') ELSE c."manualAnalysis" END)`;
const boundIntent = Prisma.sql`(${intent} IS NOT NULL
  AND ${intent}->>'version'='1'
  AND ${intent}->>'photoId'=j.input->>'photoId'
  AND ${intent}->>'digest'=j.input->>'digest'
  AND EXISTS (SELECT 1 FROM "AcquisitionPhoto" scope_photo
    JOIN "AcquisitionCaptureSlot" scope_slot ON scope_slot.id=scope_photo."slotId"
    WHERE scope_photo.id=j.input->>'photoId' AND scope_photo."runId"=j."runId"
      AND scope_photo."slotId"=c."physicalId" AND scope_photo.digest=j.input->>'digest'
      AND scope_photo.ready AND scope_photo."purgedAt" IS NULL
      AND scope_photo.generation=scope_slot.generation
      AND ${intent}->>'generation'=scope_photo.generation::text))`;

export function acquisitionAnalysisReadySql() {
  return Prisma.sql`(NOT c.excluded AND NOT c.ignored AND (c.review IS NULL OR
    (${boundIntent} AND ${intent}->>'candidateRevision'=c.revision::text)))`;
}

export function acquisitionAnalysisJobSql() {
  return Prisma.sql`(${acquisitionAnalysisReadySql()} AND
    COALESCE(j.input->'manualAnalysis','null'::jsonb)=
      CASE WHEN ${boundIntent} THEN ${intent} ELSE 'null'::jsonb END)`;
}

export function acquisitionAnalysisCandidateFence(
  rawInput: unknown,
): Prisma.AcquisitionCandidateWhereInput {
  const parsed = acquisitionManualAnalysisSchema.safeParse(
    (rawInput as { manualAnalysis?: unknown } | null)?.manualAnalysis,
  );
  // Ordinary historical jobs still require an unreviewed candidate. Only an
  // exact, explicit repair instruction permits a reviewed candidate's attempt.
  return parsed.success
    ? {
        ignored: false,
        AND: [
          {
            OR: [
              { manualAnalysis: { equals: parsed.data } },
              {
                manualAnalysis: {
                  path: ["photos", parsed.data.photoId],
                  equals: parsed.data,
                },
              },
            ],
          },
        ],
        OR: [
          { review: { equals: Prisma.DbNull } },
          { revision: parsed.data.candidateRevision },
        ],
      }
    : { ignored: false, review: { equals: Prisma.DbNull } };
}

export function acquisitionAnalysisOutputMatches(
  input: unknown,
  output: Prisma.InputJsonObject,
  stage: string,
) {
  const raw = (input as { manualAnalysis?: unknown } | null)?.manualAnalysis;
  if (raw == null) return output.manualAnalysis == null;
  const intent = acquisitionManualAnalysisSchema.safeParse(raw);
  const returned = acquisitionManualAnalysisSchema.safeParse(
    output.manualAnalysis,
  );
  if (
    !intent.success ||
    !returned.success ||
    JSON.stringify(intent.data) !== JSON.stringify(returned.data)
  )
    return false;
  const observation = (
    stage === "photo-visual-retrieval-v1" ? output.visual : output.native
  ) as { geometry?: { manualRegion?: unknown } } | undefined;
  if (
    !sameAcquisitionManualRegion(
      observation?.geometry?.manualRegion,
      intent.data.region,
    )
  )
    return false;
  if (
    stage === "photo-printing-evidence-v1" &&
    !sameAcquisitionManualRegion(
      (output.printingNative as { manualRegion?: unknown } | undefined)
        ?.manualRegion,
      intent.data.region,
    )
  )
    return false;
  return true;
}
