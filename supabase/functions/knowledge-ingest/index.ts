import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders, jsonResponse } from '../_shared/cors.ts'
import { assertDnsIsPublic, SsrfBlockedError, validateSafeUrl } from '../_shared/ssrf.ts'

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

interface IngestRequest {
  chatbotId: string
  sourceType: 'url' | 'pdf' | 'docx' | 'txt' | 'md' | 'csv' | 'text' | 'qa'
  title: string
  sourceUrl?: string
  maxPages?: number
  storagePath?: string
  rawContent?: string
  question?: string
  answer?: string
  fileSize?: number
  mimeType?: string
  contentHash?: string
}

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

  const body = (await req.json().catch(() => null)) as IngestRequest | null
  if (!body || !body.chatbotId || !body.sourceType || !body.title?.trim()) {
    return jsonResponse({ error: 'chatbotId, sourceType, and title are required.' }, 400)
  }

  let normalizedUrl: string | null = null
  let rawContent: string | null = null
  let contentHash = body.contentHash ?? null
  const metadata: Record<string, unknown> = {}

  try {
    if (body.sourceType === 'url') {
      if (!body.sourceUrl) {
        return jsonResponse({ error: 'sourceUrl is required for URL ingestion.' }, 400)
      }
      const parsed = validateSafeUrl(body.sourceUrl)
      await assertDnsIsPublic(parsed.hostname)
      normalizedUrl = parsed.toString()
      const maxPages = Math.min(Math.max(Number(body.maxPages ?? 3), 1), 5)
      metadata.maxPages = maxPages
      contentHash = contentHash ?? (await sha256Hex(`url:${normalizedUrl}`))
    } else if (body.sourceType === 'text') {
      const text = (body.rawContent ?? '').trim()
      if (text.length < 10) {
        return jsonResponse({ error: 'Manual text must be at least 10 characters.' }, 400)
      }
      rawContent = text
      contentHash = contentHash ?? (await sha256Hex(`text:${text}`))
    } else if (body.sourceType === 'qa') {
      const q = (body.question ?? '').trim()
      const a = (body.answer ?? '').trim()
      if (!q || !a) {
        return jsonResponse({ error: 'Both question and answer are required for Q&A.' }, 400)
      }
      rawContent = `Question: ${q}\nAnswer: ${a}`
      metadata.question = q
      contentHash = contentHash ?? (await sha256Hex(`qa:${q}\n${a}`))
    } else {
      if (!body.storagePath) {
        return jsonResponse({ error: 'storagePath is required for file uploads.' }, 400)
      }
      if (body.fileSize && body.fileSize > 10 * 1024 * 1024) {
        return jsonResponse({ error: 'Uploaded file exceeds 10 MB limit.' }, 400)
      }
      metadata.fileSize = body.fileSize ?? null
      metadata.mimeType = body.mimeType ?? null
    }
  } catch (err) {
    if (err instanceof SsrfBlockedError) {
      return jsonResponse({ error: err.message }, 400)
    }
    return jsonResponse({ error: err instanceof Error ? err.message : 'Validation failed.' }, 400)
  }

  const { data: source, error: enqueueErr } = await userClient.rpc('enqueue_knowledge_source', {
    p_chatbot_id: body.chatbotId,
    p_source_type: body.sourceType,
    p_title: body.title.trim().slice(0, 200),
    p_source_url: normalizedUrl,
    p_storage_path: body.storagePath ?? null,
    p_raw_content: rawContent,
    p_content_hash: contentHash,
    p_metadata: metadata,
  })

  if (enqueueErr) {
    const status = enqueueErr.code === '23505' ? 409 : enqueueErr.code === '42501' ? 403 : 400
    return jsonResponse({ error: enqueueErr.message }, status)
  }

  // Kick off background worker asynchronously without blocking HTTP response
  if (serviceRoleKey) {
    const triggerPromise = fetch(`${supabaseUrl}/functions/v1/ingest-worker`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${serviceRoleKey}`,
      },
      body: JSON.stringify({ defer: true, batchSize: 1 }),
    }).catch((err) => console.error('Failed to trigger ingest-worker:', err))

    const runtime = (globalThis as unknown as { EdgeRuntime?: { waitUntil: (p: Promise<unknown>) => void } })
      .EdgeRuntime
    if (runtime?.waitUntil) {
      runtime.waitUntil(triggerPromise)
    }
  }

  return jsonResponse({ source }, 202)
})
