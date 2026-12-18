-- ============================================================================
-- DEVANS IQ — Phase 4 Knowledge Engine & RAG Infrastructure Migration
-- Enables pgvector (1536 dims for OpenAI text-embedding-3-small),
-- normalized knowledge_sources, knowledge_chunks (HNSW), ingestion_jobs queue,
-- private knowledge-files bucket, strict RLS, and atomic worker/retrieval RPCs.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

-- 1. Enums
DO $$ BEGIN
  CREATE TYPE public.knowledge_source_type AS ENUM (
    'url', 'pdf', 'docx', 'txt', 'md', 'csv', 'text', 'qa'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.knowledge_status AS ENUM (
    'pending', 'processing', 'indexed', 'failed'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.ingestion_job_status AS ENUM (
    'queued', 'running', 'completed', 'failed'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. Knowledge Sources Table
CREATE TABLE IF NOT EXISTS public.knowledge_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chatbot_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  source_type public.knowledge_source_type NOT NULL,
  title text NOT NULL CHECK (char_length(trim(title)) >= 1 AND char_length(title) <= 200),
  source_url text,
  storage_path text,
  raw_content text,
  content_hash text,
  status public.knowledge_status NOT NULL DEFAULT 'pending',
  error_message text,
  chunk_count int NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_knowledge_sources_bot_ws
    FOREIGN KEY (chatbot_id, workspace_id)
    REFERENCES public.chatbots(id, workspace_id)
    ON DELETE CASCADE,
  UNIQUE (id, workspace_id)
);

CREATE INDEX IF NOT EXISTS idx_knowledge_sources_bot_status
  ON public.knowledge_sources(chatbot_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_knowledge_sources_ws
  ON public.knowledge_sources(workspace_id, created_at DESC);

-- Prevent duplicate active/indexed sources with identical content hash per chatbot
CREATE UNIQUE INDEX IF NOT EXISTS idx_knowledge_sources_dedup_hash
  ON public.knowledge_sources(chatbot_id, content_hash)
  WHERE content_hash IS NOT NULL AND status <> 'failed';

DROP TRIGGER IF EXISTS trg_knowledge_sources_updated_at ON public.knowledge_sources;
CREATE TRIGGER trg_knowledge_sources_updated_at
  BEFORE UPDATE ON public.knowledge_sources
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Knowledge Chunks Table (pgvector 1536 dims — OpenAI text-embedding-3-small)
CREATE TABLE IF NOT EXISTS public.knowledge_chunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL,
  chatbot_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  chunk_index int NOT NULL DEFAULT 0,
  content text NOT NULL CHECK (char_length(trim(content)) >= 1),
  token_count int NOT NULL DEFAULT 0,
  embedding extensions.vector(1536) NOT NULL,
  embedding_model text NOT NULL DEFAULT 'text-embedding-3-small',
  embedding_dimensions int NOT NULL DEFAULT 1536,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_knowledge_chunks_source_ws
    FOREIGN KEY (source_id, workspace_id)
    REFERENCES public.knowledge_sources(id, workspace_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_knowledge_chunks_bot_ws
    FOREIGN KEY (chatbot_id, workspace_id)
    REFERENCES public.chatbots(id, workspace_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_bot_source
  ON public.knowledge_chunks(chatbot_id, source_id);

CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_embedding_hnsw
  ON public.knowledge_chunks
  USING hnsw (embedding extensions.vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- 4. Ingestion Jobs Queue Table
CREATE TABLE IF NOT EXISTS public.ingestion_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  status public.ingestion_job_status NOT NULL DEFAULT 'queued',
  attempts int NOT NULL DEFAULT 0,
  max_attempts int NOT NULL DEFAULT 3,
  next_run_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz,
  locked_by text,
  last_error text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_ingestion_jobs_source_ws
    FOREIGN KEY (source_id, workspace_id)
    REFERENCES public.knowledge_sources(id, workspace_id)
    ON DELETE CASCADE
);

-- Prevent duplicate active jobs for the same source
CREATE UNIQUE INDEX IF NOT EXISTS idx_ingestion_jobs_active_source
  ON public.ingestion_jobs(source_id)
  WHERE status IN ('queued', 'running');

-- Worker polling index
CREATE INDEX IF NOT EXISTS idx_ingestion_jobs_poll
  ON public.ingestion_jobs(status, next_run_at)
  WHERE status = 'queued';

-- 5. Enable RLS
ALTER TABLE public.knowledge_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingestion_jobs ENABLE ROW LEVEL SECURITY;

-- knowledge_sources policies (workspace members can read & delete; inserts go through enqueue RPC)
CREATE POLICY "knowledge_sources_select_member" ON public.knowledge_sources
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "knowledge_sources_delete_member" ON public.knowledge_sources
  FOR DELETE TO authenticated
  USING (public.is_workspace_member(workspace_id));

-- knowledge_chunks policies (read-only for members; all writes strictly server/worker via service_role)
CREATE POLICY "knowledge_chunks_select_member" ON public.knowledge_chunks
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

-- ingestion_jobs policies (read-only for members; queue mutations via RPCs / service_role)
CREATE POLICY "ingestion_jobs_select_member" ON public.ingestion_jobs
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

-- 6. Private Storage Bucket for Knowledge Files (10MB limit, strict MIME allowlist)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'knowledge-files',
  'knowledge-files',
  false,
  10485760,
  ARRAY[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/markdown',
    'text/csv',
    'application/csv'
  ]
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = 10485760,
    allowed_mime_types = ARRAY[
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
      'text/markdown',
      'text/csv',
      'application/csv'
    ];

DROP POLICY IF EXISTS "knowledge_files_select_member" ON storage.objects;
CREATE POLICY "knowledge_files_select_member" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'knowledge-files'
    AND split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND public.is_workspace_member((split_part(name, '/', 1))::uuid)
  );

DROP POLICY IF EXISTS "knowledge_files_insert_member" ON storage.objects;
CREATE POLICY "knowledge_files_insert_member" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'knowledge-files'
    AND split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND public.is_workspace_member((split_part(name, '/', 1))::uuid)
  );

DROP POLICY IF EXISTS "knowledge_files_delete_member" ON storage.objects;
CREATE POLICY "knowledge_files_delete_member" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'knowledge-files'
    AND split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND public.is_workspace_member((split_part(name, '/', 1))::uuid)
  );

-- 7. Queue, Worker & Retrieval RPCs

-- 7a. Enqueue a new knowledge source + job (derives workspace_id from chatbot_id server-side)
CREATE OR REPLACE FUNCTION public.enqueue_knowledge_source(
  p_chatbot_id uuid,
  p_source_type public.knowledge_source_type,
  p_title text,
  p_source_url text DEFAULT NULL,
  p_storage_path text DEFAULT NULL,
  p_raw_content text DEFAULT NULL,
  p_content_hash text DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS public.knowledge_sources
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  caller_id uuid := auth.uid();
  v_ws_id uuid;
  created_source public.knowledge_sources;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT workspace_id INTO v_ws_id
  FROM public.chatbots
  WHERE id = p_chatbot_id;

  IF v_ws_id IS NULL THEN
    RAISE EXCEPTION 'Chatbot not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.is_workspace_member(v_ws_id) THEN
    RAISE EXCEPTION 'Unauthorized: not a member of the chatbot workspace' USING ERRCODE = '42501';
  END IF;

  IF p_storage_path IS NOT NULL AND split_part(p_storage_path, '/', 1) <> v_ws_id::text THEN
    RAISE EXCEPTION 'Invalid storage path for workspace' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.knowledge_sources (
    chatbot_id,
    workspace_id,
    source_type,
    title,
    source_url,
    storage_path,
    raw_content,
    content_hash,
    status,
    metadata
  )
  VALUES (
    p_chatbot_id,
    v_ws_id,
    p_source_type,
    trim(p_title),
    p_source_url,
    p_storage_path,
    p_raw_content,
    p_content_hash,
    'pending',
    COALESCE(p_metadata, '{}'::jsonb)
  )
  RETURNING * INTO created_source;

  INSERT INTO public.ingestion_jobs (source_id, workspace_id, status)
  VALUES (created_source.id, v_ws_id, 'queued');

  INSERT INTO public.audit_logs (workspace_id, actor_id, action, target_type, target_id, metadata)
  VALUES (
    v_ws_id,
    caller_id,
    'knowledge.queued',
    'knowledge_source',
    created_source.id,
    jsonb_build_object('source_type', p_source_type, 'title', trim(p_title))
  );

  RETURN created_source;
END;
$$;

REVOKE ALL ON FUNCTION public.enqueue_knowledge_source(uuid, public.knowledge_source_type, text, text, text, text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.enqueue_knowledge_source(uuid, public.knowledge_source_type, text, text, text, text, text, jsonb) TO authenticated;

-- 7b. Retry a failed knowledge source
CREATE OR REPLACE FUNCTION public.retry_knowledge_source(p_source_id uuid)
RETURNS public.ingestion_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  caller_id uuid := auth.uid();
  v_source public.knowledge_sources;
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

  IF EXISTS (
    SELECT 1 FROM public.ingestion_jobs
    WHERE source_id = p_source_id AND status IN ('queued', 'running')
  ) THEN
    RAISE EXCEPTION 'An ingestion job is already queued or running for this source.' USING ERRCODE = '23505';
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

REVOKE ALL ON FUNCTION public.retry_knowledge_source(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.retry_knowledge_source(uuid) TO authenticated;

-- 7c. Worker Claim Jobs (FOR UPDATE SKIP LOCKED + Lease Recovery — service_role ONLY)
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
  -- Reclaim expired leases back to queued (or fail if max_attempts exhausted)
  UPDATE public.ingestion_jobs
  SET status = CASE WHEN attempts >= max_attempts THEN 'failed'::public.ingestion_job_status ELSE 'queued'::public.ingestion_job_status END,
      last_error = COALESCE(last_error, 'Worker lease expired before completion'),
      locked_until = NULL,
      locked_by = NULL
  WHERE status = 'running' AND locked_until < now();

  -- Sync any newly failed sources from expired leases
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

REVOKE ALL ON FUNCTION public.claim_ingestion_jobs(text, int, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_ingestion_jobs(text, int, int) TO service_role;

-- 7d. Transactional Chunk Replacement & Job Completion (service_role ONLY)
CREATE OR REPLACE FUNCTION public.complete_ingestion_job(
  p_job_id uuid,
  p_chunks jsonb,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
  v_job public.ingestion_jobs;
  v_source public.knowledge_sources;
  v_chunk_count int := 0;
BEGIN
  SELECT * INTO v_job FROM public.ingestion_jobs WHERE id = p_job_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Job not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_source FROM public.knowledge_sources WHERE id = v_job.source_id FOR UPDATE;

  DELETE FROM public.knowledge_chunks WHERE source_id = v_source.id;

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
    (elem ->> 'embedding')::extensions.vector(1536),
    COALESCE(elem ->> 'embedding_model', 'text-embedding-3-small'),
    COALESCE((elem ->> 'embedding_dimensions')::int, 1536),
    COALESCE(elem -> 'metadata', '{}'::jsonb)
  FROM jsonb_array_elements(p_chunks) AS elem;

  GET DIAGNOSTICS v_chunk_count = ROW_COUNT;

  UPDATE public.knowledge_sources
  SET status = 'indexed',
      chunk_count = v_chunk_count,
      error_message = NULL,
      metadata = COALESCE(metadata, '{}'::jsonb) || COALESCE(p_metadata, '{}'::jsonb),
      last_processed_at = now()
  WHERE id = v_source.id;

  UPDATE public.ingestion_jobs
  SET status = 'completed',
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
    jsonb_build_object('chunk_count', v_chunk_count, 'job_id', p_job_id)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.complete_ingestion_job(uuid, jsonb, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_ingestion_job(uuid, jsonb, jsonb) TO service_role;

-- 7e. Job Failure / Backoff Retry Handler (service_role ONLY)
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
  SELECT * INTO v_job FROM public.ingestion_jobs WHERE id = p_job_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  v_final_fail := p_permanent OR (v_job.attempts >= v_job.max_attempts);

  IF v_final_fail THEN
    UPDATE public.ingestion_jobs
    SET status = 'failed',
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

REVOKE ALL ON FUNCTION public.fail_ingestion_job(uuid, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fail_ingestion_job(uuid, text, boolean) TO service_role;

-- 7f. Vector Retrieval RPC (enforces chatbot & workspace authorization server-side)
CREATE OR REPLACE FUNCTION public.match_knowledge_chunks(
  p_chatbot_id uuid,
  p_query_embedding extensions.vector(1536),
  p_match_count int DEFAULT 5,
  p_match_threshold double precision DEFAULT 0.25
)
RETURNS TABLE (
  chunk_id uuid,
  source_id uuid,
  source_title text,
  source_type public.knowledge_source_type,
  source_url text,
  content text,
  token_count int,
  metadata jsonb,
  similarity double precision
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
  v_ws_id uuid;
BEGIN
  SELECT workspace_id INTO v_ws_id
  FROM public.chatbots
  WHERE id = p_chatbot_id;

  IF v_ws_id IS NULL THEN
    RAISE EXCEPTION 'Chatbot not found' USING ERRCODE = 'P0002';
  END IF;

  -- Enforce membership when invoked as an authenticated user (service_role bypasses for internal server pipelines)
  IF current_user <> 'service_role' THEN
    IF auth.uid() IS NULL OR NOT public.is_workspace_member(v_ws_id) THEN
      RAISE EXCEPTION 'Unauthorized: access to chatbot knowledge denied' USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN QUERY
  SELECT
    kc.id AS chunk_id,
    kc.source_id,
    ks.title AS source_title,
    ks.source_type,
    ks.source_url,
    kc.content,
    kc.token_count,
    kc.metadata,
    (1 - (kc.embedding <=> p_query_embedding))::double precision AS similarity
  FROM public.knowledge_chunks kc
  JOIN public.knowledge_sources ks
    ON ks.id = kc.source_id
   AND ks.workspace_id = kc.workspace_id
  WHERE kc.chatbot_id = p_chatbot_id
    AND kc.workspace_id = v_ws_id
    AND ks.status = 'indexed'
    AND (1 - (kc.embedding <=> p_query_embedding)) >= p_match_threshold
  ORDER BY kc.embedding <=> p_query_embedding ASC
  LIMIT LEAST(GREATEST(p_match_count, 1), 20);
END;
$$;

REVOKE ALL ON FUNCTION public.match_knowledge_chunks(uuid, extensions.vector(1536), int, double precision) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.match_knowledge_chunks(uuid, extensions.vector(1536), int, double precision) TO authenticated, service_role;
