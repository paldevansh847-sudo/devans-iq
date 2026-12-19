import { createClient } from 'npm:@supabase/supabase-js@2'
import {
  extractRequestOriginDomain,
  getClientIpHash,
  isDomainAllowed,
  widgetCorsHeaders,
  widgetJsonResponse,
} from '../_shared/widgetSecurity.ts'

interface PublishedBundle {
  published: boolean
  chatbot_id?: string
  workspace_id?: string
  public_id?: string
  custom_branding?: boolean
  published_config?: {
    appearance?: Record<string, unknown>
    suggestedQuestions?: Array<{ id: string; question: string; sort_order: number }>
  }
  allowed_domains?: string[]
}

const ALLOWED_CLIENT_EVENTS = new Set(['widget_loaded', 'chat_opened'])

Deno.serve(async (req) => {
  const { originHeader, hostDomain } = extractRequestOriginDomain(req)

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: widgetCorsHeaders(originHeader) })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    return widgetJsonResponse({ error: 'Server configuration error.' }, 500, originHeader)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // IP Rate Limit: 60 config/event requests per minute
  const ipHash = await getClientIpHash(req)
  const { data: rlRows } = await admin.rpc('check_widget_rate_limit', {
    p_bucket_key: `cfg:ip:${ipHash}`,
    p_limit: 60,
    p_window_seconds: 60,
  })
  const rl = Array.isArray(rlRows) ? rlRows[0] : rlRows
  if (rl && rl.allowed === false) {
    return widgetJsonResponse({ error: 'Rate limit exceeded. Try again shortly.' }, 429, originHeader)
  }

  let publicId = ''
  let eventType = 'widget_loaded'
  let visitorId: string | null = null

  if (req.method === 'GET') {
    const u = new URL(req.url)
    publicId = (u.searchParams.get('chatbotId') ?? '').trim()
  } else if (req.method === 'POST') {
    const body = (await req.json().catch(() => null)) as {
      chatbotId?: string
      event?: string
      visitorId?: string
    } | null
    publicId = (body?.chatbotId ?? '').trim()
    if (body?.event && ALLOWED_CLIENT_EVENTS.has(body.event)) {
      eventType = body.event
    }
    if (typeof body?.visitorId === 'string' && body.visitorId.length <= 64) {
      visitorId = body.visitorId
    }
  } else {
    return widgetJsonResponse({ error: 'Method not allowed.' }, 405, originHeader)
  }

  if (!publicId || publicId.length > 80) {
    return widgetJsonResponse({ error: 'Valid chatbotId is required.' }, 400, originHeader)
  }

  const { data: bundleRaw, error: bundleErr } = await admin.rpc('get_published_widget_bundle', {
    p_public_id: publicId,
  })

  if (bundleErr) {
    return widgetJsonResponse({ error: 'Unable to load chatbot configuration.' }, 500, originHeader)
  }

  const bundle = bundleRaw as PublishedBundle | null
  if (!bundle) {
    return widgetJsonResponse({ error: 'Chatbot not found.' }, 404, originHeader)
  }
  if (!bundle.published || !bundle.published_config || !bundle.chatbot_id || !bundle.workspace_id) {
    return widgetJsonResponse({ error: 'Chatbot is not currently published.' }, 403, originHeader)
  }

  const domainCheck = isDomainAllowed(hostDomain, bundle.allowed_domains ?? [])
  if (!domainCheck.allowed) {
    return widgetJsonResponse({ error: domainCheck.reason }, 403, originHeader)
  }

  // Record bounded widget_loaded / chat_opened event (separate 30/min bucket per IP+bot)
  const { data: evRlRows } = await admin.rpc('check_widget_rate_limit', {
    p_bucket_key: `evt:${bundle.chatbot_id}:${ipHash}`,
    p_limit: 30,
    p_window_seconds: 60,
  })
  const evRl = Array.isArray(evRlRows) ? evRlRows[0] : evRlRows
  if (!evRl || evRl.allowed !== false) {
    await admin.from('widget_events').insert({
      chatbot_id: bundle.chatbot_id,
      workspace_id: bundle.workspace_id,
      event_type: eventType,
      domain: hostDomain,
      visitor_id: visitorId,
    })
  }

  if (req.method === 'POST' && eventType === 'chat_opened') {
    return widgetJsonResponse({ ok: true }, 200, originHeader)
  }

  const customBranding = Boolean(bundle.custom_branding)
  const rawAppearance = bundle.published_config.appearance ?? {}
  const appearance = customBranding
    ? rawAppearance
    : { ...rawAppearance, showBranding: true }

  // Return strictly safe public appearance & suggested questions ONLY
  return widgetJsonResponse(
    {
      publicId: bundle.public_id,
      customBranding,
      appearance,
      suggestedQuestions: bundle.published_config.suggestedQuestions ?? [],
    },
    200,
    originHeader,
  )
})
