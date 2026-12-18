-- ============================================================================
-- DEVANS IQ — Phase 7 Security Audit Hardening (Forward-Only)
-- 1. Verify actual file size from storage.objects in enqueue_knowledge_source
-- 2. Enforce max_members on create_workspace_invitation
-- 3. Support optional p_token_limit override in reserve_widget_quota
-- ============================================================================

-- 1. Storage-verified knowledge size check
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
SET search_path = pg_catalog, public, storage
AS $$
DECLARE
  caller_id uuid := auth.uid();
  v_ws_id uuid;
  v_plan public.plan_definitions;
  v_used_bytes bigint := 0;
  v_new_bytes bigint := 0;
  v_storage_bytes bigint := 0;
  v_limit_bytes bigint;
  v_final_metadata jsonb;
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

  IF p_storage_path IS NOT NULL THEN
    IF split_part(p_storage_path, '/', 1) <> v_ws_id::text THEN
      RAISE EXCEPTION 'Invalid storage path for workspace' USING ERRCODE = '42501';
    END IF;

    SELECT COALESCE((so.metadata ->> 'size')::bigint, 0)
    INTO v_storage_bytes
    FROM storage.objects so
    WHERE so.bucket_id = 'knowledge-files'
      AND so.name = p_storage_path;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Uploaded file not found in workspace storage.' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  v_plan := public.get_effective_workspace_plan(v_ws_id);
  v_limit_bytes := v_plan.max_knowledge_storage_mb::bigint * 1024 * 1024;

  SELECT COALESCE(SUM(
    COALESCE((metadata ->> 'fileSize')::bigint, 0) + COALESCE(octet_length(raw_content), 0)
  ), 0)::bigint
  INTO v_used_bytes
  FROM public.knowledge_sources
  WHERE workspace_id = v_ws_id;

  v_new_bytes := v_storage_bytes + COALESCE(octet_length(p_raw_content), 0);

  IF (v_used_bytes + v_new_bytes) > v_limit_bytes THEN
    RAISE EXCEPTION 'Knowledge storage allowance reached for your % plan (% MB max).', v_plan.name, v_plan.max_knowledge_storage_mb
      USING ERRCODE = '42501';
  END IF;

  v_final_metadata := COALESCE(p_metadata, '{}'::jsonb);
  IF p_storage_path IS NOT NULL THEN
    v_final_metadata := v_final_metadata || jsonb_build_object('fileSize', v_storage_bytes);
  END IF;

  INSERT INTO public.knowledge_sources (
    chatbot_id, workspace_id, source_type, title, source_url, storage_path,
    raw_content, content_hash, status, metadata
  )
  VALUES (
    p_chatbot_id, v_ws_id, p_source_type, trim(p_title), p_source_url, p_storage_path,
    p_raw_content, p_content_hash, 'pending', v_final_metadata
  )
  RETURNING * INTO created_source;

  INSERT INTO public.ingestion_jobs (source_id, workspace_id, status)
  VALUES (created_source.id, v_ws_id, 'queued');

  INSERT INTO public.audit_logs (workspace_id, actor_id, actor_type, action, target_type, target_id, metadata)
  VALUES (
    v_ws_id, caller_id, 'user', 'knowledge.queued', 'knowledge_source', created_source.id,
    jsonb_build_object('source_type', p_source_type, 'title', trim(p_title))
  );

  RETURN created_source;
END;
$$;

-- 2. Enforce max_members on create_workspace_invitation
CREATE OR REPLACE FUNCTION public.create_workspace_invitation(
  ws_id uuid,
  invite_email text,
  invite_role public.workspace_role DEFAULT 'member',
  expires_in_hours int DEFAULT 168
)
RETURNS TABLE (
  invitation_id uuid,
  token text,
  expires_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
  caller_id uuid := auth.uid();
  norm_email text := lower(trim(invite_email));
  raw_token text;
  hashed_token text;
  new_inv_id uuid;
  exp_at timestamptz;
  v_plan public.plan_definitions;
  v_member_count int;
  v_pending_count int;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF invite_role = 'owner' THEN
    RAISE EXCEPTION 'Cannot invite a user directly as owner.' USING ERRCODE = '22023';
  END IF;

  IF invite_role = 'admin' THEN
    IF NOT public.has_workspace_role(ws_id, ARRAY['owner']::public.workspace_role[]) THEN
      RAISE EXCEPTION 'Only workspace owners can invite admins.' USING ERRCODE = '42501';
    END IF;
  ELSE
    IF NOT public.has_workspace_role(ws_id, ARRAY['owner', 'admin']::public.workspace_role[]) THEN
      RAISE EXCEPTION 'Insufficient permissions to invite members.' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF norm_email IS NULL OR norm_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' THEN
    RAISE EXCEPTION 'Please provide a valid email address.' USING ERRCODE = '22023';
  END IF;

  IF expires_in_hours < 1 OR expires_in_hours > 720 THEN
    RAISE EXCEPTION 'Expiration must be between 1 and 720 hours.' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    JOIN public.profiles p ON p.id = wm.user_id
    WHERE wm.workspace_id = ws_id
      AND lower(trim(p.email)) = norm_email
  ) THEN
    RAISE EXCEPTION 'A user with this email is already a member of the workspace.' USING ERRCODE = '23505';
  END IF;

  -- Expire stale pending invites first
  UPDATE public.workspace_invitations
  SET status = 'expired'
  WHERE workspace_id = ws_id
    AND status = 'pending'
    AND workspace_invitations.expires_at <= now();

  -- Enforce max_members across current members + active pending invitations
  v_plan := public.get_effective_workspace_plan(ws_id);
  SELECT COUNT(*)::int INTO v_member_count FROM public.workspace_members WHERE workspace_id = ws_id;
  SELECT COUNT(*)::int INTO v_pending_count
  FROM public.workspace_invitations
  WHERE workspace_id = ws_id AND status = 'pending' AND workspace_invitations.expires_at > now();

  IF (v_member_count + v_pending_count) >= v_plan.max_members THEN
    RAISE EXCEPTION 'Workspace member limit reached for your % plan (max % members including pending invitations).', v_plan.name, v_plan.max_members
      USING ERRCODE = '42501';
  END IF;

  raw_token := encode(gen_random_bytes(32), 'hex');
  hashed_token := encode(digest(raw_token, 'sha256'), 'hex');
  exp_at := now() + make_interval(hours => expires_in_hours);

  INSERT INTO public.workspace_invitations (
    workspace_id, email, role, token_hash, invited_by, expires_at
  )
  VALUES (
    ws_id, norm_email, invite_role, hashed_token, caller_id, exp_at
  )
  RETURNING id INTO new_inv_id;

  INSERT INTO public.audit_logs (workspace_id, actor_id, actor_type, action, target_type, target_id, metadata)
  VALUES (ws_id, caller_id, 'user', 'invitation.created', 'invitation', new_inv_id, jsonb_build_object('email', norm_email, 'role', invite_role));

  RETURN QUERY SELECT new_inv_id, raw_token, exp_at;
END;
$$;

-- 3. Add optional p_token_limit parameter to reserve_widget_quota
DROP FUNCTION IF EXISTS public.reserve_widget_quota(uuid, uuid, int);
CREATE OR REPLACE FUNCTION public.reserve_widget_quota(
  p_workspace_id uuid,
  p_chatbot_id uuid,
  p_monthly_limit int DEFAULT NULL,
  p_token_limit bigint DEFAULT NULL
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

  DELETE FROM public.quota_reservations
  WHERE workspace_id = p_workspace_id
    AND expires_at <= now();

  v_plan := public.get_effective_workspace_plan(p_workspace_id);
  v_msg_limit := COALESCE(p_monthly_limit, v_plan.monthly_messages);
  v_token_limit := COALESCE(p_token_limit, v_plan.monthly_tokens);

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

REVOKE ALL ON FUNCTION public.reserve_widget_quota(uuid, uuid, int, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_widget_quota(uuid, uuid, int, bigint) TO service_role;
