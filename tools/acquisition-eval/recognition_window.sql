-- Offline/local review. Set psql variables start_utc and end_utc to a bounded
-- UTC job creation window. Reports status at query time, never a reconstruction
-- of an earlier queue. No output identifiers or photo contents.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '500ms';
WITH cohort AS MATERIALIZED (
  SELECT j.stage, j.status::text AS status, j.attempts,
         j."createdAt" AS created, j."updatedAt" AS updated,
         j."availableAt" AS available, j."candidateId", j."candidateRevision",
         j."artifactId", j."runId", j.input->>'photoId' AS photo,
         CASE j.stage
           WHEN 'photo-visual-retrieval-v1' THEN COALESCE(j.input->>'fallbackPrintingJobId', j.input->>'recognitionJobId')
           WHEN 'photo-catalog-reconciliation-v1' THEN COALESCE(j.input->>'visualJobId', j.input->>'recognitionJobId')
           WHEN 'photo-printing-evidence-v1' THEN j.input->>'catalogJobId'
         END AS upstream
  FROM "AcquisitionProcessingJob" j
  WHERE j."createdAt" >= :'start_utc'::timestamp AND j."createdAt" < :'end_utc'::timestamp
    AND j.stage IN ('photo-canonical-v1', 'photo-recognition-v1', 'photo-visual-retrieval-v1',
                    'photo-catalog-reconciliation-v1', 'photo-printing-evidence-v1')
), intervals AS (
  SELECT j.stage, j.status, j.attempts,
         CASE WHEN j.created >= src."updatedAt"
              THEN extract(epoch FROM j.created - src."updatedAt") END AS handoff,
         CASE WHEN j.status = 'COMPLETE' AND j.updated >= j.created
              THEN extract(epoch FROM j.updated - j.created) END AS elapsed,
         CASE WHEN j.status = 'PENDING'
              THEN extract(epoch FROM (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - greatest(j.created, j.available)) END AS waiting,
         CASE WHEN j.status = 'COMPLETE' AND j.updated >= p."readyAt"
              THEN extract(epoch FROM j.updated - p."readyAt") END AS since_ready
  FROM cohort j
  LEFT JOIN "AcquisitionProcessingJob" src ON src.id = j.upstream AND src.status = 'COMPLETE'
    AND src."candidateId" = j."candidateId" AND src."candidateRevision" = j."candidateRevision"
    AND src."artifactId" = j."artifactId" AND src."runId" = j."runId"
  LEFT JOIN "AcquisitionPhoto" p ON p.id = j.photo AND p."runId" = j."runId"
)
SELECT stage, status, count(*) AS jobs, sum(greatest(attempts-1,0)) AS retries,
       count(handoff) AS linked, percentile_cont(0.5) WITHIN GROUP (ORDER BY handoff) AS handoff_p50_s,
       percentile_cont(0.95) WITHIN GROUP (ORDER BY handoff) AS handoff_p95_s,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY elapsed) AS job_p50_s,
       percentile_cont(0.95) WITHIN GROUP (ORDER BY elapsed) AS job_p95_s,
       count(since_ready) AS ready_samples,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY since_ready) AS ready_to_stage_p50_s,
       percentile_cont(0.95) WITHIN GROUP (ORDER BY since_ready) AS ready_to_stage_p95_s,
       max(waiting) FILTER (WHERE waiting >= 0) AS oldest_pending_s
FROM intervals GROUP BY stage, status ORDER BY stage, status;
ROLLBACK;
