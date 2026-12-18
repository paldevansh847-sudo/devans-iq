-- ============================================================================
-- DEVANS IQ — Phase 2 Fix: Allow Owner Row Cascade When Deleting Workspace
-- ============================================================================

CREATE OR REPLACE FUNCTION public.protect_workspace_member_owner()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.role = 'owner'
       AND current_setting('app.allow_owner_transfer', true) IS DISTINCT FROM 'true'
       AND EXISTS (SELECT 1 FROM public.workspaces w WHERE w.id = OLD.workspace_id) THEN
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
