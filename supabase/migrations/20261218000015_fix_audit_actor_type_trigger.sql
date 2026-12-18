-- ============================================================================
-- DEVANS IQ — Phase 7 Fix: Auto-classify system audit logs when actor_id IS NULL
-- ============================================================================

CREATE OR REPLACE FUNCTION public.set_audit_actor_type()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW.actor_id IS NULL THEN
    NEW.actor_type := 'system';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_actor_type ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_actor_type
  BEFORE INSERT ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_audit_actor_type();

UPDATE public.audit_logs
SET actor_type = 'system'
WHERE actor_id IS NULL AND actor_type <> 'system';
