import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders, jsonResponse } from '../_shared/cors.ts'
import {
  ChatProviderConfigError,
  createChatProvider,
  resolveGroqModel,
  type ChatMessage,
} from '../_shared/chatProvider.ts'
import { createDefaultEmbeddingProvider } from '../_shared/embeddingProvider.ts'
import { buildGroundedSystemPrompt, type RetrievedContextChunk } from '../_shared/promptBuilder.ts'
import { applyPromptInjectionGuard } from '../_shared/widgetSecurity.ts'

interface StudioChatRequest {
  chatbotId: string
  message: string
  conversationId?: string | null
  history?: Array<{ role: 'user' | 'assistant'; content: string }>
}

const MAX_BODY_BYTES = 32 * 1024
const MAX_MESSAGE_LENGTH = 2000
const MAX_HISTORY_TURNS = 10

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Server configuration is incomplete.' }, 500)
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return jsonResponse({ error: 'Authentication required.' }, 401)
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const rawBody = await req.text().catch(() => '')
  if (rawBody.length > MAX_BODY_BYTES) {
    return jsonResponse({ error: 'Request payload exceeds 32 KB limit.' }, 413)
  }

  let body: StudioChatRequest | null = null
  try {
    body = JSON.parse(rawBody) as StudioChatRequest
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400)
  }

  const userMessage = body?.message?.trim() ?? ''
  if (!body?.chatbotId || !userMessage) {
    return jsonResponse({ error: 'chatbotId and message are required.' }, 400)
  }
  if (userMessage.length > MAX_MESSAGE_LENGTH) {
    return jsonResponse({ error: `Message exceeds ${MAX_MESSAGE_LENGTH} character limit.` }, 400)
  }

  // Verify chatbot + settings via user-scoped RLS
  const [botRes, settingsRes] = await Promise.all([
    userClient.from('chatbots').select('id, workspace_id, name').eq('id', body.chatbotId).maybeSingle(),
    userClient
      .from('chatbot_settings')
      .select('draft_config')
      .eq('chatbot_id', body.chatbotId)
      .maybeSingle(),
  ])

  if (botRes.error || !botRes.data) {
    return jsonResponse({ error: 'Chatbot not found or access denied.' }, 403)
  }

  const draftConfig = (settingsRes.data?.draft_config ?? {}) as {
    behaviour?: Record<string, string>
    ai?: { model?: string; temperature?: number; maxTokens?: number; useRag?: boolean }
  }

  const model = resolveGroqModel(draftConfig.ai?.model)
  const useRag = draftConfig.ai?.useRag !== false

  // Enforce plan model entitlement server-side
  const { data: effPlan } = await userClient.rpc('get_effective_workspace_plan', {
    p_workspace_id: botRes.data.workspace_id,
  })
  const allowedModels = Array.isArray(effPlan?.allowed_models)
    ? (effPlan.allowed_models as string[])
    : ['openai/gpt-oss-20b']
  if (!allowedModels.includes(model)) {
    return jsonResponse(
      {
        error: `Model "${model}" requires a higher plan tier (${effPlan?.name ?? 'Free'} includes: ${allowedModels.join(', ')}).`,
      },
      403,
    )
  }

  // Unified workspace-level atomic quota reservation (prevents cross-interface bypass)
  const envMsgRaw = Deno.env.get('WIDGET_MONTHLY_MESSAGE_LIMIT')
  const envTokRaw = Deno.env.get('WIDGET_MONTHLY_TOKEN_LIMIT')
  const explicitMsgLimit =
    envMsgRaw && !Number.isNaN(Number(envMsgRaw)) ? Math.max(Number(envMsgRaw), 1) : null
  const explicitTokLimit =
    envTokRaw && !Number.isNaN(Number(envTokRaw)) ? Math.max(Number(envTokRaw), 1) : null

  const { data: quotaRows, error: quotaErr } = await admin.rpc('reserve_widget_quota', {
    p_workspace_id: botRes.data.workspace_id,
    p_chatbot_id: body.chatbotId,
    p_monthly_limit: explicitMsgLimit,
    p_token_limit: explicitTokLimit,
  })
  if (quotaErr) {
    return jsonResponse({ error: 'Unable to verify workspace quota.' }, 500)
  }
  const quotaRes = Array.isArray(quotaRows) ? quotaRows[0] : quotaRows
  if (!quotaRes || quotaRes.allowed === false) {
    return jsonResponse(
      { error: 'Monthly workspace message or token limit reached.' },
      429,
    )
  }
  const reservationId = (quotaRes.reservation_id as string | null) ?? null

  // Retrieve relevant knowledge chunks if RAG is enabled
  let chunks: RetrievedContextChunk[] = []
  if (useRag) {
    try {
      const emb = createDefaultEmbeddingProvider()
      const queryVec = await emb.embedText(userMessage)
      const { data: matched } = await userClient.rpc('match_knowledge_chunks', {
        p_chatbot_id: body.chatbotId,
        p_query_embedding: `[${queryVec.join(',')}]`,
        p_match_count: 4,
        p_match_threshold: 0.25,
      })
      if (Array.isArray(matched)) {
        chunks = matched as RetrievedContextChunk[]
      }
    } catch (ragErr) {
      console.warn('RAG lookup skipped due to error:', ragErr)
    }
  }

  const systemPrompt = applyPromptInjectionGuard(
    buildGroundedSystemPrompt(draftConfig.behaviour ?? {}, chunks),
  )
  const trimmedHistory = (body.history ?? [])
    .slice(-MAX_HISTORY_TURNS)
    .filter((h) => (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string')
    .map((h) => ({ role: h.role, content: h.content.slice(0, MAX_MESSAGE_LENGTH) }))

  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    ...trimmedHistory,
    { role: 'user', content: userMessage },
  ]

  const citations = chunks.map((c) => ({
    title: c.source_title,
    type: c.source_type,
    url: c.source_url,
    similarity: Number(c.similarity.toFixed(3)),
  }))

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
        sendEvent({ type: 'citations', citations, model })

        for await (const evt of chatProvider.streamChat({
          model,
          messages,
          temperature: draftConfig.ai?.temperature,
          maxTokens: draftConfig.ai?.maxTokens,
        })) {
          if (evt.type === 'delta' && evt.text) {
            assistantText += evt.text
            sendEvent({ type: 'delta', text: evt.text })
          } else if (evt.type === 'usage' && evt.usage) {
            tokensIn = evt.usage.promptTokens
            tokensOut = evt.usage.completionTokens
          }
        }

        const { data: savedConvId, error: recordErr } = await admin.rpc('record_chat_turn', {
          p_chatbot_id: body.chatbotId,
          p_conversation_id: body.conversationId ?? null,
          p_source: 'studio_preview',
          p_visitor_id: null,
          p_user_message: userMessage,
          p_assistant_message: assistantText || (draftConfig.behaviour?.fallbackResponse ?? ''),
          p_model: model,
          p_tokens_in: tokensIn,
          p_tokens_out: tokensOut,
          p_citations: citations,
          p_reservation_id: reservationId,
        })

        if (recordErr) {
          console.error('record_chat_turn failed:', recordErr.message)
          await admin.rpc('release_widget_quota', {
            p_workspace_id: botRes.data.workspace_id,
            p_chatbot_id: body.chatbotId,
            p_reservation_id: reservationId,
          })
        }

        sendEvent({
          type: 'done',
          conversationId: savedConvId ?? body.conversationId ?? null,
          persistenceError: recordErr?.message ?? null,
          tokensIn,
          tokensOut,
          model,
        })
      } catch (err) {
        await admin.rpc('release_widget_quota', {
          p_workspace_id: botRes.data.workspace_id,
          p_chatbot_id: body.chatbotId,
          p_reservation_id: reservationId,
        })

        const msg =
          err instanceof ChatProviderConfigError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'AI inference failed.'
        sendEvent({ type: 'error', error: msg })
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      ...corsHeaders,
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
    },
  })
})
