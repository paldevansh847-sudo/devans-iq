-- ============================================================================
-- DEVANS IQ — Incremental Chunk-Batched Knowledge Ingestion
-- Prevents Edge Function CPU/wall-clock timeouts on large DOCX/PDF/URL sources
-- by staging extracted chunks once and committing embeddings in bounded batches.
-- ============================================================================

ALTER TABLE public.ingestion_jobs
  ADD COLUMN IF NOT EXISTS staged_chunks jsonb,
  ADD COLUMN IF NOT EXISTS next_chunk_index int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_chunks int NOT NULL DEFAULT 0;

-- 1. Update claim_ingestion_jobs:
--    - 60s default lease for faster recovery of dead workers
--    - Only increment attempts on initial claim (next_chunk_index = 0) or lease expiry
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
      CASE WHEN next_chunk_index > 0 THEN attempts + 1 ELSE attempts END AS effective_attempts,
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
        attempts = CASE WHEN ij.next_chunk_index = 0 THEN ij.attempts + 1 ELSE ij.attempts END,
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

-- 2. Stage extracted text chunks once per job (service_role ONLY)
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

  DELETE FROM public.knowledge_chunks WHERE source_id = v_job.source_id;

  UPDATE public.ingestion_jobs
  SET staged_chunks = p_staged_chunks,
      total_chunks = v_total,
      next_chunk_index = 0,
      locked_until = now() + interval '60 seconds'
  WHERE id = p_job_id;

  UPDATE public.knowledge_sources
  SET status = 'processing',
      chunk_count = 0,
      error_message = NULL,
      metadata = COALESCE(metadata, '{}'::jsonb) || COALESCE(p_metadata, '{}'::jsonb)
  WHERE id = v_job.source_id;
END;
$$;

REVOKE ALL ON FUNCTION public.save_ingestion_stage(uuid, jsonb, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_ingestion_stage(uuid, jsonb, jsonb) TO service_role;

-- 3. Commit one embedded batch of chunks and either re-queue or complete (service_role ONLY)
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

  -- Idempotently replace any chunks at or above this batch start index
  DELETE FROM public.knowledge_chunks
  WHERE source_id = v_source.id
    AND chunk_index >= v_job.next_chunk_index;

  INSERT INTO public.knowledge_chunks (
    source_id,
    chatbot_id,
    workspace_id,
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
    (elem ->> 'chunk_index')::int,
    elem ->> 'content',
    COALESCE((elem ->> 'token_count')::int, 0),
    (elem ->> 'embedding')::extensions.vector(384),
    COALESCE(elem ->> 'embedding_model', 'Supabase/gte-small'),
    COALESCE((elem ->> 'embedding_dimensions')::int, 384),
    COALESCE(elem -> 'metadata', '{}'::jsonb)
  FROM jsonb_array_elements(COALESCE(p_chunks, '[]'::jsonb)) AS elem;

  SELECT count(*)::int INTO v_total_inserted
  FROM public.knowledge_chunks
  WHERE source_id = v_source.id;

  v_completed := p_next_chunk_index >= GREATEST(v_job.total_chunks, 0);

  IF v_completed THEN
    UPDATE public.knowledge_sources
    SET status = 'indexed',
        chunk_count = v_total_inserted,
        error_message = NULL,
        last_processed_at = now()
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
    UPDATE public.knowledge_sources
    SET status = 'processing',
        chunk_count = v_total_inserted,
        error_message = NULL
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

REVOKE ALL ON FUNCTION public.commit_ingestion_chunk_batch(uuid, jsonb, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.commit_ingestion_chunk_batch(uuid, jsonb, int) TO service_role;

-- 4. Clear staged_chunks on permanent failure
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
    UPDATE public.ingestion_jobs
    SET status = 'failed',
        staged_chunks = NULL,
        last_error = p_error,
        locked_until = NULL,
        locked_by = NULL
    WHERE id = p_job_id;

    UPDATE public.knowledge_sources
    SET status = 'failed',
        error_message = p_error,
        last_processed_at = now()
    WHERE id = v_job.source_id;

    INSERT INTO public.audit_logs (workspace_id, actor_id, action, target_type, target_id, metadata)
    VALUES (
      v_job.workspace_id,
      NULL,
      'knowledge.failed',
      'knowledge_source',
      v_job.source_id,
      jsonb_build_object('error', p_error, 'attempts', v_job.attempts, 'job_id', p_job_id)
    );
  ELSE
    UPDATE public.ingestion_jobs
    SET status = 'queued',
        next_run_at = now() + (power(2, v_job.attempts) * interval '15 seconds'),
        last_error = p_error,
        locked_until = NULL,
        locked_by = NULL
    WHERE id = p_job_id;
  END IF;
END;
$$;

-- 5. Allow retry_knowledge_source to safely reclaim stalled/expired jobs or kick queued jobs
CREATE OR REPLACE FUNCTION public.retry_knowledge_source(p_source_id uuid)
RETURNS public.ingestion_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  caller_id uuid := auth.uid();
  v_source public.knowledge_sources;
  existing_job public.ingestion_jobs;
  new_job public.ingestion_jobs;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_source FROM public.knowledge_sources WHERE id = p_source_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Knowledge source not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.is_workspace_member(v_source.workspace_id) THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO existing_job
  FROM public.ingestion_jobs
  WHERE source_id = p_source_id AND status IN ('queued', 'running')
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF FOUND THEN
    IF existing_job.status = 'running' AND existing_job.locked_until IS NOT NULL AND existing_job.locked_until >= now() THEN
      -- Job has an active fresh lease; return it without duplicating
      RETURN existing_job;
    END IF;

    -- Reclaim expired lease or expedite queued job
    UPDATE public.ingestion_jobs
    SET status = 'queued',
        next_run_at = now(),
        locked_until = NULL,
        locked_by = NULL,
        attempts = CASE WHEN existing_job.status = 'running' AND existing_job.attempts >= existing_job.max_attempts THEN 0 ELSE existing_job.attempts END,
        last_error = NULL
    WHERE id = existing_job.id
    RETURNING * INTO existing_job;

    UPDATE public.knowledge_sources
    SET status = CASE WHEN existing_job.next_chunk_index > 0 THEN 'processing'::public.knowledge_status ELSE 'pending'::public.knowledge_status END,
        error_message = NULL
    WHERE id = p_source_id;

    RETURN existing_job;
  END IF;

  UPDATE public.knowledge_sources
  SET status = 'pending', error_message = NULL
  WHERE id = p_source_id;

  INSERT INTO public.ingestion_jobs (source_id, workspace_id, status, attempts, next_run_at)
  VALUES (p_source_id, v_source.workspace_id, 'queued', 0, now())
  RETURNING * INTO new_job;

  INSERT INTO public.audit_logs (workspace_id, actor_id, action, target_type, target_id, metadata)
  VALUES (
    v_source.workspace_id,
    caller_id,
    'knowledge.retried',
    'knowledge_source',
    p_source_id,
    jsonb_build_object('job_id', new_job.id)
  );

  RETURN new_job;
END;
$$;
