import { createClient } from 'npm:@supabase/supabase-js@2'
import {
  ChatProviderConfigError,
  createChatProvider,
  resolveGroqModel,
  type ChatMessage,
} from '../_shared/chatProvider.ts'
import { createDefaultEmbeddingProvider } from '../_shared/embeddingProvider.ts'
import { buildGroundedSystemPrompt, type RetrievedContextChunk } from '../_shared/promptBuilder.ts'
import {
  applyPromptInjectionGuard,
  extractRequestOriginDomain,
  getClientIpHash,
  isDomainAllowed,
  widgetCorsHeaders,
  widgetJsonResponse,
} from '../_shared/widgetSecurity.ts'

interface WidgetChatRequest {
  chatbotId: string
  message: string
  conversationId?: string | null
  visitorId?: string | null
  history?: Array<{ role: 'user' | 'assistant'; content: string }>
}

interface PublishedBundle {
  published: boolean
  chatbot_id?: string
  workspace_id?: string
  public_id?: string
  published_config?: {
    behaviour?: Record<string, string>
    ai?: { model?: string; temperature?: number; maxTokens?: number; useRag?: boolean }
  }
  allowed_domains?: string[]
  workspace_month_messages?: number
}

const MAX_BODY_BYTES = 16 * 1024
const MAX_MESSAGE_LENGTH = 2000
const MAX_HISTORY_TURNS = 8

Deno.serve(async (req) => {
  const { originHeader, hostDomain } = extractRequestOriginDomain(req)

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: widgetCorsHeaders(originHeader) })
  }

  if (req.method !== 'POST') {
    return widgetJsonResponse({ error: 'Method not allowed.' }, 405, originHeader)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    return widgetJsonResponse({ error: 'Server configuration error.' }, 500, originHeader)
  }

  const rawBody = await req.text().catch(() => '')
  if (rawBody.length > MAX_BODY_BYTES) {
    return widgetJsonResponse({ error: 'Request payload exceeds 16 KB limit.' }, 413, originHeader)
  }

  let body: WidgetChatRequest | null = null
  try {
    body = JSON.parse(rawBody) as WidgetChatRequest
  } catch {
    return widgetJsonResponse({ error: 'Invalid JSON request body.' }, 400, originHeader)
  }

  const publicId = (body?.chatbotId ?? '').trim()
  const userMessage = (body?.message ?? '').trim()
  if (!publicId || publicId.length > 80 || !userMessage) {
    return widgetJsonResponse({ error: 'chatbotId and message are required.' }, 400, originHeader)
  }
  if (userMessage.length > MAX_MESSAGE_LENGTH) {
    return widgetJsonResponse(
      { error: `Message exceeds ${MAX_MESSAGE_LENGTH} character limit.` },
      400,
      originHeader,
    )
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // 1. IP-level rate limit (20 chat requests/minute per IP)
  const ipHash = await getClientIpHash(req)
  const { data: ipRlRows } = await admin.rpc('check_widget_rate_limit', {
    p_bucket_key: `chat:ip:${ipHash}`,
    p_limit: 20,
    p_window_seconds: 60,
  })
  const ipRl = Array.isArray(ipRlRows) ? ipRlRows[0] : ipRlRows
  if (ipRl && ipRl.allowed === false) {
    return widgetJsonResponse(
      { error: 'Too many requests. Please wait a moment before sending another message.' },
      429,
      originHeader,
    )
  }

  // 2. Fetch published chatbot snapshot + domains + workspace usage
  const { data: bundleRaw, error: bundleErr } = await admin.rpc('get_published_widget_bundle', {
    p_public_id: publicId,
  })
  if (bundleErr) {
    return widgetJsonResponse({ error: 'Failed to load chatbot.' }, 500, originHeader)
  }

  const bundle = bundleRaw as PublishedBundle | null
  if (!bundle) {
    return widgetJsonResponse({ error: 'Chatbot not found.' }, 404, originHeader)
  }
  if (!bundle.published || !bundle.published_config || !bundle.chatbot_id || !bundle.workspace_id) {
    return widgetJsonResponse({ error: 'Chatbot is not published.' }, 403, originHeader)
  }

  // 3. Domain allowlist check (browser Origin / Referer enforcement)
  const domainCheck = isDomainAllowed(hostDomain, bundle.allowed_domains ?? [])
  if (!domainCheck.allowed) {
    return widgetJsonResponse({ error: domainCheck.reason }, 403, originHeader)
  }

  // 4. Chatbot-level rate limit (100 chat requests/minute per chatbot)
  const { data: botRlRows } = await admin.rpc('check_widget_rate_limit', {
    p_bucket_key: `chat:bot:${bundle.chatbot_id}`,
    p_limit: 100,
    p_window_seconds: 60,
  })
  const botRl = Array.isArray(botRlRows) ? botRlRows[0] : botRlRows
  if (botRl && botRl.allowed === false) {
    return widgetJsonResponse(
      { error: 'This assistant is experiencing high traffic. Please try again shortly.' },
      429,
      originHeader,
    )
  }

  // 5. Server-side atomic workspace monthly message & token quota reservation (plan-aware + TTL)
  const envLimitRaw = Deno.env.get('WIDGET_MONTHLY_MESSAGE_LIMIT')
  const envTokRaw = Deno.env.get('WIDGET_MONTHLY_TOKEN_LIMIT')
  const explicitLimit =
    envLimitRaw && !Number.isNaN(Number(envLimitRaw)) ? Math.max(Number(envLimitRaw), 1) : null
  const explicitTokLimit =
    envTokRaw && !Number.isNaN(Number(envTokRaw)) ? Math.max(Number(envTokRaw), 1) : null
  const { data: quotaRows, error: quotaErr } = await admin.rpc('reserve_widget_quota', {
    p_workspace_id: bundle.workspace_id,
    p_chatbot_id: bundle.chatbot_id,
    p_monthly_limit: explicitLimit,
    p_token_limit: explicitTokLimit,
  })
  if (quotaErr) {
    return widgetJsonResponse({ error: 'Unable to verify workspace quota.' }, 500, originHeader)
  }
  const quotaRes = Array.isArray(quotaRows) ? quotaRows[0] : quotaRows
  if (!quotaRes || quotaRes.allowed === false) {
    return widgetJsonResponse(
      { error: 'Monthly workspace message limit reached.' },
      429,
      originHeader,
    )
  }
  const reservationId = (quotaRes.reservation_id as string | null) ?? null

  // Enforce plan model entitlement server-side
  const { data: effPlan } = await admin.rpc('get_effective_workspace_plan', {
    p_workspace_id: bundle.workspace_id,
  })
  const allowedModels = Array.isArray(effPlan?.allowed_models)
    ? (effPlan.allowed_models as string[])
    : ['openai/gpt-oss-20b']

  const publishedConfig = bundle.published_config
  const requestedModel = resolveGroqModel(publishedConfig.ai?.model)
  const model = allowedModels.includes(requestedModel)
    ? requestedModel
    : resolveGroqModel(allowedModels[0])
  const useRag = publishedConfig.ai?.useRag !== false
  const visitorId =
    typeof body.visitorId === 'string' && body.visitorId.length <= 64
      ? body.visitorId
      : `v_${ipHash.slice(0, 12)}`

  // 6. Retrieve indexed chunks for THIS chatbot only
  let chunks: RetrievedContextChunk[] = []
  if (useRag) {
    try {
      const emb = createDefaultEmbeddingProvider()
      const queryVec = await emb.embedText(userMessage)
      const { data: matched, error: matchErr } = await admin.rpc('match_knowledge_chunks', {
        p_chatbot_id: bundle.chatbot_id,
        p_query_embedding: `[${queryVec.join(',')}]`,
        p_match_count: 4,
        p_match_threshold: 0.25,
      })
      if (matchErr) {
        console.error('Widget match_knowledge_chunks error:', matchErr.message)
      }
      if (Array.isArray(matched)) {
        chunks = matched as RetrievedContextChunk[]
      }
    } catch (ragErr) {
      console.warn('Widget RAG lookup skipped:', ragErr)
    }
  }

  const groundedPrompt = applyPromptInjectionGuard(
    buildGroundedSystemPrompt(publishedConfig.behaviour ?? {}, chunks),
  )

  const trimmedHistory = (body.history ?? [])
    .slice(-MAX_HISTORY_TURNS)
    .filter((h) => (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string')
    .map((h) => ({ role: h.role, content: h.content.slice(0, MAX_MESSAGE_LENGTH) }))

  const messages: ChatMessage[] = [
    { role: 'system', content: groundedPrompt },
    ...trimmedHistory,
    { role: 'user', content: userMessage },
  ]

  // Public citations expose only source title & URL (never internal IDs or storage paths)
  const publicCitations = chunks.map((c) => ({
    title: c.source_title,
    url: c.source_url,
  }))

  const isFirstMessage = !body.conversationId
  if (isFirstMessage) {
    await admin.from('widget_events').insert([
      {
        chatbot_id: bundle.chatbot_id,
        workspace_id: bundle.workspace_id,
        event_type: 'first_message_sent',
        domain: hostDomain,
        visitor_id: visitorId,
      },
      {
        chatbot_id: bundle.chatbot_id,
        workspace_id: bundle.workspace_id,
        event_type: 'conversation_started',
        domain: hostDomain,
        visitor_id: visitorId,
      },
    ])
  }

  const chatProvider = createChatProvider()
  const encoder = new TextEncoder()

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (payload: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`))
      }

      let assistantText = ''
      let tokensIn = 0
      let tokensOut = 0

      try {
        sendEvent({ type: 'citations', citations: publicCitations })

        for await (const evt of chatProvider.streamChat({
          model,
          messages,
          temperature: publishedConfig.ai?.temperature,
          maxTokens: publishedConfig.ai?.maxTokens,
        })) {
          if (evt.type === 'delta' && evt.text) {
            assistantText += evt.text
            sendEvent({ type: 'delta', text: evt.text })
          } else if (evt.type === 'usage' && evt.usage) {
            tokensIn = evt.usage.promptTokens
            tokensOut = evt.usage.completionTokens
          }
        }

        const finalAssistantText =
          assistantText ||
          publishedConfig.behaviour?.fallbackResponse ||
          "I'm sorry, I couldn't generate a response right now."

        const { data: savedConvId, error: recordErr } = await admin.rpc('record_chat_turn', {
          p_chatbot_id: bundle.chatbot_id,
          p_conversation_id: body?.conversationId ?? null,
          p_source: 'widget',
          p_visitor_id: visitorId,
          p_user_message: userMessage,
          p_assistant_message: finalAssistantText,
          p_model: model,
          p_tokens_in: tokensIn,
          p_tokens_out: tokensOut,
          p_citations: publicCitations,
          p_reservation_id: reservationId,
        })

        if (recordErr) {
          console.error('Widget record_chat_turn error:', recordErr.message)
          await admin.rpc('release_widget_quota', {
            p_workspace_id: bundle.workspace_id,
            p_chatbot_id: bundle.chatbot_id,
            p_reservation_id: reservationId,
          })
        }

        await admin.from('widget_events').insert({
          chatbot_id: bundle.chatbot_id,
          workspace_id: bundle.workspace_id,
          event_type: 'conversation_completed',
          domain: hostDomain,
          visitor_id: visitorId,
        })

        sendEvent({
          type: 'done',
          conversationId: savedConvId ?? body?.conversationId ?? null,
        })
      } catch (err) {
        // Release reserved quota slot because Groq inference failed
        await admin.rpc('release_widget_quota', {
          p_workspace_id: bundle.workspace_id,
          p_chatbot_id: bundle.chatbot_id,
          p_reservation_id: reservationId,
        })

        const msg =
          err instanceof ChatProviderConfigError
            ? 'Assistant service is temporarily unavailable.'
            : err instanceof Error
              ? err.message
              : 'Unable to complete response.'

        await admin.from('widget_events').insert({
          chatbot_id: bundle.chatbot_id,
          workspace_id: bundle.workspace_id,
          event_type: 'chat_error',
          domain: hostDomain,
          visitor_id: visitorId,
          metadata: { error: msg.slice(0, 200) },
        })

        sendEvent({ type: 'error', error: msg })
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      ...widgetCorsHeaders(originHeader),
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
    },
  })
})
