-- ============================================================================
-- DEVANS IQ — Optimize Staged Claim Accounting
-- Distinguish extraction-only hop (staged_chunks IS NOT NULL, next_chunk_index = 0)
-- from initial un-staged claim (staged_chunks IS NULL) so staging handoff does
-- not consume retry attempts.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.claim_ingestion_jobs(
  p_worker_id text,
  p_batch_size int DEFAULT 5,
  p_lease_seconds int DEFAULT 60
)
RETURNS SETOF public.ingestion_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF current_setting('request.jwt.claim.role', true) IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Unauthorized: service_role required' USING ERRCODE = '42501';
  END IF;

  -- Reclaim expired worker leases
  WITH expired AS (
    SELECT
      id,
      CASE WHEN staged_chunks IS NOT NULL THEN attempts + 1 ELSE attempts END AS effective_attempts,
      max_attempts
    FROM public.ingestion_jobs
    WHERE status = 'running' AND locked_until < now()
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.ingestion_jobs ij
  SET attempts = e.effective_attempts,
      status = CASE
        WHEN e.effective_attempts >= e.max_attempts THEN 'failed'::public.ingestion_job_status
        ELSE 'queued'::public.ingestion_job_status
      END,
      staged_chunks = CASE
        WHEN e.effective_attempts >= e.max_attempts THEN NULL
        ELSE ij.staged_chunks
      END,
      last_error = COALESCE(ij.last_error, 'Worker lease expired before completion'),
      next_run_at = now(),
      locked_until = NULL,
      locked_by = NULL
  FROM expired e
  WHERE ij.id = e.id;

  UPDATE public.knowledge_sources ks
  SET status = 'failed',
      error_message = 'Worker lease expired after maximum retry attempts',
      last_processed_at = now()
  FROM public.ingestion_jobs ij
  WHERE ij.source_id = ks.id
    AND ij.status = 'failed'
    AND ks.status IN ('pending', 'processing');

  RETURN QUERY
  WITH picked AS (
    SELECT ij.id
    FROM public.ingestion_jobs ij
    WHERE ij.status = 'queued'
      AND ij.next_run_at <= now()
    ORDER BY ij.next_run_at ASC, ij.created_at ASC
    LIMIT LEAST(GREATEST(p_batch_size, 1), 20)
    FOR UPDATE SKIP LOCKED
  ),
  updated AS (
    UPDATE public.ingestion_jobs ij
    SET status = 'running',
        attempts = CASE WHEN ij.staged_chunks IS NULL THEN ij.attempts + 1 ELSE ij.attempts END,
        started_at = COALESCE(ij.started_at, now()),
        locked_by = p_worker_id,
        locked_until = now() + make_interval(secs => p_lease_seconds)
    FROM picked
    WHERE ij.id = picked.id
    RETURNING ij.*
  ),
  sync_sources AS (
    UPDATE public.knowledge_sources ks
    SET status = 'processing',
        error_message = NULL
    FROM updated u
    WHERE ks.id = u.source_id
  )
  SELECT * FROM updated;
END;
$$;
