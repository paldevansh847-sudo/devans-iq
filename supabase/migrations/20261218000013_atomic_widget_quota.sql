-- ============================================================================
-- DEVANS IQ — Phase 6 Atomic Monthly Quota Reservation & Release
-- Prevents concurrent TOCTOU quota bypass and prevents failed Groq calls
-- from consuming successful-message quota.
-- ============================================================================

ALTER TABLE public.chatbot_usage
  ADD COLUMN IF NOT EXISTS reserved_count int NOT NULL DEFAULT 0;

-- 1. Atomic Reserve Quota (workspace-level serialized via pg_advisory_xact_lock)
CREATE OR REPLACE FUNCTION public.reserve_widget_quota(
  p_workspace_id uuid,
  p_chatbot_id uuid,
  p_monthly_limit int
)
RETURNS TABLE (allowed boolean, current_total int)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_period date := date_trunc('month', now())::date;
  v_total int := 0;
BEGIN
  IF current_setting('request.jwt.claim.role', true) IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Unauthorized: service_role required' USING ERRCODE = '42501';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_workspace_id::text || ':' || v_period::text));

  SELECT COALESCE(SUM(messages_count + reserved_count), 0)::int
  INTO v_total
  FROM public.chatbot_usage
  WHERE workspace_id = p_workspace_id
    AND period_start = v_period;

  IF v_total >= p_monthly_limit THEN
    RETURN QUERY SELECT false, v_total;
    RETURN;
  END IF;

  INSERT INTO public.chatbot_usage (workspace_id, chatbot_id, period_start, messages_count, reserved_count)
  VALUES (p_workspace_id, p_chatbot_id, v_period, 0, 1)
  ON CONFLICT (chatbot_id, period_start) DO UPDATE
    SET reserved_count = public.chatbot_usage.reserved_count + 1,
        updated_at = now();

  RETURN QUERY SELECT true, v_total + 1;
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_widget_quota(uuid, uuid, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_widget_quota(uuid, uuid, int) TO service_role;

-- 2. Release Reserved Quota on Failed Inference
CREATE OR REPLACE FUNCTION public.release_widget_quota(
  p_workspace_id uuid,
  p_chatbot_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_period date := date_trunc('month', now())::date;
BEGIN
  IF current_setting('request.jwt.claim.role', true) IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Unauthorized: service_role required' USING ERRCODE = '42501';
  END IF;

  UPDATE public.chatbot_usage
  SET reserved_count = GREATEST(reserved_count - 1, 0),
      updated_at = now()
  WHERE workspace_id = p_workspace_id
    AND chatbot_id = p_chatbot_id
    AND period_start = v_period;
END;
$$;

REVOKE ALL ON FUNCTION public.release_widget_quota(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_widget_quota(uuid, uuid) TO service_role;

-- 3. Update record_chat_turn to commit reserved slot when source = 'widget'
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

  INSERT INTO public.chatbot_usage (workspace_id, chatbot_id, period_start, messages_count, reserved_count, tokens_used)
  VALUES (
    v_ws_id,
    p_chatbot_id,
    v_period,
    1,
    0,
    GREATEST(p_tokens_in, 0) + GREATEST(p_tokens_out, 0)
  )
  ON CONFLICT (chatbot_id, period_start) DO UPDATE
    SET messages_count = public.chatbot_usage.messages_count + 1,
        reserved_count = CASE
          WHEN p_source = 'widget' THEN GREATEST(public.chatbot_usage.reserved_count - 1, 0)
          ELSE public.chatbot_usage.reserved_count
        END,
        tokens_used = public.chatbot_usage.tokens_used + GREATEST(p_tokens_in, 0) + GREATEST(p_tokens_out, 0),
        updated_at = now();

  RETURN v_conv_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_chat_turn(uuid, uuid, public.conversation_source, text, text, text, text, int, int, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_chat_turn(uuid, uuid, public.conversation_source, text, text, text, text, int, int, jsonb) TO service_role;
