-- ============================================================================
-- DEVANS IQ — Phase 4 Security Fix: Explicitly Revoke Worker RPCs from anon/authenticated
-- Defense-in-depth: revoke from PUBLIC, anon, authenticated AND guard current_user.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.claim_ingestion_jobs(
  p_worker_id text,
  p_batch_size int DEFAULT 5,
  p_lease_seconds int DEFAULT 180
)
RETURNS SETOF public.ingestion_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF current_user <> 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized: service_role required' USING ERRCODE = '42501';
  END IF;

  UPDATE public.ingestion_jobs
  SET status = CASE WHEN attempts >= max_attempts THEN 'failed'::public.ingestion_job_status ELSE 'queued'::public.ingestion_job_status END,
      last_error = COALESCE(last_error, 'Worker lease expired before completion'),
      locked_until = NULL,
      locked_by = NULL
  WHERE status = 'running' AND locked_until < now();

  UPDATE public.knowledge_sources ks
  SET status = 'failed',
      error_message = 'Worker lease expired after maximum retry attempts',
      last_processed_at = now()
  FROM public.ingestion_jobs ij
  WHERE ij.source_id = ks.id
    AND ij.status = 'failed'
    AND ks.status = 'processing';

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
        attempts = ij.attempts + 1,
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

REVOKE ALL ON FUNCTION public.claim_ingestion_jobs(text, int, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_ingestion_jobs(text, int, int) TO service_role;

REVOKE ALL ON FUNCTION public.complete_ingestion_job(uuid, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_ingestion_job(uuid, jsonb, jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.fail_ingestion_job(uuid, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fail_ingestion_job(uuid, text, boolean) TO service_role;
