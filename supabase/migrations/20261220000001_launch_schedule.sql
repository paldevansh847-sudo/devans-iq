-- ============================================================================
-- DEVANS IQ — Official Launch Schedule & Persistent State Machine
-- Official Schedule (Asia/Kolkata, IST UTC+05:30):
--   Pre-launch announcement: 2026-12-20 18:50:00+05:30 (2026-12-20T13:20:00Z)
--   Official launch:         2026-12-20 19:00:00+05:30 (2026-12-20T13:30:00Z)
-- Uses authoritative PostgreSQL UTC timestamps, idempotent event keys,
-- pg_cron background ticks (when available), and read-time synchronization.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.launch_config (
  id text PRIMARY KEY DEFAULT 'official' CHECK (id = 'official'),
  prelaunch_at timestamptz NOT NULL DEFAULT ('2026-12-20 18:50:00+05:30'::timestamptz),
  launch_at timestamptz NOT NULL DEFAULT ('2026-12-20 19:00:00+05:30'::timestamptz),
  post_launch_banner_until timestamptz NOT NULL DEFAULT ('2026-12-23 19:00:00+05:30'::timestamptz),
  status text NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'prelaunch', 'launched', 'retired')),
  prelaunched_at timestamptz,
  launched_at timestamptz,
  launch_route_disabled_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.launch_config (id)
VALUES ('official')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.launch_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key text NOT NULL UNIQUE,
  phase text NOT NULL CHECK (phase IN ('prelaunch', 'launched', 'retired')),
  triggered_by text NOT NULL,
  scheduled_for timestamptz,
  executed_at timestamptz NOT NULL DEFAULT now(),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_launch_events_executed_at
  ON public.launch_events(executed_at DESC);

ALTER TABLE public.launch_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launch_events ENABLE ROW LEVEL SECURITY;

-- Strict lockdown: zero direct client access; all mutations & reads go through Edge Functions / RPCs
REVOKE ALL ON public.launch_config FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.launch_events FROM PUBLIC, anon, authenticated;

-- Authoritative, idempotent server-time state transition function
CREATE OR REPLACE FUNCTION public.sync_launch_state(
  p_now timestamptz DEFAULT now(),
  p_source text DEFAULT 'server_sync'
)
RETURNS public.launch_config
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  cfg public.launch_config;
BEGIN
  IF current_setting('request.jwt.claim.role', true) IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Unauthorized: service_role required' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.launch_config (id)
  VALUES ('official')
  ON CONFLICT (id) DO NOTHING;

  SELECT * INTO cfg
  FROM public.launch_config
  WHERE id = 'official'
  FOR UPDATE;

  -- If retired after launch, keep permanent launched state & disabled admin controls
  IF cfg.status = 'retired' THEN
    RETURN cfg;
  END IF;

  -- Official launch window (>= 19:00 IST): never replay prelaunch if deployed late
  IF p_now >= cfg.launch_at THEN
    IF cfg.status <> 'launched' THEN
      UPDATE public.launch_config
      SET status = 'launched',
          launched_at = COALESCE(launched_at, p_now),
          updated_at = p_now
      WHERE id = 'official'
      RETURNING * INTO cfg;

      INSERT INTO public.launch_events (event_key, phase, triggered_by, scheduled_for, executed_at, metadata)
      VALUES (
        'official_launch_activated:official',
        'launched',
        COALESCE(NULLIF(trim(p_source), ''), 'server_sync'),
        cfg.launch_at,
        p_now,
        jsonb_build_object(
          'ist_scheduled', to_char(cfg.launch_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI:SS "IST"'),
          'utc_executed', p_now
        )
      )
      ON CONFLICT (event_key) DO NOTHING;
    END IF;
    RETURN cfg;
  END IF;

  -- Pre-launch window (18:50 IST <= now < 19:00 IST)
  IF p_now >= cfg.prelaunch_at AND p_now < cfg.launch_at THEN
    IF cfg.status = 'scheduled' THEN
      UPDATE public.launch_config
      SET status = 'prelaunch',
          prelaunched_at = COALESCE(prelaunched_at, p_now),
          updated_at = p_now
      WHERE id = 'official'
      RETURNING * INTO cfg;

      INSERT INTO public.launch_events (event_key, phase, triggered_by, scheduled_for, executed_at, metadata)
      VALUES (
        'prelaunch_activated:official',
        'prelaunch',
        COALESCE(NULLIF(trim(p_source), ''), 'server_sync'),
        cfg.prelaunch_at,
        p_now,
        jsonb_build_object(
          'ist_scheduled', to_char(cfg.prelaunch_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI:SS "IST"'),
          'utc_executed', p_now
        )
      )
      ON CONFLICT (event_key) DO NOTHING;
    END IF;
    RETURN cfg;
  END IF;

  RETURN cfg;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_launch_state(timestamptz, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_launch_state(timestamptz, text) TO service_role;

-- Public-safe sanitized reader (automatically synchronizes authoritative UTC clock)
CREATE OR REPLACE FUNCTION public.get_public_launch_state()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  cfg public.launch_config;
  v_now timestamptz := now();
  v_public_phase text;
BEGIN
  IF current_setting('request.jwt.claim.role', true) IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Unauthorized: service_role required' USING ERRCODE = '42501';
  END IF;

  cfg := public.sync_launch_state(v_now, 'public_poll');

  v_public_phase := CASE
    WHEN cfg.status IN ('launched', 'retired') THEN 'launched'
    ELSE cfg.status
  END;

  RETURN jsonb_build_object(
    'phase', v_public_phase,
    'serverNowUtc', v_now,
    'prelaunchAtUtc', cfg.prelaunch_at,
    'launchAtUtc', cfg.launch_at,
    'launchedAtUtc', cfg.launched_at,
    'showPrelaunchBanner', (v_public_phase = 'prelaunch'),
    'showLiveExperience', (v_public_phase = 'launched'),
    'showLiveAnnouncement', (v_public_phase = 'launched' AND v_now <= cfg.post_launch_banner_until)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_launch_state() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_launch_state() TO service_role;

-- Post-launch owner retirement RPC (disables temporary launch admin route permanently after verification)
CREATE OR REPLACE FUNCTION public.retire_launch_admin(p_actor_email text DEFAULT 'owner')
RETURNS public.launch_config
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  cfg public.launch_config;
  v_now timestamptz := now();
BEGIN
  IF current_setting('request.jwt.claim.role', true) IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Unauthorized: service_role required' USING ERRCODE = '42501';
  END IF;

  cfg := public.sync_launch_state(v_now, 'retire_check');

  IF cfg.status NOT IN ('launched', 'retired') THEN
    RAISE EXCEPTION 'Launch has not occurred yet; cannot retire launch admin before 19:00 IST.'
      USING ERRCODE = '22023';
  END IF;

  IF cfg.status = 'launched' THEN
    UPDATE public.launch_config
    SET status = 'retired',
        launch_route_disabled_at = v_now,
        updated_at = v_now
    WHERE id = 'official'
    RETURNING * INTO cfg;

    INSERT INTO public.launch_events (event_key, phase, triggered_by, scheduled_for, executed_at, metadata)
    VALUES (
      'launch_route_retired:official',
      'retired',
      COALESCE(NULLIF(trim(p_actor_email), ''), 'owner'),
      cfg.launch_at,
      v_now,
      jsonb_build_object('retired_by', p_actor_email)
    )
    ON CONFLICT (event_key) DO NOTHING;
  END IF;

  RETURN cfg;
END;
$$;

REVOKE ALL ON FUNCTION public.retire_launch_admin(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.retire_launch_admin(text) TO service_role;

-- Optional background pg_cron schedule (every minute) so transition fires automatically
-- even if zero visitors open the site at 16:50 IST or 19:00 IST.
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'cron') THEN
    PERFORM cron.unschedule('devans-iq-launch-sync')
    WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'devans-iq-launch-sync');

    PERFORM cron.schedule(
      'devans-iq-launch-sync',
      '* * * * *',
      $cron$SELECT public.sync_launch_state(now(), 'pg_cron');$cron$
    );
  END IF;
EXCEPTION WHEN OTHERS THEN
  -- Safe fallback if pg_cron lacks superuser permissions; read-time sync still enforces exact transitions
  NULL;
END $$;
