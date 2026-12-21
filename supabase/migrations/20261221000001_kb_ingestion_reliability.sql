-- ============================================================================
-- DEVANS IQ — Phase 8.5 KB Ingestion Reliability & Non-Destructive Staging
-- Forward-only migration (DO NOT edit prior applied migrations).
-- Fixes:
--   1. Preserve previously indexed knowledge_chunks during re-indexing/retry
--      until the new job's final chunk batch commits cleanly.
--   2. Isolate in-progress chunks by ingestion_job_id so failed retries or
--      expired leases roll back only partial work from that job.
--   3. Record transient retry diagnostics on knowledge_sources.metadata while
--      preserving indexed state if prior chunks survive a failed re-index.
-- ============================================================================

ALTER TABLE public.knowledge_chunks
  ADD COLUMN IF NOT EXISTS ingestion_job_id uuid REFERENCES public.ingestion_jobs(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_source_job
  ON public.knowledge_chunks (source_id, ingestion_job_id);

-- 1. Claim queued jobs & safely reclaim expired leases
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
DECLARE
  v_expired_job record;
  v_prior_count int := 0;
BEGIN
  IF current_setting('request.jwt.claim.role', true) IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Unauthorized: service_role required' USING ERRCODE = '42501';
  END IF;

  -- Reclaim expired worker leases
  FOR v_expired_job IN
    SELECT
      id,
      source_id,
      workspace_id,
      CASE WHEN staged_chunks IS NOT NULL THEN attempts + 1 ELSE attempts END AS effective_attempts,
      max_attempts,
      last_error
    FROM public.ingestion_jobs
    WHERE status = 'running' AND locked_until < now()
    FOR UPDATE SKIP LOCKED
  LOOP
    IF v_expired_job.effective_attempts >= v_expired_job.max_attempts THEN
      -- Remove any partial chunks written by this permanently timed-out job
      DELETE FROM public.knowledge_chunks
      WHERE source_id = v_expired_job.source_id
        AND ingestion_job_id = v_expired_job.id;

      SELECT count(*)::int INTO v_prior_count
      FROM public.knowledge_chunks
      WHERE source_id = v_expired_job.source_id;

      UPDATE public.ingestion_jobs
      SET attempts = v_expired_job.effective_attempts,
          status = 'failed'::public.ingestion_job_status,
          staged_chunks = NULL,
          last_error = COALESCE(v_expired_job.last_error, 'Worker lease expired before completion'),
          next_run_at = now(),
          locked_until = NULL,
          locked_by = NULL
      WHERE id = v_expired_job.id;

      IF v_prior_count > 0 THEN
        UPDATE public.knowledge_sources
        SET status = 'indexed',
            chunk_count = v_prior_count,
            error_message = 'Last re-index timed out after maximum retry attempts (previous indexed knowledge preserved).',
            last_processed_at = now(),
            metadata = (COALESCE(metadata, '{}'::jsonb) - 'stagedTotalChunks' - 'committedJobChunks')
              || jsonb_build_object(
                'lastReindexError', COALESCE(v_expired_job.last_error, 'Worker lease expired before completion'),
                'retryAttempt', v_expired_job.effective_attempts
              )
        WHERE id = v_expired_job.source_id;
      ELSE
        UPDATE public.knowledge_sources
        SET status = 'failed',
            chunk_count = 0,
            error_message = 'Worker lease expired after maximum retry attempts',
            last_processed_at = now(),
            metadata = COALESCE(metadata, '{}'::jsonb) - 'stagedTotalChunks' - 'committedJobChunks'
        WHERE id = v_expired_job.source_id;
      END IF;
    ELSE
      UPDATE public.ingestion_jobs
      SET attempts = v_expired_job.effective_attempts,
          status = 'queued'::public.ingestion_job_status,
          last_error = COALESCE(v_expired_job.last_error, 'Worker lease expired before completion'),
          next_run_at = now(),
          locked_until = NULL,
          locked_by = NULL
      WHERE id = v_expired_job.id;

      UPDATE public.knowledge_sources
      SET metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
        'lastRetryError', COALESCE(v_expired_job.last_error, 'Worker lease expired; re-queued'),
        'retryAttempt', v_expired_job.effective_attempts
      )
      WHERE id = v_expired_job.source_id;
    END IF;
  END LOOP;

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

-- 2. Stage extracted chunks WITHOUT wiping previously indexed chunks
CREATE OR REPLACE FUNCTION public.save_ingestion_stage(
  p_job_id uuid,
  p_staged_chunks jsonb,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_job public.ingestion_jobs;
  v_total int := 0;
BEGIN
  IF current_setting('request.jwt.claim.role', true) IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Unauthorized: service_role required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_job FROM public.ingestion_jobs WHERE id = p_job_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Job not found' USING ERRCODE = 'P0002';
  END IF;

  v_total := jsonb_array_length(COALESCE(p_staged_chunks, '[]'::jsonb));

  -- Clear only partial chunks from an earlier attempt of THIS job
  DELETE FROM public.knowledge_chunks
  WHERE source_id = v_job.source_id
    AND ingestion_job_id = p_job_id;

  UPDATE public.ingestion_jobs
  SET staged_chunks = p_staged_chunks,
      total_chunks = v_total,
      next_chunk_index = 0,
      locked_until = now() + interval '60 seconds'
  WHERE id = p_job_id;

  UPDATE public.knowledge_sources
  SET status = 'processing',
      error_message = NULL,
      metadata = COALESCE(metadata, '{}'::jsonb)
        || COALESCE(p_metadata, '{}'::jsonb)
        || jsonb_build_object('stagedTotalChunks', v_total, 'committedJobChunks', 0)
  WHERE id = v_job.source_id;
END;
$$;

-- 3. Commit one embedded batch atomically and swap old chunks ONLY on completion
CREATE OR REPLACE FUNCTION public.commit_ingestion_chunk_batch(
  p_job_id uuid,
  p_chunks jsonb,
  p_next_chunk_index int
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
  v_job public.ingestion_jobs;
  v_source public.knowledge_sources;
  v_job_inserted int := 0;
  v_prior_count int := 0;
  v_total_inserted int := 0;
  v_completed boolean := false;
BEGIN
  IF current_setting('request.jwt.claim.role', true) IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Unauthorized: service_role required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_job FROM public.ingestion_jobs WHERE id = p_job_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Job not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_source FROM public.knowledge_sources WHERE id = v_job.source_id FOR UPDATE;

  -- Idempotently replace any chunks from THIS job at or above this batch start index
  DELETE FROM public.knowledge_chunks
  WHERE source_id = v_source.id
    AND ingestion_job_id = p_job_id
    AND chunk_index >= v_job.next_chunk_index;

  INSERT INTO public.knowledge_chunks (
    source_id,
    chatbot_id,
    workspace_id,
    ingestion_job_id,
    chunk_index,
    content,
    token_count,
    embedding,
    embedding_model,
    embedding_dimensions,
    metadata
  )
  SELECT
    v_source.id,
    v_source.chatbot_id,
    v_source.workspace_id,
    p_job_id,
    (elem ->> 'chunk_index')::int,
    elem ->> 'content',
    COALESCE((elem ->> 'token_count')::int, 0),
    (elem ->> 'embedding')::extensions.vector(384),
    COALESCE(elem ->> 'embedding_model', 'Supabase/gte-small'),
    COALESCE((elem ->> 'embedding_dimensions')::int, 384),
    COALESCE(elem -> 'metadata', '{}'::jsonb)
  FROM jsonb_array_elements(COALESCE(p_chunks, '[]'::jsonb)) AS elem;

  SELECT count(*)::int INTO v_job_inserted
  FROM public.knowledge_chunks
  WHERE source_id = v_source.id
    AND ingestion_job_id = p_job_id;

  v_completed := p_next_chunk_index >= GREATEST(v_job.total_chunks, 0);

  IF v_completed THEN
    -- Remove superseded chunks only after all batches of this job succeeded
    DELETE FROM public.knowledge_chunks
    WHERE source_id = v_source.id
      AND ingestion_job_id IS DISTINCT FROM p_job_id;

    SELECT count(*)::int INTO v_total_inserted
    FROM public.knowledge_chunks
    WHERE source_id = v_source.id;

    UPDATE public.knowledge_sources
    SET status = 'indexed',
        chunk_count = v_total_inserted,
        error_message = NULL,
        last_processed_at = now(),
        metadata = COALESCE(metadata, '{}'::jsonb)
          - 'lastRetryError'
          - 'lastReindexError'
          - 'retryAttempt'
          - 'stagedTotalChunks'
          - 'committedJobChunks'
    WHERE id = v_source.id;

    UPDATE public.ingestion_jobs
    SET status = 'completed',
        next_chunk_index = p_next_chunk_index,
        staged_chunks = NULL,
        completed_at = now(),
        locked_until = NULL,
        locked_by = NULL,
        last_error = NULL
    WHERE id = p_job_id;

    INSERT INTO public.audit_logs (workspace_id, actor_id, action, target_type, target_id, metadata)
    VALUES (
      v_source.workspace_id,
      NULL,
      'knowledge.indexed',
      'knowledge_source',
      v_source.id,
      jsonb_build_object('chunk_count', v_total_inserted, 'job_id', p_job_id)
    );
  ELSE
    SELECT count(*)::int INTO v_prior_count
    FROM public.knowledge_chunks
    WHERE source_id = v_source.id
      AND ingestion_job_id IS DISTINCT FROM p_job_id;

    UPDATE public.knowledge_sources
    SET status = 'processing',
        chunk_count = CASE WHEN v_prior_count > 0 THEN v_prior_count ELSE v_job_inserted END,
        error_message = NULL,
        metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
          'committedJobChunks', v_job_inserted
        )
    WHERE id = v_source.id;

    UPDATE public.ingestion_jobs
    SET status = 'queued',
        next_chunk_index = p_next_chunk_index,
        next_run_at = now(),
        locked_until = NULL,
        locked_by = NULL,
        last_error = NULL
    WHERE id = p_job_id;
  END IF;

  RETURN v_completed;
END;
$$;

-- 4. Clean up failed job chunks safely & preserve valid prior indexed chunks
CREATE OR REPLACE FUNCTION public.fail_ingestion_job(
  p_job_id uuid,
  p_error text,
  p_permanent boolean DEFAULT false
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_job public.ingestion_jobs;
  v_final_fail boolean;
  v_prior_count int := 0;
BEGIN
  IF current_setting('request.jwt.claim.role', true) IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Unauthorized: service_role required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_job FROM public.ingestion_jobs WHERE id = p_job_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  v_final_fail := p_permanent OR (v_job.attempts >= v_job.max_attempts);

  IF v_final_fail THEN
    -- Remove any partial chunks written by this failed job
    DELETE FROM public.knowledge_chunks
    WHERE source_id = v_job.source_id
      AND ingestion_job_id = p_job_id;

    SELECT count(*)::int INTO v_prior_count
    FROM public.knowledge_chunks
    WHERE source_id = v_job.source_id;

    UPDATE public.ingestion_jobs
    SET status = 'failed',
        staged_chunks = NULL,
        last_error = p_error,
        locked_until = NULL,
        locked_by = NULL
    WHERE id = p_job_id;

    IF v_prior_count > 0 THEN
      UPDATE public.knowledge_sources
      SET status = 'indexed',
          chunk_count = v_prior_count,
          error_message = 'Last re-index failed (previous indexed knowledge preserved): ' || p_error,
          last_processed_at = now(),
          metadata = (COALESCE(metadata, '{}'::jsonb) - 'stagedTotalChunks' - 'committedJobChunks' - 'lastRetryError')
            || jsonb_build_object('lastReindexError', p_error, 'retryAttempt', v_job.attempts)
      WHERE id = v_job.source_id;
    ELSE
      UPDATE public.knowledge_sources
      SET status = 'failed',
          chunk_count = 0,
          error_message = p_error,
          last_processed_at = now(),
          metadata = COALESCE(metadata, '{}'::jsonb) - 'stagedTotalChunks' - 'committedJobChunks' - 'lastRetryError'
      WHERE id = v_job.source_id;
    END IF;

    INSERT INTO public.audit_logs (workspace_id, actor_id, action, target_type, target_id, metadata)
    VALUES (
      v_job.workspace_id,
      NULL,
      'knowledge.failed',
      'knowledge_source',
      v_job.source_id,
      jsonb_build_object(
        'error', p_error,
        'attempts', v_job.attempts,
        'job_id', p_job_id,
        'preserved_prior_chunks', v_prior_count
      )
    );
  ELSE
    UPDATE public.ingestion_jobs
    SET status = 'queued',
        next_run_at = now() + (power(2, v_job.attempts) * interval '15 seconds'),
        last_error = p_error,
        locked_until = NULL,
        locked_by = NULL
    WHERE id = p_job_id;

    UPDATE public.knowledge_sources
    SET metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
      'lastRetryError', p_error,
      'retryAttempt', v_job.attempts
    )
    WHERE id = v_job.source_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_ingestion_jobs(text, int, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_ingestion_jobs(text, int, int) TO service_role;

REVOKE ALL ON FUNCTION public.save_ingestion_stage(uuid, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_ingestion_stage(uuid, jsonb, jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.commit_ingestion_chunk_batch(uuid, jsonb, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.commit_ingestion_chunk_batch(uuid, jsonb, int) TO service_role;

REVOKE ALL ON FUNCTION public.fail_ingestion_job(uuid, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fail_ingestion_job(uuid, text, boolean) TO service_role;
