-- ============================================================================
-- DEVANS IQ — Fix service_role guard inside SECURITY DEFINER RPCs
-- Inside SECURITY DEFINER functions, current_user is the function owner (postgres),
-- not the caller role. Rely on explicit REVOKE/GRANT ACLs plus request.jwt.claim.role.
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
  IF current_setting('request.jwt.claim.role', true) IN ('anon', 'authenticated') THEN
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
  IF current_setting('request.jwt.claim.role', true) IN ('anon', 'authenticated') THEN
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

CREATE OR REPLACE FUNCTION public.record_chat_turn(
  p_chatbot_id uuid,
  p_conversation_id uuid DEFAULT NULL,
  p_source public.conversation_source DEFAULT 'studio_preview',
  p_visitor_id text DEFAULT NULL,
  p_user_message text DEFAULT '',
  p_assistant_message text DEFAULT '',
  p_model text DEFAULT 'openai/gpt-oss-20b',
  p_tokens_in int DEFAULT 0,
  p_tokens_out int DEFAULT 0,
  p_citations jsonb DEFAULT '[]'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_ws_id uuid;
  v_conv_id uuid;
  v_period date := date_trunc('month', now())::date;
BEGIN
  IF current_setting('request.jwt.claim.role', true) IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Unauthorized: service_role required' USING ERRCODE = '42501';
  END IF;

  SELECT workspace_id INTO v_ws_id
  FROM public.chatbots
  WHERE id = p_chatbot_id;

  IF v_ws_id IS NULL THEN
    RAISE EXCEPTION 'Chatbot not found' USING ERRCODE = 'P0002';
  END IF;

  IF p_conversation_id IS NOT NULL THEN
    SELECT id INTO v_conv_id
    FROM public.conversations
    WHERE id = p_conversation_id
      AND chatbot_id = p_chatbot_id
      AND workspace_id = v_ws_id;
  END IF;

  IF v_conv_id IS NULL THEN
    INSERT INTO public.conversations (chatbot_id, workspace_id, visitor_id, source)
    VALUES (p_chatbot_id, v_ws_id, p_visitor_id, p_source)
    RETURNING id INTO v_conv_id;
  ELSE
    UPDATE public.conversations SET updated_at = now() WHERE id = v_conv_id;
  END IF;

  INSERT INTO public.messages (conversation_id, workspace_id, role, content, model)
  VALUES (v_conv_id, v_ws_id, 'user', p_user_message, p_model);

  INSERT INTO public.messages (
    conversation_id,
    workspace_id,
    role,
    content,
    tokens_in,
    tokens_out,
    model,
    citations
  )
  VALUES (
    v_conv_id,
    v_ws_id,
    'assistant',
    p_assistant_message,
    GREATEST(p_tokens_in, 0),
    GREATEST(p_tokens_out, 0),
    p_model,
    COALESCE(p_citations, '[]'::jsonb)
  );

  INSERT INTO public.chatbot_usage (workspace_id, chatbot_id, period_start, messages_count, tokens_used)
  VALUES (
    v_ws_id,
    p_chatbot_id,
    v_period,
    1,
    GREATEST(p_tokens_in, 0) + GREATEST(p_tokens_out, 0)
  )
  ON CONFLICT (chatbot_id, period_start) DO UPDATE
    SET messages_count = public.chatbot_usage.messages_count + 1,
        tokens_used = public.chatbot_usage.tokens_used + GREATEST(p_tokens_in, 0) + GREATEST(p_tokens_out, 0),
        updated_at = now();

  RETURN v_conv_id;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_ingestion_jobs(text, int, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_ingestion_jobs(text, int, int) TO service_role;

REVOKE ALL ON FUNCTION public.complete_ingestion_job(uuid, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_ingestion_job(uuid, jsonb, jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.fail_ingestion_job(uuid, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fail_ingestion_job(uuid, text, boolean) TO service_role;

REVOKE ALL ON FUNCTION public.record_chat_turn(uuid, uuid, public.conversation_source, text, text, text, text, int, int, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_chat_turn(uuid, uuid, public.conversation_source, text, text, text, text, int, int, jsonb) TO service_role;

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

  IF COALESCE(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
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
