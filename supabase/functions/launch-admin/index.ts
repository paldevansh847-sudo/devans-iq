import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'
import { formatIstTimestamp, type LaunchScheduleRow } from '../_shared/launchSchedule.ts'

const launchAdminCors = {
  ...corsHeaders,
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

function adminJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...launchAdminCors,
      'Content-Type': 'application/json',
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: launchAdminCors })
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
    return adminJsonResponse({ error: 'Method not allowed.' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const ownerEmail = Deno.env.get('ADMIN_ALERT_EMAIL')?.trim().toLowerCase() ?? ''

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return adminJsonResponse({ error: 'Missing Supabase server configuration.' }, 500)
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return adminJsonResponse({ error: 'Authentication required.' }, 401)
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data: userRes, error: userErr } = await userClient.auth.getUser()
  const callerEmail = userRes.user?.email?.trim().toLowerCase() ?? ''
  if (userErr || !userRes.user) {
    return adminJsonResponse({ error: 'Invalid authentication session.' }, 401)
  }

  if (!userRes.user.email_confirmed_at) {
    return adminJsonResponse({ error: 'Verified owner email is required.' }, 403)
  }

  if (!ownerEmail || callerEmail !== ownerEmail) {
    return adminJsonResponse({ error: 'Forbidden: platform owner authorization required.' }, 403)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // Always sync authoritative server clock state first
  const { data: syncedRow, error: syncErr } = await admin.rpc('sync_launch_state', {
    p_now: new Date().toISOString(),
    p_source: 'owner_console',
  })

  if (syncErr || !syncedRow) {
    return adminJsonResponse({ error: syncErr?.message ?? 'Failed to load launch schedule.' }, 500)
  }

  let cfg = syncedRow as LaunchScheduleRow

  // Automatically retire /launch admin preview route once 18:50 IST pre-launch or launch begins
  if (cfg.status === 'prelaunch' || cfg.status === 'launched' || cfg.status === 'retired') {
    return adminJsonResponse(
      {
        retired: true,
        phase: cfg.status,
        launched: cfg.status === 'launched' || cfg.status === 'retired',
        message:
          cfg.status === 'prelaunch'
            ? 'Pre-launch countdown is active on the main page. /launch preview has closed.'
            : 'Launch administration has been permanently retired.',
      },
      410,
    )
  }

  if (req.method === 'POST') {
    const body = (await req.json().catch(() => null)) as { action?: string } | null

    if (body?.action === 'retire_admin') {
      const { data: retired, error: retErr } = await admin.rpc('retire_launch_admin', {
        p_actor_email: callerEmail,
      })
      if (retErr || !retired) {
        return adminJsonResponse({ error: retErr?.message ?? 'Unable to retire launch admin.' }, 400)
      }
      cfg = retired as LaunchScheduleRow
    } else {
      return adminJsonResponse({ error: 'Unsupported action. Previews run strictly client-side without triggering launch.' }, 400)
    }
  }

  const { data: events } = await admin
    .from('launch_events')
    .select('id, event_key, phase, triggered_by, scheduled_for, executed_at, metadata')
    .order('executed_at', { ascending: false })
    .limit(10)

  return adminJsonResponse({
    authorized: true,
    ownerEmail: callerEmail,
    retired: cfg.status === 'retired',
    config: {
      status: cfg.status,
      serverNowUtc: new Date().toISOString(),
      prelaunchAtUtc: cfg.prelaunch_at,
      prelaunchAtIst: formatIstTimestamp(cfg.prelaunch_at),
      launchAtUtc: cfg.launch_at,
      launchAtIst: formatIstTimestamp(cfg.launch_at),
      prelaunchedAtUtc: cfg.prelaunched_at,
      launchedAtUtc: cfg.launched_at,
      launchRouteDisabledAtUtc: cfg.launch_route_disabled_at,
    },
    events: events ?? [],
  })
})
