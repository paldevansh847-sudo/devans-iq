-- ============================================================================
-- DEVANS IQ — Phase 7 Business Features Migration (Forward-Only)
-- Modules: Analytics RPC, Configurable Plans & Entitlements,
-- Subscriptions & Invoice Architecture, TTL Quota Reservations,
-- Email Notification Logs, and Comprehensive Tamper-Proof Audit Logs.
-- ============================================================================

-- 1. Configurable Plan Definitions
CREATE TABLE IF NOT EXISTS public.plan_definitions (
  tier text PRIMARY KEY CHECK (tier IN ('free', 'starter', 'pro', 'business')),
  name text NOT NULL,
  description text NOT NULL,
  max_chatbots int NOT NULL CHECK (max_chatbots > 0),
  monthly_messages int NOT NULL CHECK (monthly_messages > 0),
  monthly_tokens bigint NOT NULL CHECK (monthly_tokens > 0),
  max_knowledge_storage_mb int NOT NULL CHECK (max_knowledge_storage_mb > 0),
  max_members int NOT NULL CHECK (max_members > 0),
  allowed_models jsonb NOT NULL DEFAULT '["openai/gpt-oss-20b"]'::jsonb,
  features jsonb NOT NULL DEFAULT '{}'::jsonb,
  sort_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.plan_definitions (
  tier, name, description, max_chatbots, monthly_messages, monthly_tokens,
  max_knowledge_storage_mb, max_members, allowed_models, features, sort_order
)
VALUES
  (
    'free',
    'Free',
    'Evaluate DEVANS IQ with core chatbot studio, RAG knowledge, and widget embedding.',
    2, 200, 250000, 10, 2,
    '["openai/gpt-oss-20b"]'::jsonb,
    '{"advancedAnalytics": false, "customBranding": false, "prioritySupport": false}'::jsonb,
    1
  ),
  (
    'starter',
    'Starter',
    'For small businesses launching production AI assistants.',
    5, 2500, 2500000, 50, 5,
    '["openai/gpt-oss-20b", "qwen/qwen3.8-27b"]'::jsonb,
    '{"advancedAnalytics": true, "customBranding": false, "prioritySupport": false}'::jsonb,
    2
  ),
  (
    'pro',
    'Pro',
    'For growing teams needing higher quotas, flagship models, and custom branding.',
    15, 15000, 15000000, 250, 15,
    '["openai/gpt-oss-20b", "openai/gpt-oss-120b", "qwen/qwen3.8-27b"]'::jsonb,
    '{"advancedAnalytics": true, "customBranding": true, "prioritySupport": false}'::jsonb,
    3
  ),
  (
    'business',
    'Business',
    'For agencies and enterprises managing multiple brands and high message volume.',
    50, 75000, 75000000, 1024, 50,
    '["openai/gpt-oss-20b", "openai/gpt-oss-120b", "qwen/qwen3.8-27b"]'::jsonb,
    '{"advancedAnalytics": true, "customBranding": true, "prioritySupport": true}'::jsonb,
    4
  )
ON CONFLICT (tier) DO NOTHING;

ALTER TABLE public.plan_definitions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "plan_definitions_select_auth" ON public.plan_definitions;
CREATE POLICY "plan_definitions_select_auth" ON public.plan_definitions
  FOR SELECT TO authenticated
  USING (is_active = true);

-- 2. Workspace Subscriptions, History & Invoice-Ready Tables
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL UNIQUE REFERENCES public.workspaces(id) ON DELETE CASCADE,
  plan_tier text NOT NULL REFERENCES public.plan_definitions(tier) DEFAULT 'free',
  status text NOT NULL CHECK (
    status IN ('free_active', 'trialing', 'pending_payment', 'active', 'past_due', 'canceled', 'expired')
  ) DEFAULT 'free_active',
  billing_cycle text NOT NULL CHECK (billing_cycle IN ('monthly', 'annual', 'custom')) DEFAULT 'monthly',
  current_period_start timestamptz NOT NULL DEFAULT date_trunc('month', now()),
  current_period_end timestamptz NOT NULL DEFAULT (date_trunc('month', now()) + interval '1 month'),
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  provider text,
  provider_subscription_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_subscriptions_updated_at ON public.subscriptions;
CREATE TRIGGER trg_subscriptions_updated_at
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "subscriptions_select_member" ON public.subscriptions;
CREATE POLICY "subscriptions_select_member" ON public.subscriptions
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE TABLE IF NOT EXISTS public.subscription_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  subscription_id uuid NOT NULL REFERENCES public.subscriptions(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  previous_tier text,
  new_tier text NOT NULL,
  previous_status text,
  new_status text NOT NULL,
  reason text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_subscription_history_ws_created
  ON public.subscription_history(workspace_id, created_at DESC);

ALTER TABLE public.subscription_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "subscription_history_select_admin" ON public.subscription_history;
CREATE POLICY "subscription_history_select_admin" ON public.subscription_history
  FOR SELECT TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin']::public.workspace_role[]));

CREATE TABLE IF NOT EXISTS public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  subscription_id uuid REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  invoice_number text NOT NULL UNIQUE,
  plan_tier text NOT NULL,
  billing_cycle text NOT NULL,
  status text NOT NULL CHECK (status IN ('draft', 'open', 'void', 'uncollectible', 'paid')) DEFAULT 'draft',
  amount_cents int NOT NULL DEFAULT 0 CHECK (amount_cents >= 0),
  currency text NOT NULL DEFAULT 'USD',
  period_start timestamptz,
  period_end timestamptz,
  issued_at timestamptz NOT NULL DEFAULT now(),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_invoices_ws_issued
  ON public.invoices(workspace_id, issued_at DESC);

ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "invoices_select_admin" ON public.invoices;
CREATE POLICY "invoices_select_admin" ON public.invoices
  FOR SELECT TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin']::public.workspace_role[]));

-- Backfill subscriptions for all existing workspaces
INSERT INTO public.subscriptions (workspace_id, plan_tier, status)
SELECT w.id, 'free', 'free_active'
FROM public.workspaces w
WHERE NOT EXISTS (
  SELECT 1 FROM public.subscriptions s WHERE s.workspace_id = w.id
);

-- Ensure new workspaces always receive a default free subscription
CREATE OR REPLACE FUNCTION public.handle_new_workspace_subscription()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  INSERT INTO public.subscriptions (workspace_id, plan_tier, status)
  VALUES (NEW.id, 'free', 'free_active')
  ON CONFLICT (workspace_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_workspace_default_subscription ON public.workspaces;
CREATE TRIGGER trg_workspace_default_subscription
  AFTER INSERT ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_workspace_subscription();

-- 3. Effective Workspace Entitlements Helper (treats expired/canceled/pending_payment as free)
CREATE OR REPLACE FUNCTION public.get_effective_workspace_plan(p_workspace_id uuid)
RETURNS public.plan_definitions
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_sub public.subscriptions;
  v_effective_tier text := 'free';
  v_plan public.plan_definitions;
BEGIN
  SELECT * INTO v_sub FROM public.subscriptions WHERE workspace_id = p_workspace_id;

  IF FOUND THEN
    IF v_sub.status IN ('active', 'trialing', 'free_active', 'past_due')
       AND (v_sub.current_period_end IS NULL OR v_sub.current_period_end > now() OR v_sub.plan_tier = 'free') THEN
      v_effective_tier := v_sub.plan_tier;
    END IF;
  END IF;

  SELECT * INTO v_plan FROM public.plan_definitions WHERE tier = v_effective_tier;
  IF NOT FOUND THEN
    SELECT * INTO v_plan FROM public.plan_definitions WHERE tier = 'free';
  END IF;

  RETURN v_plan;
END;
$$;

REVOKE ALL ON FUNCTION public.get_effective_workspace_plan(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_effective_workspace_plan(uuid) TO authenticated, service_role;

-- 4. TTL-Based Atomic Quota Reservations (fixes orphaned reservation risk)
CREATE TABLE IF NOT EXISTS public.quota_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  chatbot_id uuid NOT NULL,
  period_start date NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '90 seconds'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_quota_res_bot_ws
    FOREIGN KEY (chatbot_id, workspace_id)
    REFERENCES public.chatbots(id, workspace_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_quota_reservations_lookup
  ON public.quota_reservations(workspace_id, period_start, expires_at);

ALTER TABLE public.quota_reservations ENABLE ROW LEVEL SECURITY;

-- Replace reserve_widget_quota with subscription-aware + TTL reservation cleanup
DROP FUNCTION IF EXISTS public.reserve_widget_quota(uuid, uuid, int);
CREATE OR REPLACE FUNCTION public.reserve_widget_quota(
  p_workspace_id uuid,
  p_chatbot_id uuid,
  p_monthly_limit int DEFAULT NULL
)
RETURNS TABLE (allowed boolean, current_total int, reservation_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_period date := date_trunc('month', now())::date;
  v_plan public.plan_definitions;
  v_msg_limit int;
  v_token_limit bigint;
  v_msg_used int := 0;
  v_tokens_used bigint := 0;
  v_active_res int := 0;
  v_res_id uuid;
BEGIN
  IF current_setting('request.jwt.claim.role', true) IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Unauthorized: service_role required' USING ERRCODE = '42501';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_workspace_id::text || ':' || v_period::text));

  -- Clean up only expired reservations (90s TTL protects active streaming requests)
  DELETE FROM public.quota_reservations
  WHERE workspace_id = p_workspace_id
    AND expires_at <= now();

  v_plan := public.get_effective_workspace_plan(p_workspace_id);
  v_msg_limit := COALESCE(p_monthly_limit, v_plan.monthly_messages);
  v_token_limit := v_plan.monthly_tokens;

  SELECT
    COALESCE(SUM(messages_count), 0)::int,
    COALESCE(SUM(tokens_used), 0)::bigint
  INTO v_msg_used, v_tokens_used
  FROM public.chatbot_usage
  WHERE workspace_id = p_workspace_id
    AND period_start = v_period;

  SELECT COUNT(*)::int INTO v_active_res
  FROM public.quota_reservations
  WHERE workspace_id = p_workspace_id
    AND period_start = v_period
    AND expires_at > now();

  IF (v_msg_used + v_active_res) >= v_msg_limit OR v_tokens_used >= v_token_limit THEN
    RETURN QUERY SELECT false, (v_msg_used + v_active_res), NULL::uuid;
    RETURN;
  END IF;

  INSERT INTO public.quota_reservations (workspace_id, chatbot_id, period_start, expires_at)
  VALUES (p_workspace_id, p_chatbot_id, v_period, now() + interval '90 seconds')
  RETURNING id INTO v_res_id;

  -- Keep reserved_count synced for observability
  INSERT INTO public.chatbot_usage (workspace_id, chatbot_id, period_start, messages_count, reserved_count)
  VALUES (p_workspace_id, p_chatbot_id, v_period, 0, 1)
  ON CONFLICT (chatbot_id, period_start) DO UPDATE
    SET reserved_count = (
      SELECT COUNT(*)::int FROM public.quota_reservations qr
      WHERE qr.chatbot_id = p_chatbot_id AND qr.period_start = v_period AND qr.expires_at > now()
    ),
    updated_at = now();

  RETURN QUERY SELECT true, (v_msg_used + v_active_res + 1), v_res_id;
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_widget_quota(uuid, uuid, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_widget_quota(uuid, uuid, int) TO service_role;

DROP FUNCTION IF EXISTS public.release_widget_quota(uuid, uuid);
CREATE OR REPLACE FUNCTION public.release_widget_quota(
  p_workspace_id uuid,
  p_chatbot_id uuid,
  p_reservation_id uuid DEFAULT NULL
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

  IF p_reservation_id IS NOT NULL THEN
    DELETE FROM public.quota_reservations WHERE id = p_reservation_id;
  ELSE
    DELETE FROM public.quota_reservations
    WHERE workspace_id = p_workspace_id AND chatbot_id = p_chatbot_id AND expires_at <= now();
  END IF;

  UPDATE public.chatbot_usage
  SET reserved_count = (
        SELECT COUNT(*)::int FROM public.quota_reservations qr
        WHERE qr.chatbot_id = p_chatbot_id AND qr.period_start = v_period AND qr.expires_at > now()
      ),
      updated_at = now()
  WHERE workspace_id = p_workspace_id
    AND chatbot_id = p_chatbot_id
    AND period_start = v_period;
END;
$$;

REVOKE ALL ON FUNCTION public.release_widget_quota(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_widget_quota(uuid, uuid, uuid) TO service_role;

-- Update record_chat_turn to accept optional p_reservation_id
DROP FUNCTION IF EXISTS public.record_chat_turn(uuid, uuid, public.conversation_source, text, text, text, text, int, int, jsonb);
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
  p_citations jsonb DEFAULT '[]'::jsonb,
  p_reservation_id uuid DEFAULT NULL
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

  SELECT workspace_id INTO v_ws_id FROM public.chatbots WHERE id = p_chatbot_id;
  IF v_ws_id IS NULL THEN
    RAISE EXCEPTION 'Chatbot not found' USING ERRCODE = 'P0002';
  END IF;

  IF p_conversation_id IS NOT NULL THEN
    SELECT id INTO v_conv_id
    FROM public.conversations
    WHERE id = p_conversation_id AND chatbot_id = p_chatbot_id AND workspace_id = v_ws_id;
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
    conversation_id, workspace_id, role, content, tokens_in, tokens_out, model, citations
  )
  VALUES (
    v_conv_id, v_ws_id, 'assistant', p_assistant_message,
    GREATEST(p_tokens_in, 0), GREATEST(p_tokens_out, 0), p_model, COALESCE(p_citations, '[]'::jsonb)
  );

  IF p_reservation_id IS NOT NULL THEN
    DELETE FROM public.quota_reservations WHERE id = p_reservation_id;
  END IF;

  INSERT INTO public.chatbot_usage (workspace_id, chatbot_id, period_start, messages_count, reserved_count, tokens_used)
  VALUES (
    v_ws_id, p_chatbot_id, v_period, 1, 0,
    GREATEST(p_tokens_in, 0) + GREATEST(p_tokens_out, 0)
  )
  ON CONFLICT (chatbot_id, period_start) DO UPDATE
    SET messages_count = public.chatbot_usage.messages_count + 1,
        reserved_count = (
          SELECT COUNT(*)::int FROM public.quota_reservations qr
          WHERE qr.chatbot_id = p_chatbot_id AND qr.period_start = v_period AND qr.expires_at > now()
        ),
        tokens_used = public.chatbot_usage.tokens_used + GREATEST(p_tokens_in, 0) + GREATEST(p_tokens_out, 0),
        updated_at = now();

  RETURN v_conv_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_chat_turn(uuid, uuid, public.conversation_source, text, text, text, text, int, int, jsonb, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_chat_turn(uuid, uuid, public.conversation_source, text, text, text, text, int, int, jsonb, uuid) TO service_role;

-- 5. Server-Side Entitlement Enforcement Triggers & RPC Updates

-- 5a. Enforce max_chatbots on chatbots INSERT
CREATE OR REPLACE FUNCTION public.enforce_workspace_chatbot_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_plan public.plan_definitions;
  v_count int;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('bot_limit:' || NEW.workspace_id::text));
  v_plan := public.get_effective_workspace_plan(NEW.workspace_id);

  SELECT COUNT(*)::int INTO v_count
  FROM public.chatbots
  WHERE workspace_id = NEW.workspace_id;

  IF v_count >= v_plan.max_chatbots THEN
    RAISE EXCEPTION 'Chatbot limit reached for your % plan (max % chatbots). Upgrade to add more.', v_plan.name, v_plan.max_chatbots
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_chatbot_limit ON public.chatbots;
CREATE TRIGGER trg_enforce_chatbot_limit
  BEFORE INSERT ON public.chatbots
  FOR EACH ROW EXECUTE FUNCTION public.enforce_workspace_chatbot_limit();

-- 5b. Enforce max_members on workspace_members INSERT (exempting initial owner on brand-new workspace)
CREATE OR REPLACE FUNCTION public.enforce_workspace_member_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_plan public.plan_definitions;
  v_count int;
BEGIN
  IF NEW.role = 'owner' THEN
    RETURN NEW;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('member_limit:' || NEW.workspace_id::text));
  v_plan := public.get_effective_workspace_plan(NEW.workspace_id);

  SELECT COUNT(*)::int INTO v_count
  FROM public.workspace_members
  WHERE workspace_id = NEW.workspace_id;

  IF v_count >= v_plan.max_members THEN
    RAISE EXCEPTION 'Workspace member limit reached for your % plan (max % members).', v_plan.name, v_plan.max_members
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_member_limit ON public.workspace_members;
CREATE TRIGGER trg_enforce_member_limit
  BEFORE INSERT ON public.workspace_members
  FOR EACH ROW EXECUTE FUNCTION public.enforce_workspace_member_limit();

-- 5c. Enforce max_knowledge_storage_mb inside enqueue_knowledge_source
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
  v_plan public.plan_definitions;
  v_used_bytes bigint := 0;
  v_new_bytes bigint := 0;
  v_limit_bytes bigint;
  created_source public.knowledge_sources;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT workspace_id INTO v_ws_id FROM public.chatbots WHERE id = p_chatbot_id;
  IF v_ws_id IS NULL THEN
    RAISE EXCEPTION 'Chatbot not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.is_workspace_member(v_ws_id) THEN
    RAISE EXCEPTION 'Unauthorized: not a member of the chatbot workspace' USING ERRCODE = '42501';
  END IF;

  IF p_storage_path IS NOT NULL AND split_part(p_storage_path, '/', 1) <> v_ws_id::text THEN
    RAISE EXCEPTION 'Invalid storage path for workspace' USING ERRCODE = '42501';
  END IF;

  v_plan := public.get_effective_workspace_plan(v_ws_id);
  v_limit_bytes := v_plan.max_knowledge_storage_mb::bigint * 1024 * 1024;

  SELECT COALESCE(SUM(
    COALESCE((metadata ->> 'fileSize')::bigint, 0) + COALESCE(octet_length(raw_content), 0)
  ), 0)::bigint
  INTO v_used_bytes
  FROM public.knowledge_sources
  WHERE workspace_id = v_ws_id;

  v_new_bytes := COALESCE((p_metadata ->> 'fileSize')::bigint, 0) + COALESCE(octet_length(p_raw_content), 0);

  IF (v_used_bytes + v_new_bytes) > v_limit_bytes THEN
    RAISE EXCEPTION 'Knowledge storage allowance reached for your % plan (% MB max).', v_plan.name, v_plan.max_knowledge_storage_mb
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.knowledge_sources (
    chatbot_id, workspace_id, source_type, title, source_url, storage_path,
    raw_content, content_hash, status, metadata
  )
  VALUES (
    p_chatbot_id, v_ws_id, p_source_type, trim(p_title), p_source_url, p_storage_path,
    p_raw_content, p_content_hash, 'pending', COALESCE(p_metadata, '{}'::jsonb)
  )
  RETURNING * INTO created_source;

  INSERT INTO public.ingestion_jobs (source_id, workspace_id, status)
  VALUES (created_source.id, v_ws_id, 'queued');

  INSERT INTO public.audit_logs (workspace_id, actor_id, action, target_type, target_id, metadata)
  VALUES (
    v_ws_id, caller_id, 'knowledge.queued', 'knowledge_source', created_source.id,
    jsonb_build_object('source_type', p_source_type, 'title', trim(p_title))
  );

  RETURN created_source;
END;
$$;

-- 6. Subscription & Plan Management RPCs
CREATE OR REPLACE FUNCTION public.request_workspace_plan_change(
  p_workspace_id uuid,
  p_new_tier text,
  p_billing_cycle text DEFAULT 'monthly'
)
RETURNS public.subscriptions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  caller_id uuid := auth.uid();
  v_sub public.subscriptions;
  v_plan public.plan_definitions;
  v_next_status text;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF NOT public.has_workspace_role(p_workspace_id, ARRAY['owner']::public.workspace_role[]) THEN
    RAISE EXCEPTION 'Only workspace owners can manage subscription plans.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_plan FROM public.plan_definitions WHERE tier = p_new_tier AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or inactive plan tier.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_sub FROM public.subscriptions WHERE workspace_id = p_workspace_id FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.subscriptions (workspace_id, plan_tier, status)
    VALUES (p_workspace_id, 'free', 'free_active')
    RETURNING * INTO v_sub;
  END IF;

  IF p_new_tier = 'free' THEN
    -- Self-serve downgrade to Free preserves all existing data and sets status = free_active
    v_next_status := 'free_active';
    UPDATE public.subscriptions
    SET plan_tier = 'free',
        status = v_next_status,
        billing_cycle = 'monthly',
        cancel_at_period_end = false
    WHERE id = v_sub.id
    RETURNING * INTO v_sub;
  ELSE
    -- Paid tiers stay pending_payment until verified payment or admin provisioning (never fake active!)
    v_next_status := 'pending_payment';
    INSERT INTO public.invoices (
      workspace_id, subscription_id, invoice_number, plan_tier, billing_cycle, status,
      amount_cents, period_start, period_end, metadata
    )
    VALUES (
      p_workspace_id, v_sub.id,
      'INV-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
      p_new_tier, p_billing_cycle, 'draft', 0,
      now(), now() + interval '1 month',
      jsonb_build_object('note', 'Awaiting payment gateway integration or administrative provisioning')
    );

    UPDATE public.subscriptions
    SET status = CASE WHEN v_sub.plan_tier = 'free' THEN 'pending_payment' ELSE v_sub.status END,
        billing_cycle = p_billing_cycle,
        metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('requested_tier', p_new_tier)
    WHERE id = v_sub.id
    RETURNING * INTO v_sub;
  END IF;

  INSERT INTO public.subscription_history (
    workspace_id, subscription_id, actor_id, previous_tier, new_tier, previous_status, new_status, reason
  )
  VALUES (
    p_workspace_id, v_sub.id, caller_id, v_sub.plan_tier, p_new_tier, v_sub.status, v_next_status,
    CASE WHEN p_new_tier = 'free' THEN 'Owner switched to Free plan' ELSE 'Owner requested plan upgrade (pending payment)' END
  );

  INSERT INTO public.audit_logs (workspace_id, actor_id, action, target_type, target_id, metadata)
  VALUES (
    p_workspace_id, caller_id, 'subscription.plan_requested', 'subscription', v_sub.id,
    jsonb_build_object('requested_tier', p_new_tier, 'billing_cycle', p_billing_cycle, 'status', v_next_status)
  );

  RETURN v_sub;
END;
$$;

REVOKE ALL ON FUNCTION public.request_workspace_plan_change(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_workspace_plan_change(uuid, text, text) TO authenticated;

-- Admin / System Plan Assignment (service_role ONLY)
CREATE OR REPLACE FUNCTION public.admin_assign_workspace_plan(
  p_workspace_id uuid,
  p_plan_tier text,
  p_status text DEFAULT 'active',
  p_billing_cycle text DEFAULT 'monthly',
  p_period_end timestamptz DEFAULT (now() + interval '1 month'),
  p_reason text DEFAULT 'Administrative plan assignment'
)
RETURNS public.subscriptions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_prev public.subscriptions;
  v_next public.subscriptions;
BEGIN
  IF current_setting('request.jwt.claim.role', true) IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Unauthorized: service_role required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_prev FROM public.subscriptions WHERE workspace_id = p_workspace_id FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.subscriptions (workspace_id, plan_tier, status, billing_cycle, current_period_start, current_period_end)
    VALUES (p_workspace_id, p_plan_tier, p_status, p_billing_cycle, now(), p_period_end)
    RETURNING * INTO v_next;
  ELSE
    UPDATE public.subscriptions
    SET plan_tier = p_plan_tier,
        status = p_status,
        billing_cycle = p_billing_cycle,
        current_period_start = now(),
        current_period_end = p_period_end
    WHERE id = v_prev.id
    RETURNING * INTO v_next;
  END IF;

  INSERT INTO public.subscription_history (
    workspace_id, subscription_id, actor_id, previous_tier, new_tier, previous_status, new_status, reason
  )
  VALUES (
    p_workspace_id, v_next.id, NULL, v_prev.plan_tier, p_plan_tier, v_prev.status, p_status, p_reason
  );

  INSERT INTO public.audit_logs (workspace_id, actor_id, actor_type, action, target_type, target_id, metadata)
  VALUES (
    p_workspace_id, NULL, 'system', 'subscription.assigned', 'subscription', v_next.id,
    jsonb_build_object('plan_tier', p_plan_tier, 'status', p_status, 'reason', p_reason)
  );

  RETURN v_next;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_assign_workspace_plan(uuid, text, text, text, timestamptz, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_assign_workspace_plan(uuid, text, text, text, timestamptz, text) TO service_role;

-- 7. Email Notification Logs Table
CREATE TABLE IF NOT EXISTS public.email_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid REFERENCES public.workspaces(id) ON DELETE CASCADE,
  recipient_email text NOT NULL,
  template_key text NOT NULL CHECK (
    template_key IN (
      'welcome',
      'workspace_invitation',
      'invitation_reminder',
      'usage_threshold',
      'subscription_notice',
      'security_notice'
    )
  ),
  idempotency_key text UNIQUE,
  provider text NOT NULL DEFAULT 'resend',
  provider_message_id text,
  status text NOT NULL CHECK (status IN ('queued', 'sent', 'failed', 'skipped_unconfigured')) DEFAULT 'queued',
  error_message text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_logs_ws_created
  ON public.email_logs(workspace_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_email_logs_updated_at ON public.email_logs;
CREATE TRIGGER trg_email_logs_updated_at
  BEFORE UPDATE ON public.email_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "email_logs_select_admin" ON public.email_logs;
CREATE POLICY "email_logs_select_admin" ON public.email_logs
  FOR SELECT TO authenticated
  USING (
    workspace_id IS NOT NULL
    AND public.has_workspace_role(workspace_id, ARRAY['owner', 'admin']::public.workspace_role[])
  );

-- 8. Comprehensive Audit Logs Enhancements & Triggers
ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS actor_type text NOT NULL DEFAULT 'user'
  CHECK (actor_type IN ('user', 'system'));

-- Mark existing system-generated rows (actor_id IS NULL) as 'system'
UPDATE public.audit_logs SET actor_type = 'system' WHERE actor_id IS NULL;

-- Auto-audit triggers for workspace rename, member role/removal, chatbot CRUD, knowledge deletion
CREATE OR REPLACE FUNCTION public.audit_workspace_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.name IS DISTINCT FROM OLD.name THEN
    INSERT INTO public.audit_logs (workspace_id, actor_id, actor_type, action, target_type, target_id, metadata)
    VALUES (
      NEW.id, auth.uid(), CASE WHEN auth.uid() IS NULL THEN 'system' ELSE 'user' END,
      'workspace.renamed', 'workspace', NEW.id,
      jsonb_build_object('old_name', OLD.name, 'new_name', NEW.name)
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_workspaces ON public.workspaces;
CREATE TRIGGER trg_audit_workspaces
  AFTER UPDATE ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION public.audit_workspace_changes();

CREATE OR REPLACE FUNCTION public.audit_member_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.role IS DISTINCT FROM OLD.role THEN
    INSERT INTO public.audit_logs (workspace_id, actor_id, actor_type, action, target_type, target_id, metadata)
    VALUES (
      NEW.workspace_id, auth.uid(), CASE WHEN auth.uid() IS NULL THEN 'system' ELSE 'user' END,
      'member.role_changed', 'user', NEW.user_id,
      jsonb_build_object('old_role', OLD.role, 'new_role', NEW.role)
    );
  ELSIF TG_OP = 'DELETE' THEN
    -- Only log if workspace still exists (avoid FK error on workspace cascade delete)
    IF EXISTS (SELECT 1 FROM public.workspaces WHERE id = OLD.workspace_id) THEN
      INSERT INTO public.audit_logs (workspace_id, actor_id, actor_type, action, target_type, target_id, metadata)
      VALUES (
        OLD.workspace_id, auth.uid(), CASE WHEN auth.uid() IS NULL THEN 'system' ELSE 'user' END,
        'member.removed', 'user', OLD.user_id,
        jsonb_build_object('removed_role', OLD.role)
      );
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_members ON public.workspace_members;
CREATE TRIGGER trg_audit_members
  AFTER UPDATE OR DELETE ON public.workspace_members
  FOR EACH ROW EXECUTE FUNCTION public.audit_member_changes();

CREATE OR REPLACE FUNCTION public.audit_chatbot_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_logs (workspace_id, actor_id, actor_type, action, target_type, target_id, metadata)
    VALUES (
      NEW.workspace_id, auth.uid(), CASE WHEN auth.uid() IS NULL THEN 'system' ELSE 'user' END,
      'chatbot.created', 'chatbot', NEW.id,
      jsonb_build_object('name', NEW.name, 'public_id', NEW.public_id)
    );
  ELSIF TG_OP = 'UPDATE' AND (NEW.name IS DISTINCT FROM OLD.name OR NEW.description IS DISTINCT FROM OLD.description) THEN
    INSERT INTO public.audit_logs (workspace_id, actor_id, actor_type, action, target_type, target_id, metadata)
    VALUES (
      NEW.workspace_id, auth.uid(), CASE WHEN auth.uid() IS NULL THEN 'system' ELSE 'user' END,
      'chatbot.updated', 'chatbot', NEW.id,
      jsonb_build_object('name', NEW.name)
    );
  ELSIF TG_OP = 'DELETE' THEN
    IF EXISTS (SELECT 1 FROM public.workspaces WHERE id = OLD.workspace_id) THEN
      INSERT INTO public.audit_logs (workspace_id, actor_id, actor_type, action, target_type, target_id, metadata)
      VALUES (
        OLD.workspace_id, auth.uid(), CASE WHEN auth.uid() IS NULL THEN 'system' ELSE 'user' END,
        'chatbot.deleted', 'chatbot', OLD.id,
        jsonb_build_object('name', OLD.name, 'public_id', OLD.public_id)
      );
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_chatbots ON public.chatbots;
CREATE TRIGGER trg_audit_chatbots
  AFTER INSERT OR UPDATE OR DELETE ON public.chatbots
  FOR EACH ROW EXECUTE FUNCTION public.audit_chatbot_changes();

CREATE OR REPLACE FUNCTION public.audit_knowledge_deletes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.workspaces WHERE id = OLD.workspace_id)
     AND EXISTS (SELECT 1 FROM public.chatbots WHERE id = OLD.chatbot_id) THEN
    INSERT INTO public.audit_logs (workspace_id, actor_id, actor_type, action, target_type, target_id, metadata)
    VALUES (
      OLD.workspace_id, auth.uid(), CASE WHEN auth.uid() IS NULL THEN 'system' ELSE 'user' END,
      'knowledge.deleted', 'knowledge_source', OLD.id,
      jsonb_build_object('title', OLD.title, 'source_type', OLD.source_type)
    );
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_knowledge_deletes ON public.knowledge_sources;
CREATE TRIGGER trg_audit_knowledge_deletes
  AFTER DELETE ON public.knowledge_sources
  FOR EACH ROW EXECUTE FUNCTION public.audit_knowledge_deletes();

-- 9. Analytics Aggregation RPC (Workspace-authorized, real DB data, date-filtered)
CREATE OR REPLACE FUNCTION public.get_workspace_analytics(
  p_workspace_id uuid,
  p_days int DEFAULT 30,
  p_chatbot_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_days int := LEAST(GREATEST(p_days, 1), 365);
  v_since timestamptz := date_trunc('day', now()) - make_interval(days => v_days - 1);
  v_summary jsonb;
  v_daily jsonb;
  v_per_bot jsonb;
  v_recent jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_workspace_member(p_workspace_id) THEN
    RAISE EXCEPTION 'Unauthorized: workspace access denied' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'total_chatbots', (SELECT COUNT(*)::int FROM public.chatbots c WHERE c.workspace_id = p_workspace_id AND (p_chatbot_id IS NULL OR c.id = p_chatbot_id)),
    'published_chatbots', (SELECT COUNT(*)::int FROM public.chatbots c WHERE c.workspace_id = p_workspace_id AND c.status = 'published' AND (p_chatbot_id IS NULL OR c.id = p_chatbot_id)),
    'unpublished_chatbots', (SELECT COUNT(*)::int FROM public.chatbots c WHERE c.workspace_id = p_workspace_id AND c.status <> 'published' AND (p_chatbot_id IS NULL OR c.id = p_chatbot_id)),
    'total_conversations', (SELECT COUNT(*)::int FROM public.conversations cv WHERE cv.workspace_id = p_workspace_id AND cv.created_at >= v_since AND (p_chatbot_id IS NULL OR cv.chatbot_id = p_chatbot_id)),
    'total_messages', (
      SELECT COUNT(*)::int
      FROM public.messages m
      JOIN public.conversations cv ON cv.id = m.conversation_id
      WHERE m.workspace_id = p_workspace_id
        AND m.created_at >= v_since
        AND (p_chatbot_id IS NULL OR cv.chatbot_id = p_chatbot_id)
    ),
    'total_tokens', (
      SELECT COALESCE(SUM(m.tokens_in + m.tokens_out), 0)::bigint
      FROM public.messages m
      JOIN public.conversations cv ON cv.id = m.conversation_id
      WHERE m.workspace_id = p_workspace_id
        AND m.created_at >= v_since
        AND (p_chatbot_id IS NULL OR cv.chatbot_id = p_chatbot_id)
    ),
    'month_messages_quota_used', (
      SELECT COALESCE(SUM(cu.messages_count), 0)::int
      FROM public.chatbot_usage cu
      WHERE cu.workspace_id = p_workspace_id
        AND cu.period_start = date_trunc('month', now())::date
    ),
    'month_tokens_quota_used', (
      SELECT COALESCE(SUM(cu.tokens_used), 0)::bigint
      FROM public.chatbot_usage cu
      WHERE cu.workspace_id = p_workspace_id
        AND cu.period_start = date_trunc('month', now())::date
    )
  ) INTO v_summary;

  WITH days AS (
    SELECT generate_series(date_trunc('day', v_since), date_trunc('day', now()), interval '1 day')::date AS day
  ),
  msg_agg AS (
    SELECT
      date_trunc('day', m.created_at)::date AS day,
      COUNT(*) FILTER (WHERE m.role = 'assistant')::int AS assistant_turns,
      COUNT(*)::int AS messages,
      COALESCE(SUM(m.tokens_in + m.tokens_out), 0)::bigint AS tokens
    FROM public.messages m
    JOIN public.conversations cv ON cv.id = m.conversation_id
    WHERE m.workspace_id = p_workspace_id
      AND m.created_at >= v_since
      AND (p_chatbot_id IS NULL OR cv.chatbot_id = p_chatbot_id)
    GROUP BY 1
  ),
  conv_agg AS (
    SELECT date_trunc('day', cv.created_at)::date AS day, COUNT(*)::int AS conversations
    FROM public.conversations cv
    WHERE cv.workspace_id = p_workspace_id
      AND cv.created_at >= v_since
      AND (p_chatbot_id IS NULL OR cv.chatbot_id = p_chatbot_id)
    GROUP BY 1
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'day', d.day,
        'conversations', COALESCE(ca.conversations, 0),
        'messages', COALESCE(ma.messages, 0),
        'tokens', COALESCE(ma.tokens, 0)
      )
      ORDER BY d.day ASC
    ),
    '[]'::jsonb
  )
  INTO v_daily
  FROM days d
  LEFT JOIN conv_agg ca ON ca.day = d.day
  LEFT JOIN msg_agg ma ON ma.day = d.day;

  SELECT COALESCE(
    jsonb_agg(row_obj ORDER BY (row_obj ->> 'messages')::int DESC, (row_obj ->> 'name') ASC),
    '[]'::jsonb
  )
  INTO v_per_bot
  FROM (
    SELECT jsonb_build_object(
      'chatbot_id', c.id,
      'name', c.name,
      'status', c.status,
      'conversations', (
        SELECT COUNT(*)::int FROM public.conversations cv
        WHERE cv.chatbot_id = c.id AND cv.created_at >= v_since
      ),
      'messages', (
        SELECT COUNT(*)::int FROM public.messages m
        JOIN public.conversations cv ON cv.id = m.conversation_id
        WHERE cv.chatbot_id = c.id AND m.created_at >= v_since
      ),
      'tokens', (
        SELECT COALESCE(SUM(m.tokens_in + m.tokens_out), 0)::bigint
        FROM public.messages m
        JOIN public.conversations cv ON cv.id = m.conversation_id
        WHERE cv.chatbot_id = c.id AND m.created_at >= v_since
      ),
      'widget_loads', (
        SELECT COUNT(*)::int FROM public.widget_events we
        WHERE we.chatbot_id = c.id AND we.event_type = 'widget_loaded' AND we.created_at >= v_since
      )
    ) AS row_obj
    FROM public.chatbots c
    WHERE c.workspace_id = p_workspace_id
      AND (p_chatbot_id IS NULL OR c.id = p_chatbot_id)
  ) sub;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', al.id,
        'action', al.action,
        'actor_type', al.actor_type,
        'target_type', al.target_type,
        'created_at', al.created_at
      )
      ORDER BY al.created_at DESC
    ),
    '[]'::jsonb
  )
  INTO v_recent
  FROM (
    SELECT id, action, actor_type, target_type, created_at
    FROM public.audit_logs
    WHERE workspace_id = p_workspace_id
    ORDER BY created_at DESC
    LIMIT 10
  ) al;

  RETURN jsonb_build_object(
    'days', v_days,
    'summary', v_summary,
    'daily', v_daily,
    'per_chatbot', v_per_bot,
    'recent_activity', v_recent
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_workspace_analytics(uuid, int, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_workspace_analytics(uuid, int, uuid) TO authenticated;
