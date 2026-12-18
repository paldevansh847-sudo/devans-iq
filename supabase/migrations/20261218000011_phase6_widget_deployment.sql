-- ============================================================================
-- DEVANS IQ — Phase 6 Embeddable Widget & Public Deployment Migration
-- Adds: chatbot_domains, widget_events, widget_rate_limits,
-- publish_chatbot / unpublish_chatbot snapshot RPCs, rate-limit & usage RPCs.
-- ============================================================================

-- 1. Allowed Domains Table
CREATE TABLE IF NOT EXISTS public.chatbot_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chatbot_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  domain text NOT NULL CHECK (
    char_length(trim(domain)) >= 3
    AND char_length(domain) <= 253
    AND domain !~ '\s'
    AND domain !~ '^https?://'
    AND domain !~ '/'
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_chatbot_domains_bot_ws
    FOREIGN KEY (chatbot_id, workspace_id)
    REFERENCES public.chatbots(id, workspace_id)
    ON DELETE CASCADE,
  UNIQUE (chatbot_id, domain)
);

CREATE INDEX IF NOT EXISTS idx_chatbot_domains_bot
  ON public.chatbot_domains(chatbot_id);

ALTER TABLE public.chatbot_domains ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "chatbot_domains_select_member" ON public.chatbot_domains;
CREATE POLICY "chatbot_domains_select_member" ON public.chatbot_domains
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "chatbot_domains_insert_member" ON public.chatbot_domains;
CREATE POLICY "chatbot_domains_insert_member" ON public.chatbot_domains
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "chatbot_domains_delete_member" ON public.chatbot_domains;
CREATE POLICY "chatbot_domains_delete_member" ON public.chatbot_domains
  FOR DELETE TO authenticated
  USING (public.is_workspace_member(workspace_id));

-- 2. Widget Analytics Events Table (Server-written only)
CREATE TABLE IF NOT EXISTS public.widget_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chatbot_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  event_type text NOT NULL CHECK (
    event_type IN (
      'widget_loaded',
      'chat_opened',
      'first_message_sent',
      'conversation_started',
      'conversation_completed',
      'chat_error'
    )
  ),
  domain text,
  visitor_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_widget_events_bot_ws
    FOREIGN KEY (chatbot_id, workspace_id)
    REFERENCES public.chatbots(id, workspace_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_widget_events_bot_created
  ON public.widget_events(chatbot_id, created_at DESC);

ALTER TABLE public.widget_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "widget_events_select_member" ON public.widget_events;
CREATE POLICY "widget_events_select_member" ON public.widget_events
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

-- 3. Persistent Rate Limiting Buckets Table (service_role / SECURITY DEFINER only)
CREATE TABLE IF NOT EXISTS public.widget_rate_limits (
  bucket_key text PRIMARY KEY,
  hits int NOT NULL DEFAULT 1,
  window_expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_widget_rate_limits_expires
  ON public.widget_rate_limits(window_expires_at);

ALTER TABLE public.widget_rate_limits ENABLE ROW LEVEL SECURITY;

-- 4. Publish & Unpublish Snapshot RPCs
CREATE OR REPLACE FUNCTION public.publish_chatbot(p_chatbot_id uuid)
RETURNS public.chatbots
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  caller_id uuid := auth.uid();
  v_ws_id uuid;
  v_draft jsonb;
  v_questions jsonb;
  v_snapshot jsonb;
  updated_bot public.chatbots;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT workspace_id INTO v_ws_id FROM public.chatbots WHERE id = p_chatbot_id;
  IF v_ws_id IS NULL THEN
    RAISE EXCEPTION 'Chatbot not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.is_workspace_member(v_ws_id) THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;

  SELECT draft_config INTO v_draft
  FROM public.chatbot_settings
  WHERE chatbot_id = p_chatbot_id AND workspace_id = v_ws_id;

  IF v_draft IS NULL THEN
    RAISE EXCEPTION 'Chatbot configuration not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object('id', q.id, 'question', q.question, 'sort_order', q.sort_order)
      ORDER BY q.sort_order ASC
    ),
    '[]'::jsonb
  )
  INTO v_questions
  FROM public.chatbot_suggested_questions q
  WHERE q.chatbot_id = p_chatbot_id
    AND q.workspace_id = v_ws_id
    AND q.enabled = true;

  v_snapshot := v_draft || jsonb_build_object(
    'suggestedQuestions', v_questions,
    'publishedAt', now()
  );

  UPDATE public.chatbot_settings
  SET published_config = v_snapshot,
      version = version
  WHERE chatbot_id = p_chatbot_id AND workspace_id = v_ws_id;

  UPDATE public.chatbots
  SET status = 'published',
      published_at = now()
  WHERE id = p_chatbot_id AND workspace_id = v_ws_id
  RETURNING * INTO updated_bot;

  INSERT INTO public.audit_logs (workspace_id, actor_id, action, target_type, target_id, metadata)
  VALUES (
    v_ws_id,
    caller_id,
    'chatbot.published',
    'chatbot',
    p_chatbot_id,
    jsonb_build_object('public_id', updated_bot.public_id)
  );

  RETURN updated_bot;
END;
$$;

REVOKE ALL ON FUNCTION public.publish_chatbot(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.publish_chatbot(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.unpublish_chatbot(p_chatbot_id uuid)
RETURNS public.chatbots
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  caller_id uuid := auth.uid();
  v_ws_id uuid;
  updated_bot public.chatbots;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT workspace_id INTO v_ws_id FROM public.chatbots WHERE id = p_chatbot_id;
  IF v_ws_id IS NULL THEN
    RAISE EXCEPTION 'Chatbot not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.is_workspace_member(v_ws_id) THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;

  UPDATE public.chatbots
  SET status = 'draft'
  WHERE id = p_chatbot_id AND workspace_id = v_ws_id
  RETURNING * INTO updated_bot;

  INSERT INTO public.audit_logs (workspace_id, actor_id, action, target_type, target_id, metadata)
  VALUES (
    v_ws_id,
    caller_id,
    'chatbot.unpublished',
    'chatbot',
    p_chatbot_id,
    jsonb_build_object('public_id', updated_bot.public_id)
  );

  RETURN updated_bot;
END;
$$;

REVOKE ALL ON FUNCTION public.unpublish_chatbot(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.unpublish_chatbot(uuid) TO authenticated;

-- 5. Public Widget Server-Only RPCs (service_role ONLY)

-- 5a. Atomic Rate Limit Check
CREATE OR REPLACE FUNCTION public.check_widget_rate_limit(
  p_bucket_key text,
  p_limit int,
  p_window_seconds int
)
RETURNS TABLE (allowed boolean, remaining int, reset_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_hits int;
  v_expires timestamptz;
BEGIN
  IF current_setting('request.jwt.claim.role', true) IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Unauthorized: service_role required' USING ERRCODE = '42501';
  END IF;

  -- Opportunistic cleanup of expired buckets
  DELETE FROM public.widget_rate_limits WHERE window_expires_at < now() - interval '5 minutes';

  INSERT INTO public.widget_rate_limits (bucket_key, hits, window_expires_at)
  VALUES (p_bucket_key, 1, now() + make_interval(secs => p_window_seconds))
  ON CONFLICT (bucket_key) DO UPDATE
    SET hits = CASE
          WHEN public.widget_rate_limits.window_expires_at <= now() THEN 1
          ELSE public.widget_rate_limits.hits + 1
        END,
        window_expires_at = CASE
          WHEN public.widget_rate_limits.window_expires_at <= now() THEN now() + make_interval(secs => p_window_seconds)
          ELSE public.widget_rate_limits.window_expires_at
        END
  RETURNING widget_rate_limits.hits, widget_rate_limits.window_expires_at
  INTO v_hits, v_expires;

  RETURN QUERY SELECT (v_hits <= p_limit), GREATEST(p_limit - v_hits, 0), v_expires;
END;
$$;

REVOKE ALL ON FUNCTION public.check_widget_rate_limit(text, int, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_widget_rate_limit(text, int, int) TO service_role;

-- 5b. Fetch Published Widget Bundle + Allowed Domains + Current Monthly Usage
CREATE OR REPLACE FUNCTION public.get_published_widget_bundle(p_public_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_bot public.chatbots;
  v_published jsonb;
  v_domains jsonb;
  v_month_messages int := 0;
BEGIN
  IF current_setting('request.jwt.claim.role', true) IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Unauthorized: service_role required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_bot
  FROM public.chatbots
  WHERE public_id = trim(p_public_id);

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF v_bot.status <> 'published' THEN
    RETURN jsonb_build_object('published', false);
  END IF;

  SELECT published_config INTO v_published
  FROM public.chatbot_settings
  WHERE chatbot_id = v_bot.id AND workspace_id = v_bot.workspace_id;

  IF v_published IS NULL THEN
    RETURN jsonb_build_object('published', false);
  END IF;

  SELECT COALESCE(jsonb_agg(domain ORDER BY domain ASC), '[]'::jsonb)
  INTO v_domains
  FROM public.chatbot_domains
  WHERE chatbot_id = v_bot.id AND workspace_id = v_bot.workspace_id;

  SELECT COALESCE(SUM(messages_count), 0)::int
  INTO v_month_messages
  FROM public.chatbot_usage
  WHERE workspace_id = v_bot.workspace_id
    AND period_start = date_trunc('month', now())::date;

  RETURN jsonb_build_object(
    'published', true,
    'chatbot_id', v_bot.id,
    'workspace_id', v_bot.workspace_id,
    'public_id', v_bot.public_id,
    'published_config', v_published,
    'allowed_domains', v_domains,
    'workspace_month_messages', v_month_messages
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_published_widget_bundle(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_published_widget_bundle(text) TO service_role;
