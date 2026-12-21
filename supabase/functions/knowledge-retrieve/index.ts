import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders, jsonResponse } from '../_shared/cors.ts'
import {
  EmbeddingConfigurationError,
  createDefaultEmbeddingProvider,
} from '../_shared/embeddingProvider.ts'
import type { RetrievedContextChunk } from '../_shared/promptBuilder.ts'
import {
  DEFAULT_RAG_LEXICAL_FLOOR,
  selectRelevantChunks,
} from '../_shared/ragRetrieval.ts'

interface RetrieveRequest {
  chatbotId: string
  query: string
  matchCount?: number
  matchThreshold?: number
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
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

  const body = (await req.json().catch(() => null)) as RetrieveRequest | null
  const query = body?.query?.trim() ?? ''
  if (!body?.chatbotId || query.length < 2) {
    return jsonResponse({ error: 'chatbotId and a query of at least 2 characters are required.' }, 400)
  }

  // Verify user authorization for this chatbot before calling OpenAI Embeddings
  const { data: bot, error: botErr } = await userClient
    .from('chatbots')
    .select('id, workspace_id')
    .eq('id', body.chatbotId)
    .maybeSingle()

  if (botErr || !bot) {
    return jsonResponse({ error: 'Chatbot not found or access denied.' }, 403)
  }

  const embeddingProvider = createDefaultEmbeddingProvider()
  let queryVector: number[]
  try {
    queryVector = await embeddingProvider.embedText(query)
  } catch (err) {
    if (err instanceof EmbeddingConfigurationError) {
      return jsonResponse({ error: err.message }, 503)
    }
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Failed to generate query embedding.' },
      502,
    )
  }

  const matchCount = Math.min(Math.max(Number(body.matchCount ?? 5), 1), 20)
  const hasExplicitThreshold =
    typeof body.matchThreshold === 'number' && Number.isFinite(body.matchThreshold)
  const matchThreshold = Math.min(
    Math.max(Number(hasExplicitThreshold ? body.matchThreshold : DEFAULT_RAG_LEXICAL_FLOOR), 0),
    0.99,
  )

  const { data: chunks, error: matchErr } = await userClient.rpc('match_knowledge_chunks', {
    p_chatbot_id: body.chatbotId,
    p_query_embedding: `[${queryVector.join(',')}]`,
    p_match_count: hasExplicitThreshold ? matchCount : Math.max(matchCount, 8),
    p_match_threshold: matchThreshold,
  })

  if (matchErr) {
    return jsonResponse({ error: matchErr.message }, 400)
  }

  const rawChunks = Array.isArray(chunks) ? (chunks as RetrievedContextChunk[]) : []
  const finalChunks = hasExplicitThreshold
    ? selectRelevantChunks(query, rawChunks, matchCount, { bypassCalibration: true })
    : selectRelevantChunks(query, rawChunks, matchCount)

  return jsonResponse({
    chatbotId: body.chatbotId,
    model: embeddingProvider.model,
    dimensions: embeddingProvider.dimensions,
    chunks: finalChunks,
  })
})
