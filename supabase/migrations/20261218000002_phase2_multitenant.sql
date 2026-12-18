-- ============================================================================
-- DEVANS IQ — Phase 2 Multi-Tenant Infrastructure Migration (Forward-Only)
-- Adds: multi-workspace RPCs, ownership transfer, role protection triggers,
-- email-based expiring invitations, onboarding state, and member profile lookup.
-- ============================================================================

-- 1. Invitation status enum
DO $$ BEGIN
  CREATE TYPE public.invitation_status AS ENUM ('pending', 'accepted', 'revoked', 'expired');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. Extend profiles with email & onboarding tracking
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS onboarding_completed boolean NOT NULL DEFAULT false;

UPDATE public.profiles p
SET email = u.email
FROM auth.users u
WHERE p.id = u.id AND p.email IS NULL;

-- Update handle_new_user to store email as well
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  new_ws_id uuid;
  display_name text;
BEGIN
  display_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(NEW.email, '@', 1),
    'User'
  );

  INSERT INTO public.profiles (id, full_name, email, onboarding_completed)
  VALUES (NEW.id, display_name, NEW.email, false)
  ON CONFLICT (id) DO UPDATE
    SET email = COALESCE(public.profiles.email, EXCLUDED.email);

  INSERT INTO public.workspaces (name, slug, owner_id)
  VALUES (
    display_name || '''s Workspace',
    'ws-' || replace(NEW.id::text, '-', ''),
    NEW.id
  )
  RETURNING id INTO new_ws_id;

  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (new_ws_id, NEW.id, 'owner');

  RETURN NEW;
END;
$$;

-- 3. Co-member profile visibility helper (non-recursive)
CREATE OR REPLACE FUNCTION public.shares_workspace_with(target_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm_self
    JOIN public.workspace_members wm_other
      ON wm_self.workspace_id = wm_other.workspace_id
    WHERE wm_self.user_id = auth.uid()
      AND wm_other.user_id = target_user_id
  );
$$;

REVOKE ALL ON FUNCTION public.shares_workspace_with(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.shares_workspace_with(uuid) TO authenticated;

DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_self_or_comember" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.shares_workspace_with(id));

-- 4. Workspace & Ownership Protection Triggers
CREATE OR REPLACE FUNCTION public.protect_workspace_owner_column()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    IF current_setting('app.allow_owner_transfer', true) IS DISTINCT FROM 'true' THEN
      RAISE EXCEPTION 'Direct owner_id modification is not allowed. Use transfer_workspace_ownership().'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_workspace_owner ON public.workspaces;
CREATE TRIGGER trg_protect_workspace_owner
  BEFORE UPDATE ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION public.protect_workspace_owner_column();

CREATE OR REPLACE FUNCTION public.protect_workspace_member_owner()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.role = 'owner' AND current_setting('app.allow_owner_transfer', true) IS DISTINCT FROM 'true' THEN
      RAISE EXCEPTION 'Workspace owner cannot be removed without transferring ownership first.'
        USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF (OLD.role = 'owner' OR NEW.role = 'owner')
       AND current_setting('app.allow_owner_transfer', true) IS DISTINCT FROM 'true' THEN
      RAISE EXCEPTION 'Owner role changes must go through transfer_workspace_ownership().'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_member_owner ON public.workspace_members;
CREATE TRIGGER trg_protect_member_owner
  BEFORE UPDATE OR DELETE ON public.workspace_members
  FOR EACH ROW EXECUTE FUNCTION public.protect_workspace_member_owner();

-- Tighten workspace_members RLS policies:
-- Admins can manage 'member' rows; only Owners can manage 'admin' rows; members can leave (delete own non-owner row).
DROP POLICY IF EXISTS "workspace_members_insert_admin" ON public.workspace_members;
DROP POLICY IF EXISTS "workspace_members_update_admin" ON public.workspace_members;
DROP POLICY IF EXISTS "workspace_members_delete_admin" ON public.workspace_members;

CREATE POLICY "workspace_members_insert_authorized" ON public.workspace_members
  FOR INSERT TO authenticated
  WITH CHECK (
    (
      role <> 'owner'
      AND public.has_workspace_role(workspace_id, ARRAY['owner']::public.workspace_role[])
    )
    OR (
      role = 'member'
      AND public.has_workspace_role(workspace_id, ARRAY['admin']::public.workspace_role[])
    )
  );

CREATE POLICY "workspace_members_update_authorized" ON public.workspace_members
  FOR UPDATE TO authenticated
  USING (
    role <> 'owner'
    AND (
      public.has_workspace_role(workspace_id, ARRAY['owner']::public.workspace_role[])
      OR (
        role = 'member'
        AND public.has_workspace_role(workspace_id, ARRAY['admin']::public.workspace_role[])
      )
    )
  )
  WITH CHECK (
    role <> 'owner'
    AND (
      public.has_workspace_role(workspace_id, ARRAY['owner']::public.workspace_role[])
      OR (
        role = 'member'
        AND public.has_workspace_role(workspace_id, ARRAY['admin']::public.workspace_role[])
      )
    )
  );

CREATE POLICY "workspace_members_delete_authorized" ON public.workspace_members
  FOR DELETE TO authenticated
  USING (
    role <> 'owner'
    AND (
      user_id = auth.uid()
      OR public.has_workspace_role(workspace_id, ARRAY['owner']::public.workspace_role[])
      OR (
        role = 'member'
        AND public.has_workspace_role(workspace_id, ARRAY['admin']::public.workspace_role[])
      )
    )
  );

-- 5. Workspace Invitations Table
CREATE TABLE IF NOT EXISTS public.workspace_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  email text NOT NULL,
  role public.workspace_role NOT NULL CHECK (role IN ('admin', 'member')),
  token_hash text NOT NULL UNIQUE,
  status public.invitation_status NOT NULL DEFAULT 'pending',
  invited_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  accepted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_ws_invitations_pending_email
  ON public.workspace_invitations(workspace_id, lower(email))
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_ws_invitations_ws_status
  ON public.workspace_invitations(workspace_id, status, created_at DESC);

ALTER TABLE public.workspace_invitations ENABLE ROW LEVEL SECURITY;

-- Only workspace owners & admins can view workspace invitations; all mutations go via RPCs.
CREATE POLICY "workspace_invitations_select_admin" ON public.workspace_invitations
  FOR SELECT TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin']::public.workspace_role[]));

-- 6. Audit Logs Table (Server/RPC-written, readable by owner/admin)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_type text,
  target_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_ws_created
  ON public.audit_logs(workspace_id, created_at DESC);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "audit_logs_select_admin" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin']::public.workspace_role[]));

-- 7. Secure Server-Side RPCs

-- 7a. Create Workspace + Owner Membership atomically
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
  created_ws public.workspaces;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF cleaned_name IS NULL OR char_length(cleaned_name) < 2 OR char_length(cleaned_name) > 80 THEN
    RAISE EXCEPTION 'Workspace name must be between 2 and 80 characters.' USING ERRCODE = '22023';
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

-- 7b. Transfer Workspace Ownership (Owner-only)
CREATE OR REPLACE FUNCTION public.transfer_workspace_ownership(ws_id uuid, new_owner_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  caller_id uuid := auth.uid();
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF NOT public.has_workspace_role(ws_id, ARRAY['owner']::public.workspace_role[]) THEN
    RAISE EXCEPTION 'Only the workspace owner can transfer ownership.' USING ERRCODE = '42501';
  END IF;

  IF new_owner_id = caller_id THEN
    RAISE EXCEPTION 'You are already the workspace owner.' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_id = ws_id AND user_id = new_owner_id
  ) THEN
    RAISE EXCEPTION 'Target user must already be a member of this workspace.' USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('app.allow_owner_transfer', 'true', true);

  UPDATE public.workspace_members
  SET role = 'admin'
  WHERE workspace_id = ws_id AND user_id = caller_id;

  UPDATE public.workspace_members
  SET role = 'owner'
  WHERE workspace_id = ws_id AND user_id = new_owner_id;

  UPDATE public.workspaces
  SET owner_id = new_owner_id
  WHERE id = ws_id;

  INSERT INTO public.audit_logs (workspace_id, actor_id, action, target_type, target_id, metadata)
  VALUES (ws_id, caller_id, 'workspace.ownership_transferred', 'user', new_owner_id, jsonb_build_object('previous_owner', caller_id, 'new_owner', new_owner_id));
END;
$$;

REVOKE ALL ON FUNCTION public.transfer_workspace_ownership(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.transfer_workspace_ownership(uuid, uuid) TO authenticated;

-- 7c. Create Invitation (returns token once; stores only SHA-256 hash)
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

  -- Block if user with that email is already a member
  IF EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    JOIN public.profiles p ON p.id = wm.user_id
    WHERE wm.workspace_id = ws_id
      AND lower(trim(p.email)) = norm_email
  ) THEN
    RAISE EXCEPTION 'A user with this email is already a member of the workspace.' USING ERRCODE = '23505';
  END IF;

  -- Expire any stale pending invite for this email
  UPDATE public.workspace_invitations
  SET status = 'expired'
  WHERE workspace_id = ws_id
    AND lower(email) = norm_email
    AND status = 'pending'
    AND workspace_invitations.expires_at <= now();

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

  INSERT INTO public.audit_logs (workspace_id, actor_id, action, target_type, target_id, metadata)
  VALUES (ws_id, caller_id, 'invitation.created', 'invitation', new_inv_id, jsonb_build_object('email', norm_email, 'role', invite_role));

  RETURN QUERY SELECT new_inv_id, raw_token, exp_at;
END;
$$;

REVOKE ALL ON FUNCTION public.create_workspace_invitation(uuid, text, public.workspace_role, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_workspace_invitation(uuid, text, public.workspace_role, int) TO authenticated;

-- 7d. Revoke Invitation
CREATE OR REPLACE FUNCTION public.revoke_workspace_invitation(inv_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  caller_id uuid := auth.uid();
  inv_record public.workspace_invitations;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO inv_record FROM public.workspace_invitations WHERE id = inv_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found.' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.has_workspace_role(inv_record.workspace_id, ARRAY['owner', 'admin']::public.workspace_role[]) THEN
    RAISE EXCEPTION 'Insufficient permissions to revoke invitation.' USING ERRCODE = '42501';
  END IF;

  IF inv_record.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending invitations can be revoked.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.workspace_invitations
  SET status = 'revoked', revoked_at = now()
  WHERE id = inv_id;

  INSERT INTO public.audit_logs (workspace_id, actor_id, action, target_type, target_id, metadata)
  VALUES (inv_record.workspace_id, caller_id, 'invitation.revoked', 'invitation', inv_id, jsonb_build_object('email', inv_record.email));
END;
$$;

REVOKE ALL ON FUNCTION public.revoke_workspace_invitation(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.revoke_workspace_invitation(uuid) TO authenticated;

-- 7e. Accept Invitation (validates token hash, pending status, expiration, email match, single-use)
CREATE OR REPLACE FUNCTION public.accept_workspace_invitation(invite_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
  caller_id uuid := auth.uid();
  caller_email text;
  hashed_token text;
  inv_record public.workspace_invitations;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to accept an invitation.' USING ERRCODE = '42501';
  END IF;

  SELECT lower(trim(email)) INTO caller_email
  FROM auth.users
  WHERE id = caller_id;

  IF caller_email IS NULL THEN
    RAISE EXCEPTION 'Authenticated user email could not be verified.' USING ERRCODE = '42501';
  END IF;

  hashed_token := encode(digest(trim(invite_token), 'sha256'), 'hex');

  SELECT * INTO inv_record
  FROM public.workspace_invitations
  WHERE token_hash = hashed_token
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid invitation token.' USING ERRCODE = '22023';
  END IF;

  IF inv_record.status = 'revoked' THEN
    RAISE EXCEPTION 'This invitation has been revoked.' USING ERRCODE = '42501';
  END IF;

  IF inv_record.status = 'accepted' THEN
    RAISE EXCEPTION 'This invitation has already been used.' USING ERRCODE = '42501';
  END IF;

  IF inv_record.status = 'expired' OR inv_record.expires_at <= now() THEN
    UPDATE public.workspace_invitations SET status = 'expired' WHERE id = inv_record.id;
    RAISE EXCEPTION 'This invitation has expired.' USING ERRCODE = '42501';
  END IF;

  IF lower(trim(inv_record.email)) <> caller_email THEN
    RAISE EXCEPTION 'This invitation was issued to a different email address.' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (inv_record.workspace_id, caller_id, inv_record.role)
  ON CONFLICT (workspace_id, user_id) DO NOTHING;

  UPDATE public.workspace_invitations
  SET status = 'accepted',
      accepted_by = caller_id,
      accepted_at = now()
  WHERE id = inv_record.id;

  INSERT INTO public.audit_logs (workspace_id, actor_id, action, target_type, target_id, metadata)
  VALUES (inv_record.workspace_id, caller_id, 'invitation.accepted', 'invitation', inv_record.id, jsonb_build_object('role', inv_record.role));

  RETURN inv_record.workspace_id;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_workspace_invitation(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_workspace_invitation(text) TO authenticated;
