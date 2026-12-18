-- ============================================================================
-- DEVANS IQ — Switch Embedding Dimension to Supabase Native gte-small (384)
-- Eliminates OpenAI dependency & cost while preserving pgvector HNSW RAG.
-- ============================================================================

DROP INDEX IF EXISTS public.idx_knowledge_chunks_embedding_hnsw;

DROP FUNCTION IF EXISTS public.match_knowledge_chunks(uuid, extensions.vector(1536), int, double precision);

TRUNCATE TABLE public.knowledge_chunks;

ALTER TABLE public.knowledge_chunks
  ALTER COLUMN embedding TYPE extensions.vector(384),
  ALTER COLUMN embedding_model SET DEFAULT 'Supabase/gte-small',
  ALTER COLUMN embedding_dimensions SET DEFAULT 384;

CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_embedding_hnsw
  ON public.knowledge_chunks
  USING hnsw (embedding extensions.vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- Update complete_ingestion_job for vector(384)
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
  IF current_user <> 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized: service_role required' USING ERRCODE = '42501';
  END IF;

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
    (elem ->> 'embedding')::extensions.vector(384),
    COALESCE(elem ->> 'embedding_model', 'Supabase/gte-small'),
    COALESCE((elem ->> 'embedding_dimensions')::int, 384),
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

REVOKE ALL ON FUNCTION public.complete_ingestion_job(uuid, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_ingestion_job(uuid, jsonb, jsonb) TO service_role;

-- Update match_knowledge_chunks for vector(384)
CREATE OR REPLACE FUNCTION public.match_knowledge_chunks(
  p_chatbot_id uuid,
  p_query_embedding extensions.vector(384),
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

REVOKE ALL ON FUNCTION public.match_knowledge_chunks(uuid, extensions.vector(384), int, double precision) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.match_knowledge_chunks(uuid, extensions.vector(384), int, double precision) TO authenticated, service_role;
