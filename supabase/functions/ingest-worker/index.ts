import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders, jsonResponse } from '../_shared/cors.ts'
import { chunkText } from '../_shared/chunker.ts'
import {
  EmbeddingConfigurationError,
  createDefaultEmbeddingProvider,
} from '../_shared/embeddingProvider.ts'
import {
  cleanText,
  extractCsv,
  extractDocx,
  extractHtmlPage,
  extractPdf,
  extractTxtOrMd,
} from '../_shared/extractors.ts'
import { SsrfBlockedError, safeFetchHtml } from '../_shared/ssrf.ts'

const MAX_CHUNKS_PER_SOURCE = 150
const MAX_CRAWL_PAGES = 5

interface IngestionJobRow {
  id: string
  source_id: string
  workspace_id: string
  attempts: number
  max_attempts: number
}

interface KnowledgeSourceRow {
  id: string
  chatbot_id: string
  workspace_id: string
  source_type: 'url' | 'pdf' | 'docx' | 'txt' | 'md' | 'csv' | 'text' | 'qa'
  title: string
  source_url: string | null
  storage_path: string | null
  raw_content: string | null
  metadata: Record<string, unknown>
}

async function crawlWebsite(
  startUrl: string,
  maxPages: number,
): Promise<Array<{ url: string; title: string; text: string }>> {
  const limit = Math.min(Math.max(maxPages, 1), MAX_CRAWL_PAGES)
  const visited = new Set<string>()
  const queue: string[] = [startUrl]
  const pages: Array<{ url: string; title: string; text: string }> = []

  while (queue.length > 0 && pages.length < limit) {
    const nextUrl = queue.shift()!
    if (visited.has(nextUrl)) continue
    visited.add(nextUrl)

    const { finalUrl, html } = await safeFetchHtml(nextUrl)
    visited.add(finalUrl)
    const extracted = extractHtmlPage(html, finalUrl)
    if (extracted.text.length > 0) {
      pages.push({ url: finalUrl, title: extracted.title || finalUrl, text: extracted.text })
    }
    for (const link of extracted.links) {
      if (!visited.has(link) && queue.length + pages.length < limit * 3) {
        queue.push(link)
      }
    }
  }

  return pages
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'Server environment is missing Supabase credentials.' }, 500)
  }

  // Only allow invocations authorized with service_role key or matching worker secret
  const authHeader = req.headers.get('Authorization') ?? ''
  const workerSecret = Deno.env.get('INGEST_WORKER_SECRET')
  const bearerToken = authHeader.replace(/^Bearer\s+/i, '').trim()
  const isAuthorized =
    bearerToken === serviceRoleKey || (workerSecret && bearerToken === workerSecret)

  if (!isAuthorized) {
    return jsonResponse({ error: 'Unauthorized worker invocation.' }, 401)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const body = (await req.json().catch(() => ({}))) as { batchSize?: number }
  const workerId = `edge-worker-${crypto.randomUUID().slice(0, 8)}`

  const { data: jobs, error: claimErr } = await admin.rpc('claim_ingestion_jobs', {
    p_worker_id: workerId,
    p_batch_size: body.batchSize ?? 3,
    p_lease_seconds: 180,
  })

  if (claimErr) {
    return jsonResponse({ error: claimErr.message }, 500)
  }

  const claimedJobs = (jobs as IngestionJobRow[]) ?? []
  const embeddingProvider = createDefaultEmbeddingProvider()
  const summary: Array<{ jobId: string; status: string; chunks?: number; error?: string }> = []

  for (const job of claimedJobs) {
    try {
      const { data: source, error: srcErr } = await admin
        .from('knowledge_sources')
        .select('*')
        .eq('id', job.source_id)
        .single()

      if (srcErr || !source) {
        await admin.rpc('fail_ingestion_job', {
          p_job_id: job.id,
          p_error: 'Source record not found.',
          p_permanent: true,
        })
        summary.push({ jobId: job.id, status: 'failed', error: 'Source record not found.' })
        continue
      }

      const src = source as KnowledgeSourceRow
      let chunkEntries: Array<{
        chunk_index: number
        content: string
        token_count: number
        metadata: Record<string, unknown>
      }> = []
      let extraMetadata: Record<string, unknown> = {
        embedding_model: embeddingProvider.model,
        embedding_dimensions: embeddingProvider.dimensions,
      }

      if (src.source_type === 'text' || src.source_type === 'qa') {
        const cleaned = cleanText(src.raw_content ?? '')
        if (!cleaned) throw new Error('Manual knowledge content is empty.')
        chunkEntries = chunkText(cleaned)
          .slice(0, MAX_CHUNKS_PER_SOURCE)
          .map((c) => ({
            chunk_index: c.chunkIndex,
            content: c.content,
            token_count: c.tokenCount,
            metadata: { sourceTitle: src.title, sourceType: src.source_type },
          }))
      } else if (src.source_type === 'url') {
        if (!src.source_url) throw new Error('Missing source_url.')
        const maxPages = Number(src.metadata?.maxPages ?? 3)
        const pages = await crawlWebsite(src.source_url, maxPages)
        if (pages.length === 0) {
          throw new Error('No readable text content found at the provided URL.')
        }

        let runningIndex = 0
        for (const page of pages) {
          const pageChunks = chunkText(page.text)
          for (const c of pageChunks) {
            if (runningIndex >= MAX_CHUNKS_PER_SOURCE) break
            chunkEntries.push({
              chunk_index: runningIndex++,
              content: c.content,
              token_count: c.tokenCount,
              metadata: {
                sourceTitle: page.title,
                sourceType: 'url',
                sourceUrl: page.url,
              },
            })
          }
        }
        extraMetadata = {
          ...extraMetadata,
          crawledPages: pages.map((p) => ({ url: p.url, title: p.title })),
          pageCount: pages.length,
        }
      } else {
        if (!src.storage_path) throw new Error('Missing storage_path for uploaded file.')
        const { data: blob, error: dlErr } = await admin.storage
          .from('knowledge-files')
          .download(src.storage_path)

        if (dlErr || !blob) {
          throw new Error(`Failed to download file from storage: ${dlErr?.message ?? 'unknown'}`)
        }

        const bytes = new Uint8Array(await blob.arrayBuffer())
        let extracted = ''
        if (src.source_type === 'txt' || src.source_type === 'md') {
          extracted = extractTxtOrMd(bytes)
        } else if (src.source_type === 'csv') {
          extracted = extractCsv(bytes)
        } else if (src.source_type === 'docx') {
          extracted = await extractDocx(bytes)
        } else if (src.source_type === 'pdf') {
          extracted = await extractPdf(bytes)
        }

        if (!extracted) {
          throw new Error('No readable text could be extracted from this file.')
        }

        chunkEntries = chunkText(extracted)
          .slice(0, MAX_CHUNKS_PER_SOURCE)
          .map((c) => ({
            chunk_index: c.chunkIndex,
            content: c.content,
            token_count: c.tokenCount,
            metadata: {
              sourceTitle: src.title,
              sourceType: src.source_type,
              storagePath: src.storage_path,
            },
          }))
        extraMetadata = { ...extraMetadata, extractedChars: extracted.length }
      }

      if (chunkEntries.length === 0) {
        throw new Error('Content produced 0 usable text chunks.')
      }

      const vectors = await embeddingProvider.embedBatch(chunkEntries.map((c) => c.content))
      const payload = chunkEntries.map((c, idx) => ({
        chunk_index: c.chunk_index,
        content: c.content,
        token_count: c.token_count,
        embedding: `[${vectors[idx].join(',')}]`,
        embedding_model: embeddingProvider.model,
        embedding_dimensions: embeddingProvider.dimensions,
        metadata: c.metadata,
      }))

      const { error: compErr } = await admin.rpc('complete_ingestion_job', {
        p_job_id: job.id,
        p_chunks: payload,
        p_metadata: extraMetadata,
      })

      if (compErr) throw new Error(compErr.message)
      summary.push({ jobId: job.id, status: 'completed', chunks: payload.length })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown ingestion error'
      const permanent =
        err instanceof SsrfBlockedError ||
        err instanceof EmbeddingConfigurationError ||
        message.includes('Invalid DOCX') ||
        message.includes('Unsupported content type') ||
        message.includes('No readable text')

      await admin.rpc('fail_ingestion_job', {
        p_job_id: job.id,
        p_error: message.slice(0, 1000),
        p_permanent: permanent,
      })
      summary.push({ jobId: job.id, status: 'failed', error: message })
    }
  }

  return jsonResponse({ workerId, processed: summary.length, results: summary })
})
