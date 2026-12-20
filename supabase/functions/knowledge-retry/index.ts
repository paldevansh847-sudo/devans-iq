import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders, jsonResponse } from '../_shared/cors.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey) {
    return jsonResponse({ error: 'Missing Supabase server configuration.' }, 500)
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return jsonResponse({ error: 'Authentication required.' }, 401)
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const body = (await req.json().catch(() => null)) as { sourceId?: string } | null
  if (!body?.sourceId) {
    return jsonResponse({ error: 'sourceId is required.' }, 400)
  }

  const { data: job, error: retryErr } = await userClient.rpc('retry_knowledge_source', {
    p_source_id: body.sourceId,
  })

  if (retryErr) {
    const status = retryErr.code === '23505' ? 409 : retryErr.code === '42501' ? 403 : 400
    return jsonResponse({ error: retryErr.message }, status)
  }

  if (serviceRoleKey && (job as { status?: string } | null)?.status === 'queued') {
    const triggerPromise = fetch(`${supabaseUrl}/functions/v1/ingest-worker`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${serviceRoleKey}`,
      },
      body: JSON.stringify({ defer: true, batchSize: 1 }),
    }).catch((err) => console.error('Failed to trigger ingest-worker on retry:', err))

    const runtime = (globalThis as unknown as { EdgeRuntime?: { waitUntil: (p: Promise<unknown>) => void } })
      .EdgeRuntime
    if (runtime?.waitUntil) {
      runtime.waitUntil(triggerPromise)
    }
  }

  return jsonResponse({ job }, 202)
})
