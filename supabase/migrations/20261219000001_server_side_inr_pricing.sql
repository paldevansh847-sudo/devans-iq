-- ============================================================================
-- DEVANS IQ — Server-Side INR Pricing, 1-Free-Workspace Cap & Custom Branding
-- Forward-only migration (safe to apply after 20261218000016).
-- ============================================================================

-- 1. Add server-controlled INR pricing columns (paise) to plan_definitions
ALTER TABLE public.plan_definitions
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS price_monthly_paise bigint NOT NULL DEFAULT 0 CHECK (price_monthly_paise >= 0),
  ADD COLUMN IF NOT EXISTS price_annual_paise bigint NOT NULL DEFAULT 0 CHECK (price_annual_paise >= 0);

UPDATE public.plan_definitions
SET
  currency = 'INR',
  price_monthly_paise = CASE tier
    WHEN 'free' THEN 0
    WHEN 'starter' THEN 49900
    WHEN 'pro' THEN 199900
    WHEN 'business' THEN 599900
    ELSE 0
  END,
  price_annual_paise = CASE tier
    WHEN 'free' THEN 0
    WHEN 'starter' THEN 499000
    WHEN 'pro' THEN 1999000
    WHEN 'business' THEN 5999000
    ELSE 0
  END,
  updated_at = now()
WHERE tier IN ('free', 'starter', 'pro', 'business');

-- Keep plan_definitions strictly read-only for clients (public + authenticated SELECT, no client writes)
REVOKE ALL ON TABLE public.plan_definitions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.plan_definitions TO anon, authenticated;

DROP POLICY IF EXISTS "plan_definitions_select_auth" ON public.plan_definitions;
DROP POLICY IF EXISTS "plan_definitions_select_public" ON public.plan_definitions;
CREATE POLICY "plan_definitions_select_public" ON public.plan_definitions
  FOR SELECT TO anon, authenticated
  USING (is_active = true);

-- 2. Update request_workspace_plan_change to derive invoice amount & currency strictly from DB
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
  v_cycle text := lower(trim(COALESCE(p_billing_cycle, 'monthly')));
  v_amount_paise bigint := 0;
  v_period_interval interval;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF NOT public.has_workspace_role(p_workspace_id, ARRAY['owner']::public.workspace_role[]) THEN
    RAISE EXCEPTION 'Only workspace owners can manage subscription plans.' USING ERRCODE = '42501';
  END IF;

  IF v_cycle NOT IN ('monthly', 'annual') THEN
    RAISE EXCEPTION 'Billing cycle must be monthly or annual.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_plan FROM public.plan_definitions WHERE tier = p_new_tier AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or inactive plan tier.' USING ERRCODE = '22023';
  END IF;

  v_amount_paise := CASE WHEN v_cycle = 'annual' THEN v_plan.price_annual_paise ELSE v_plan.price_monthly_paise END;
  v_period_interval := CASE WHEN v_cycle = 'annual' THEN interval '1 year' ELSE interval '1 month' END;

  SELECT * INTO v_sub FROM public.subscriptions WHERE workspace_id = p_workspace_id FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.subscriptions (workspace_id, plan_tier, status)
    VALUES (p_workspace_id, 'free', 'free_active')
    RETURNING * INTO v_sub;
  END IF;

  IF p_new_tier = 'free' THEN
    v_next_status := 'free_active';
    UPDATE public.subscriptions
    SET plan_tier = 'free',
        status = v_next_status,
        billing_cycle = 'monthly',
        cancel_at_period_end = false
    WHERE id = v_sub.id
    RETURNING * INTO v_sub;
  ELSE
    -- Paid tiers stay pending_payment until verified payment or admin provisioning
    v_next_status := 'pending_payment';
    INSERT INTO public.invoices (
      workspace_id, subscription_id, invoice_number, plan_tier, billing_cycle, status,
      amount_cents, currency, period_start, period_end, metadata
    )
    VALUES (
      p_workspace_id, v_sub.id,
      'INV-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
      p_new_tier, v_cycle, 'draft', v_amount_paise, v_plan.currency,
      now(), now() + v_period_interval,
      jsonb_build_object('note', 'Server-priced draft invoice awaiting payment gateway integration or administrative provisioning')
    );

    UPDATE public.subscriptions
    SET status = CASE WHEN v_sub.plan_tier = 'free' THEN 'pending_payment' ELSE v_sub.status END,
        billing_cycle = v_cycle,
        metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('requested_tier', p_new_tier, 'requested_cycle', v_cycle)
    WHERE id = v_sub.id
    RETURNING * INTO v_sub;
  END IF;

  INSERT INTO public.subscription_history (
    workspace_id, subscription_id, actor_id, previous_tier, new_tier, previous_status, new_status, reason
  )
  VALUES (
    p_workspace_id, v_sub.id, caller_id, v_sub.plan_tier, p_new_tier, v_sub.status, v_next_status,
    CASE
      WHEN p_new_tier = 'free' THEN 'Owner switched to Free plan'
      ELSE format('Owner requested %s (%s) — awaiting payment', p_new_tier, v_cycle)
    END
  );

  INSERT INTO public.audit_logs (workspace_id, actor_id, action, target_type, target_id, metadata)
  VALUES (
    p_workspace_id, caller_id, 'subscription.plan_requested', 'subscription', v_sub.id,
    jsonb_build_object(
      'requested_tier', p_new_tier,
      'billing_cycle', v_cycle,
      'amount_paise', v_amount_paise,
      'currency', v_plan.currency,
      'status', v_next_status
    )
  );

  RETURN v_sub;
END;
$$;

REVOKE ALL ON FUNCTION public.request_workspace_plan_change(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_workspace_plan_change(uuid, text, text) TO authenticated;

-- 3. Enforce 1-Free-owned-workspace cap per user in create_workspace
CREATE OR REPLACE FUNCTION public.create_workspace(ws_name text)
RETURNS public.workspaces
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
  caller_id uuid := auth.uid();
  cleaned_name text := trim(ws_name);
  base_slug text;
  final_slug text;
  free_ws_count int := 0;
  created_ws public.workspaces;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF cleaned_name IS NULL OR char_length(cleaned_name) < 2 OR char_length(cleaned_name) > 80 THEN
    RAISE EXCEPTION 'Workspace name must be between 2 and 80 characters.' USING ERRCODE = '22023';
  END IF;

  -- Advisory lock per user prevents concurrent Free-workspace limit bypass
  PERFORM pg_advisory_xact_lock(hashtext('create_ws:' || caller_id::text));

  SELECT COUNT(*)::int INTO free_ws_count
  FROM public.workspaces w
  LEFT JOIN public.subscriptions s ON s.workspace_id = w.id
  WHERE w.owner_id = caller_id
    AND COALESCE(s.plan_tier, 'free') = 'free';

  IF free_ws_count >= 1 THEN
    RAISE EXCEPTION 'Free accounts are limited to 1 Free workspace. Upgrade an existing workspace or delete an unused Free workspace first.'
      USING ERRCODE = '42501';
  END IF;

  base_slug := regexp_replace(lower(cleaned_name), '[^a-z0-9]+', '-', 'g');
  base_slug := trim(both '-' from base_slug);
  IF base_slug = '' THEN
    base_slug := 'workspace';
  END IF;
  final_slug := base_slug || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);

  INSERT INTO public.workspaces (name, slug, owner_id)
  VALUES (cleaned_name, final_slug, caller_id)
  RETURNING * INTO created_ws;

  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (created_ws.id, caller_id, 'owner');

  INSERT INTO public.audit_logs (workspace_id, actor_id, action, target_type, target_id, metadata)
  VALUES (created_ws.id, caller_id, 'workspace.created', 'workspace', created_ws.id, jsonb_build_object('name', cleaned_name));

  RETURN created_ws;
END;
$$;

REVOKE ALL ON FUNCTION public.create_workspace(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_workspace(text) TO authenticated;

-- 4. Expose server-enforced custom_branding flag in get_published_widget_bundle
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
  v_plan public.plan_definitions;
  v_custom_branding boolean := false;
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

  v_plan := public.get_effective_workspace_plan(v_bot.workspace_id);
  v_custom_branding := COALESCE((v_plan.features->>'customBranding')::boolean, false);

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
    'workspace_month_messages', v_month_messages,
    'custom_branding', v_custom_branding
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_published_widget_bundle(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_published_widget_bundle(text) TO service_role;
