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
const DEFAULT_CHUNK_BATCH_SIZE = 5
const DEFAULT_LEASE_SECONDS = 60
const MAX_SELF_HOPS = 45

interface StagedChunk {
  chunk_index: number
  content: string
  token_count: number
  metadata: Record<string, unknown>
}

interface IngestionJobRow {
  id: string
  source_id: string
  workspace_id: string
  attempts: number
  max_attempts: number
  staged_chunks?: StagedChunk[] | null
  next_chunk_index?: number
  total_chunks?: number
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

interface WorkerSummaryItem {
  jobId: string
  status: string
  chunks?: number
  totalChunks?: number
  error?: string
}

interface CrawledPage {
  url: string
  title: string
  text: string
}

interface CrawlResult {
  pages: CrawledPage[]
  skippedLinks: Array<{ url: string; reason: string }>
}

async function crawlWebsite(
  startUrl: string,
  maxPages: number,
): Promise<CrawlResult> {
  const limit = Math.min(Math.max(maxPages, 1), MAX_CRAWL_PAGES)
  const visited = new Set<string>()
  const queue: string[] = [startUrl]
  const pages: CrawledPage[] = []
  const skippedLinks: Array<{ url: string; reason: string }> = []
  let isFirstPage = true

  while (queue.length > 0 && pages.length < limit) {
    const nextUrl = queue.shift()!
    if (visited.has(nextUrl)) continue
    visited.add(nextUrl)

    try {
      const { finalUrl, html } = await safeFetchHtml(nextUrl)
      visited.add(finalUrl)
      const extracted = extractHtmlPage(html, finalUrl)
      if (extracted.text.length > 0) {
        pages.push({ url: finalUrl, title: extracted.title || finalUrl, text: extracted.text })
      } else if (isFirstPage) {
        throw new Error('No readable text content found at the provided URL.')
      }

      for (const link of extracted.links) {
        if (!visited.has(link) && queue.length + pages.length < limit * 3) {
          queue.push(link)
        }
      }
    } catch (err) {
      // Seed URL errors or SSRF policy blocks must fail cleanly with real diagnostics.
      // Broken/non-HTML secondary internal links are skipped without discarding crawled pages.
      if (isFirstPage || err instanceof SsrfBlockedError) {
        throw err
      }
      skippedLinks.push({
        url: nextUrl,
        reason: err instanceof Error ? err.message : 'Fetch error',
      })
    } finally {
      isFirstPage = false
    }
  }

  return { pages, skippedLinks }
}

async function extractAndChunkSource(
  admin: ReturnType<typeof createClient>,
  src: KnowledgeSourceRow,
  embeddingModel: string,
  embeddingDimensions: number,
): Promise<{ chunks: StagedChunk[]; extraMetadata: Record<string, unknown> }> {
  let chunkEntries: StagedChunk[] = []
  let extraMetadata: Record<string, unknown> = {
    embedding_model: embeddingModel,
    embedding_dimensions: embeddingDimensions,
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
    const { pages, skippedLinks } = await crawlWebsite(src.source_url, maxPages)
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
      skippedLinksCount: skippedLinks.length,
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

  return { chunks: chunkEntries, extraMetadata }
}

async function processWorkerRun(params: {
  supabaseUrl: string
  serviceRoleKey: string
  batchSize: number
  chunkBatchSize: number
  hop: number
}): Promise<{ workerId: string; processed: number; results: WorkerSummaryItem[]; chained: boolean }> {
  const { supabaseUrl, serviceRoleKey, batchSize, chunkBatchSize, hop } = params
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const workerId = `edge-worker-${crypto.randomUUID().slice(0, 8)}`

  const { data: jobs, error: claimErr } = await admin.rpc('claim_ingestion_jobs', {
    p_worker_id: workerId,
    p_batch_size: batchSize,
    p_lease_seconds: DEFAULT_LEASE_SECONDS,
  })

  if (claimErr) {
    throw new Error(claimErr.message)
  }

  const claimedJobs = (jobs as IngestionJobRow[]) ?? []
  const embeddingProvider = createDefaultEmbeddingProvider()
  const summary: WorkerSummaryItem[] = []
  let hasMoreWork = false

  for (const job of claimedJobs) {
    try {
      let stagedChunks: StagedChunk[] = Array.isArray(job.staged_chunks) ? job.staged_chunks : []
      let startIndex = Math.max(0, Number(job.next_chunk_index ?? 0))
      let extractedOnThisHop = false

      if (stagedChunks.length === 0) {
        extractedOnThisHop = true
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

        const extracted = await extractAndChunkSource(
          admin,
          source as KnowledgeSourceRow,
          embeddingProvider.model,
          embeddingProvider.dimensions,
        )
        stagedChunks = extracted.chunks
        startIndex = 0

        const { error: stageErr } = await admin.rpc('save_ingestion_stage', {
          p_job_id: job.id,
          p_staged_chunks: stagedChunks,
          p_metadata: extracted.extraMetadata,
        })
        if (stageErr) throw new Error(stageErr.message)
      }

      // If extraction ran on this hop and source has >3 chunks, hand off embedding to a fresh isolate
      // so JSZip/unpdf memory/CPU does not collide with gte-small inference limits.
      const slice =
        extractedOnThisHop && stagedChunks.length > 3
          ? []
          : stagedChunks.slice(startIndex, startIndex + chunkBatchSize)
      const nextIndex = startIndex + slice.length

      const vectors =
        slice.length > 0 ? await embeddingProvider.embedBatch(slice.map((c) => c.content)) : []

      const payload = slice.map((c, idx) => ({
        chunk_index: c.chunk_index,
        content: c.content,
        token_count: c.token_count,
        embedding: `[${vectors[idx].join(',')}]`,
        embedding_model: embeddingProvider.model,
        embedding_dimensions: embeddingProvider.dimensions,
        metadata: c.metadata,
      }))

      const { data: completed, error: commitErr } = await admin.rpc(
        'commit_ingestion_chunk_batch',
        {
          p_job_id: job.id,
          p_chunks: payload,
          p_next_chunk_index: nextIndex,
        },
      )
      if (commitErr) throw new Error(commitErr.message)

      const isDone = Boolean(completed)
      if (!isDone) hasMoreWork = true

      summary.push({
        jobId: job.id,
        status: isDone ? 'completed' : 'processing',
        chunks: nextIndex,
        totalChunks: stagedChunks.length,
      })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown ingestion error'
      const permanent =
        err instanceof SsrfBlockedError ||
        err instanceof EmbeddingConfigurationError ||
        message.includes('Invalid DOCX') ||
        message.includes('Invalid, encrypted, or corrupted') ||
        message.includes('Unsupported content type') ||
        message.includes('No readable text') ||
        message.includes('0 usable text chunks') ||
        message.includes('binary or corrupted') ||
        message.includes('Manual knowledge content is empty') ||
        message.includes('Missing storage_path') ||
        message.includes('Missing source_url') ||
        /HTTP 4(00|01|03|04|10|22)\b/.test(message)

      await admin.rpc('fail_ingestion_job', {
        p_job_id: job.id,
        p_error: message.slice(0, 1000),
        p_permanent: permanent,
      })
      summary.push({ jobId: job.id, status: 'failed', error: message })
    }
  }

  let chained = false
  if ((hasMoreWork || claimedJobs.length > 0) && hop < MAX_SELF_HOPS) {
    chained = true
    try {
      await fetch(`${supabaseUrl}/functions/v1/ingest-worker`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${serviceRoleKey}`,
        },
        body: JSON.stringify({
          defer: true,
          batchSize: 1,
          chunkBatchSize,
          hop: hop + 1,
        }),
      })
    } catch (err) {
      console.error('Failed to chain next ingest-worker batch:', err)
    }
  }

  return { workerId, processed: summary.length, results: summary, chained }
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

  const body = (await req.json().catch(() => ({}))) as {
    batchSize?: number
    chunkBatchSize?: number
    defer?: boolean
    hop?: number
  }

  const batchSize = Math.min(Math.max(Number(body.batchSize ?? (body.defer ? 1 : 3)), 1), 5)
  const chunkBatchSize = Math.min(
    Math.max(Number(body.chunkBatchSize ?? DEFAULT_CHUNK_BATCH_SIZE), 5),
    30,
  )
  const hop = Math.max(0, Number(body.hop ?? 0))

  const runtime = (globalThis as unknown as { EdgeRuntime?: { waitUntil: (p: Promise<unknown>) => void } })
    .EdgeRuntime

  if (body.defer && runtime?.waitUntil) {
    runtime.waitUntil(
      processWorkerRun({
        supabaseUrl,
        serviceRoleKey,
        batchSize,
        chunkBatchSize,
        hop,
      }).catch((err) => console.error('Deferred ingest-worker error:', err)),
    )
    return jsonResponse({ accepted: true, deferred: true, hop }, 202)
  }

  try {
    const result = await processWorkerRun({
      supabaseUrl,
      serviceRoleKey,
      batchSize,
      chunkBatchSize,
      hop,
    })
    return jsonResponse(result)
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Worker execution failed.' }, 500)
  }
})
