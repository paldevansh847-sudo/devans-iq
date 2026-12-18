-- ============================================================================
-- DEVANS IQ — Fix match_knowledge_chunks service_role detection in Edge runtime
-- ============================================================================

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

  IF auth.uid() IS NOT NULL THEN
    IF NOT public.is_workspace_member(v_ws_id) THEN
      RAISE EXCEPTION 'Unauthorized: access to chatbot knowledge denied' USING ERRCODE = '42501';
    END IF;
  ELSIF current_setting('request.jwt.claim.role', true) = 'anon' THEN
    RAISE EXCEPTION 'Unauthorized: access to chatbot knowledge denied' USING ERRCODE = '42501';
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

REVOKE ALL ON FUNCTION public.match_knowledge_chunks(uuid, extensions.vector(384), int, double precision) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.match_knowledge_chunks(uuid, extensions.vector(384), int, double precision) TO authenticated, service_role;
