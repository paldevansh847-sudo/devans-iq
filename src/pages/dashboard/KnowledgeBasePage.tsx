import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Database,
  FileText,
  Globe,
  HelpCircle,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/hooks/useAuth'
import { computeSha256Hex, validateKnowledgeFile } from '@/lib/knowledgeValidation'
import { supabase } from '@/lib/supabase'
import type { Chatbot } from '@/types/database'
import type {
  IngestionJob,
  KnowledgeSource,
  RetrievedChunk,
} from '@/types/knowledge'

type SourceInputTab = 'url' | 'file' | 'text' | 'qa'
type PageSection = 'sources' | 'retrieval'
type UploadStage = 'idle' | 'uploading' | 'uploaded' | 'queueing'

async function extractEdgeFunctionError(
  error: unknown,
  data: unknown,
  fallback: string,
): Promise<string> {
  if (data && typeof data === 'object' && 'error' in data && (data as { error?: unknown }).error) {
    return String((data as { error: unknown }).error)
  }
  if (error && typeof error === 'object' && 'context' in error) {
    const ctx = (error as { context?: Response }).context
    if (ctx && typeof ctx.json === 'function') {
      try {
        const parsed = (await ctx.json()) as { error?: unknown }
        if (parsed?.error) return String(parsed.error)
      } catch {
        // Ignore non-JSON error responses
      }
    }
  }
  if (error instanceof Error && error.message) return error.message
  return fallback
}

function getSourceStatusDisplay(
  src: KnowledgeSource,
  job?: IngestionJob,
): {
  variant: 'muted' | 'secondary' | 'success' | 'warning'
  label: string
  isRetrying: boolean
  isSpinning: boolean
} {
  const retryErr =
    job?.last_error ??
    (typeof src.metadata?.lastRetryError === 'string' ? src.metadata.lastRetryError : null)

  if (src.status === 'pending') {
    if (job && job.attempts > 0 && retryErr) {
      return {
        variant: 'warning',
        label: `Retrying (${job.attempts}/${job.max_attempts})`,
        isRetrying: true,
        isSpinning: true,
      }
    }
    return { variant: 'muted', label: 'Queued', isRetrying: false, isSpinning: false }
  }

  if (src.status === 'processing') {
    if (job && job.status === 'queued' && job.attempts > 0 && retryErr) {
      return {
        variant: 'warning',
        label: `Retrying (${job.attempts}/${job.max_attempts})`,
        isRetrying: true,
        isSpinning: true,
      }
    }
    const total = Number(job?.total_chunks ?? src.metadata?.stagedTotalChunks ?? 0)
    const committed = Number(job?.next_chunk_index ?? src.metadata?.committedJobChunks ?? 0)
    if (total > 0) {
      return {
        variant: 'secondary',
        label: `Processing (${Math.min(committed, total)}/${total})`,
        isRetrying: false,
        isSpinning: true,
      }
    }
    return { variant: 'secondary', label: 'Processing', isRetrying: false, isSpinning: true }
  }

  if (src.status === 'indexed') {
    return { variant: 'success', label: 'Indexed', isRetrying: false, isSpinning: false }
  }

  return { variant: 'warning', label: 'Failed', isRetrying: false, isSpinning: false }
}

export function KnowledgeBasePage() {
  const { workspace } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const lastAutoResumeRef = useRef<Record<string, number>>({})
  const [pollTickMs, setPollTickMs] = useState(() => Date.now())
  const initialBotFilter = searchParams.get('chatbotId') ?? 'all'

  const [section, setSection] = useState<PageSection>('sources')
  const [chatbots, setChatbots] = useState<Chatbot[]>([])
  const [selectedBotFilter, setSelectedBotFilter] = useState<string>(initialBotFilter)
  const [sources, setSources] = useState<KnowledgeSource[]>([])
  const [jobsBySource, setJobsBySource] = useState<Record<string, IngestionJob>>({})
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [uploadStage, setUploadStage] = useState<UploadStage>('idle')
  const [uploadingFileName, setUploadingFileName] = useState<string | null>(null)
  const [retryingIds, setRetryingIds] = useState<Record<string, boolean>>({})

  // Add source form state
  const [inputTab, setInputTab] = useState<SourceInputTab>('url')
  const [targetChatbotId, setTargetChatbotId] = useState<string>('')
  const [urlInput, setUrlInput] = useState('')
  const [urlTitle, setUrlTitle] = useState('')
  const [maxPages, setMaxPages] = useState(3)
  const [textTitle, setTextTitle] = useState('')
  const [textBody, setTextBody] = useState('')
  const [qaQuestion, setQaQuestion] = useState('')
  const [qaAnswer, setQaAnswer] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [expandedSourceId, setExpandedSourceId] = useState<string | null>(null)

  // Retrieval Test Lab state
  const [retrieveBotId, setRetrieveBotId] = useState<string>('')
  const [query, setQuery] = useState('')
  const [matchCount, setMatchCount] = useState(5)
  const [matchThreshold, setMatchThreshold] = useState(0.74)
  const [retrieving, setRetrieving] = useState(false)
  const [retrievedChunks, setRetrievedChunks] = useState<RetrievedChunk[]>([])
  const [retrievalMeta, setRetrievalMeta] = useState<{ model: string; dimensions: number } | null>(
    null,
  )
  const [retrievalError, setRetrievalError] = useState<string | null>(null)

  const workspaceId = workspace?.id

  const loadData = useCallback(
    async (silent = false) => {
      if (!supabase || !workspaceId) {
        setLoading(false)
        return
      }
      if (!silent) setLoading(true)
      else setRefreshing(true)

      const [botsRes, sourcesRes, jobsRes] = await Promise.all([
        supabase
          .from('chatbots')
          .select('*')
          .eq('workspace_id', workspaceId)
          .order('name', { ascending: true }),
        supabase
          .from('knowledge_sources')
          .select('*')
          .eq('workspace_id', workspaceId)
          .order('created_at', { ascending: false }),
        supabase
          .from('ingestion_jobs')
          .select(
            'id, source_id, workspace_id, status, attempts, max_attempts, next_run_at, last_error, next_chunk_index, total_chunks, locked_until, started_at, completed_at, created_at',
          )
          .eq('workspace_id', workspaceId)
          .order('created_at', { ascending: false }),
      ])

      if (!botsRes.error && botsRes.data) {
        const botList = botsRes.data as Chatbot[]
        setChatbots(botList)
        setTargetChatbotId((prev) =>
          prev && botList.some((b) => b.id === prev) ? prev : (botList[0]?.id ?? ''),
        )
        setRetrieveBotId((prev) =>
          prev && botList.some((b) => b.id === prev) ? prev : (botList[0]?.id ?? ''),
        )
      }

      if (!sourcesRes.error && sourcesRes.data) {
        setSources(sourcesRes.data as KnowledgeSource[])
      }

      if (!jobsRes.error && jobsRes.data) {
        const map: Record<string, IngestionJob> = {}
        for (const job of jobsRes.data as IngestionJob[]) {
          if (!map[job.source_id]) {
            map[job.source_id] = job
          }
        }
        setJobsBySource(map)
      }

      setLoading(false)
      setRefreshing(false)
    },
    [workspaceId],
  )

  useEffect(() => {
    Promise.resolve().then(() => loadData(false))
  }, [loadData])

  // Auto-poll every 4s while any source is pending or processing, and rescue expired leases
  useEffect(() => {
    const activeSources = sources.filter(
      (s) => s.status === 'pending' || s.status === 'processing',
    )
    if (activeSources.length === 0) return

    const timer = window.setInterval(() => {
      const now = Date.now()
      setPollTickMs(now)

      if (supabase) {
        for (const src of activeSources) {
          const updatedAtMs = new Date(src.updated_at).getTime()
          const lastAuto = lastAutoResumeRef.current[src.id] ?? 0
          if (now - updatedAtMs > 65_000 && now - lastAuto > 65_000) {
            lastAutoResumeRef.current[src.id] = now
            void supabase.functions.invoke('knowledge-retry', {
              body: { sourceId: src.id },
            })
          }
        }
      }

      loadData(true)
    }, 4000)
    return () => window.clearInterval(timer)
  }, [sources, loadData])

  const invokeEdgeIngest = async (payload: Record<string, unknown>) => {
    if (!supabase) return
    const { data, error } = await supabase.functions.invoke('knowledge-ingest', {
      body: payload,
    })

    if (error || (data && typeof data === 'object' && 'error' in data)) {
      const msg = await extractEdgeFunctionError(
        error,
        data,
        'Knowledge ingestion request failed.',
      )
      throw new Error(msg)
    }
  }

  const handleAddUrl = async (e: FormEvent) => {
    e.preventDefault()
    if (!targetChatbotId) return
    setFeedback(null)
    setSubmitting(true)
    try {
      await invokeEdgeIngest({
        chatbotId: targetChatbotId,
        sourceType: 'url',
        title: urlTitle.trim() || urlInput.trim(),
        sourceUrl: urlInput.trim(),
        maxPages,
      })
      setUrlInput('')
      setUrlTitle('')
      setFeedback({ type: 'success', text: 'Website URL queued for crawling and indexing.' })
      await loadData(true)
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to queue website URL.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !supabase || !workspaceId || !targetChatbotId) return

    const validated = validateKnowledgeFile(file)
    if ('error' in validated) {
      setFeedback({ type: 'error', text: validated.error })
      return
    }

    setFeedback(null)
    setSubmitting(true)
    setUploadingFileName(file.name)
    setUploadStage('uploading')
    try {
      const buffer = await file.arrayBuffer()
      const contentHash = await computeSha256Hex(buffer)
      const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
      const storagePath = `${workspaceId}/${targetChatbotId}/${Date.now()}-${safeFileName}`
      const uploadBlob = new Blob([buffer], { type: validated.mimeType })

      const { error: upErr } = await supabase.storage
        .from('knowledge-files')
        .upload(storagePath, uploadBlob, { contentType: validated.mimeType, upsert: false })

      if (upErr) throw new Error(upErr.message)

      setUploadStage('uploaded')
      setUploadStage('queueing')

      try {
        await invokeEdgeIngest({
          chatbotId: targetChatbotId,
          sourceType: validated.sourceType,
          title: file.name,
          storagePath,
          fileSize: file.size,
          mimeType: validated.mimeType,
          contentHash,
        })
      } catch (ingestErr) {
        // Clean up orphaned file if queueing fails (e.g., duplicate contentHash)
        await supabase.storage.from('knowledge-files').remove([storagePath])
        throw ingestErr
      }

      setFeedback({
        type: 'success',
        text: `Uploaded "${file.name}" and queued extraction worker. Status below updates automatically.`,
      })
      await loadData(true)
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'File upload failed.',
      })
    } finally {
      setSubmitting(false)
      setUploadStage('idle')
      setUploadingFileName(null)
    }
  }

  const handleAddText = async (e: FormEvent) => {
    e.preventDefault()
    if (!targetChatbotId) return
    setFeedback(null)
    setSubmitting(true)
    try {
      await invokeEdgeIngest({
        chatbotId: targetChatbotId,
        sourceType: 'text',
        title: textTitle.trim(),
        rawContent: textBody.trim(),
      })
      setTextTitle('')
      setTextBody('')
      setFeedback({ type: 'success', text: 'Manual text entry queued for indexing.' })
      await loadData(true)
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to queue text entry.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleAddQa = async (e: FormEvent) => {
    e.preventDefault()
    if (!targetChatbotId) return
    setFeedback(null)
    setSubmitting(true)
    try {
      await invokeEdgeIngest({
        chatbotId: targetChatbotId,
        sourceType: 'qa',
        title: qaQuestion.trim().slice(0, 120),
        question: qaQuestion.trim(),
        answer: qaAnswer.trim(),
      })
      setQaQuestion('')
      setQaAnswer('')
      setFeedback({ type: 'success', text: 'Q&A pair queued for indexing.' })
      await loadData(true)
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to queue Q&A pair.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleRetry = async (source: KnowledgeSource) => {
    if (!supabase || retryingIds[source.id]) return
    setFeedback(null)
    setRetryingIds((prev) => ({ ...prev, [source.id]: true }))
    try {
      const { data, error } = await supabase.functions.invoke('knowledge-retry', {
        body: { sourceId: source.id },
      })

      if (error || (data && typeof data === 'object' && 'error' in data)) {
        const msg = await extractEdgeFunctionError(
          error,
          data,
          'Failed to retry ingestion.',
        )
        setFeedback({ type: 'error', text: msg })
        return
      }
      setFeedback({ type: 'success', text: `Re-queued "${source.title}".` })
      await loadData(true)
    } finally {
      setRetryingIds((prev) => {
        const next = { ...prev }
        delete next[source.id]
        return next
      })
    }
  }

  const handleDelete = async (source: KnowledgeSource) => {
    if (!supabase || !workspaceId) return
    if (!window.confirm(`Remove "${source.title}" and all its indexed vector chunks?`)) return

    if (source.storage_path) {
      await supabase.storage.from('knowledge-files').remove([source.storage_path])
    }

    const { error } = await supabase
      .from('knowledge_sources')
      .delete()
      .eq('id', source.id)
      .eq('workspace_id', workspaceId)

    if (error) {
      setFeedback({ type: 'error', text: error.message })
      return
    }
    setFeedback({ type: 'success', text: `Removed "${source.title}".` })
    await loadData(true)
  }

  const handleRetrieveTest = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase || !retrieveBotId || query.trim().length < 2) return
    setRetrieving(true)
    setRetrievalError(null)
    setRetrievedChunks([])

    const { data, error } = await supabase.functions.invoke('knowledge-retrieve', {
      body: {
        chatbotId: retrieveBotId,
        query: query.trim(),
        matchCount,
        matchThreshold,
      },
    })

    setRetrieving(false)

    if (error || (data && typeof data === 'object' && 'error' in data)) {
      const msg = await extractEdgeFunctionError(error, data, 'Knowledge retrieval failed.')
      setRetrievalError(msg)
      return
    }

    const payload = data as {
      chunks?: RetrievedChunk[]
      model?: string
      dimensions?: number
    }
    setRetrievedChunks(payload.chunks ?? [])
    if (payload.model && payload.dimensions) {
      setRetrievalMeta({ model: payload.model, dimensions: payload.dimensions })
    }
  }

  const botNameById = Object.fromEntries(chatbots.map((b) => [b.id, b.name]))
  const visibleSources =
    selectedBotFilter === 'all'
      ? sources
      : sources.filter((s) => s.chatbot_id === selectedBotFilter)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Knowledge Base</h1>
          <p className="text-sm text-[#94A3B8]">
            Train chatbots in {workspace?.name ?? 'your workspace'} with documents, URLs, and Q&A
            pairs using Supabase native <code className="text-[#22D3EE]">gte-small</code> (384
            dims).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={section === 'sources' ? 'default' : 'secondary'}
            size="sm"
            onClick={() => setSection('sources')}
          >
            <Database className="h-4 w-4" /> Sources ({sources.length})
          </Button>
          <Button
            variant={section === 'retrieval' ? 'default' : 'secondary'}
            size="sm"
            onClick={() => setSection('retrieval')}
          >
            <Search className="h-4 w-4" /> Retrieval Test Lab
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border p-3 text-sm ${
            feedback.type === 'error'
              ? 'border-red-500/30 bg-red-500/10 text-red-300'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-[#94A3B8]">Loading knowledge base...</div>
      ) : chatbots.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Create a Chatbot First</CardTitle>
            <CardDescription>
              Knowledge sources belong to individual chatbots. Create a chatbot in My Chatbots to
              start adding knowledge.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : section === 'sources' ? (
        <div className="space-y-6">
          {/* Add Knowledge Source */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <CardTitle>Add Knowledge Source</CardTitle>
                  <CardDescription>
                    Sources are validated, extracted, chunked, and embedded asynchronously.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Label htmlFor="target-bot" className="text-xs text-[#94A3B8]">
                    Target Chatbot:
                  </Label>
                  <select
                    id="target-bot"
                    value={targetChatbotId}
                    onChange={(e) => setTargetChatbotId(e.target.value)}
                    className="h-9 rounded-lg border border-white/10 bg-[#080D18] px-3 text-sm text-[#F8FAFC]"
                  >
                    {chatbots.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2 border-b border-white/[0.06] pb-3">
                {[
                  { id: 'url' as const, label: 'Website URL', icon: Globe },
                  { id: 'file' as const, label: 'Upload File', icon: Upload },
                  { id: 'text' as const, label: 'Plain Text', icon: FileText },
                  { id: 'qa' as const, label: 'Q&A Pair', icon: HelpCircle },
                ].map((tab) => (
                  <Button
                    key={tab.id}
                    type="button"
                    size="sm"
                    variant={inputTab === tab.id ? 'default' : 'ghost'}
                    onClick={() => setInputTab(tab.id)}
                  >
                    <tab.icon className="h-3.5 w-3.5" /> {tab.label}
                  </Button>
                ))}
              </div>

              {inputTab === 'url' && (
                <form onSubmit={handleAddUrl} className="grid gap-4 md:grid-cols-3">
                  <div className="md:col-span-2 space-y-2">
                    <Label htmlFor="kb-url">Website URL</Label>
                    <Input
                      id="kb-url"
                      type="url"
                      required
                      placeholder="https://docs.yourcompany.com/faq"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="kb-max-pages">Max Pages (1–5)</Label>
                    <Input
                      id="kb-max-pages"
                      type="number"
                      min={1}
                      max={5}
                      value={maxPages}
                      onChange={(e) => setMaxPages(Number(e.target.value))}
                    />
                  </div>
                  <div className="md:col-span-2 space-y-2">
                    <Label htmlFor="kb-url-title">Label (optional)</Label>
                    <Input
                      id="kb-url-title"
                      placeholder="Company Help Center"
                      value={urlTitle}
                      onChange={(e) => setUrlTitle(e.target.value)}
                    />
                  </div>
                  <div className="flex items-end">
                    <Button type="submit" className="w-full" disabled={submitting}>
                      {submitting ? 'Queueing...' : 'Crawl & Index URL'}
                    </Button>
                  </div>
                </form>
              )}

              {inputTab === 'file' && (
                <div className="space-y-3">
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#080D18] p-8 text-center hover:border-[#7C5CFC]/50">
                    <Upload className="h-8 w-8 text-[#7C5CFC]" />
                    <span className="mt-3 text-sm font-medium">
                      {uploadStage === 'uploading' &&
                        `Uploading "${uploadingFileName}" to Storage...`}
                      {uploadStage === 'uploaded' &&
                        `Uploaded "${uploadingFileName}". Preparing queue...`}
                      {uploadStage === 'queueing' &&
                        `Queueing "${uploadingFileName}" for extraction...`}
                      {uploadStage === 'idle' &&
                        (submitting ? 'Processing...' : 'Click to upload a knowledge file')}
                    </span>
                    <span className="mt-1 text-xs text-[#94A3B8]">
                      Supported: PDF, DOCX, TXT, Markdown (.md), CSV • Max 10 MB
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.docx,.txt,.md,.markdown,.csv"
                      className="hidden"
                      onChange={handleFileUpload}
                      disabled={submitting}
                    />
                  </label>
                </div>
              )}

              {inputTab === 'text' && (
                <form onSubmit={handleAddText} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="kb-text-title">Entry Title</Label>
                    <Input
                      id="kb-text-title"
                      required
                      maxLength={200}
                      placeholder="e.g. Refund & Cancellation Policy"
                      value={textTitle}
                      onChange={(e) => setTextTitle(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="kb-text-body">Knowledge Content</Label>
                    <Textarea
                      id="kb-text-body"
                      required
                      rows={5}
                      placeholder="Paste detailed product or policy information..."
                      value={textBody}
                      onChange={(e) => setTextBody(e.target.value)}
                    />
                  </div>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? 'Queueing...' : 'Save & Index Text'}
                  </Button>
                </form>
              )}

              {inputTab === 'qa' && (
                <form onSubmit={handleAddQa} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="kb-qa-q">Question</Label>
                    <Input
                      id="kb-qa-q"
                      required
                      placeholder="e.g. What are your customer support hours?"
                      value={qaQuestion}
                      onChange={(e) => setQaQuestion(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="kb-qa-a">Answer</Label>
                    <Textarea
                      id="kb-qa-a"
                      required
                      rows={4}
                      placeholder="Our support team is available Monday–Friday, 9 AM to 6 PM EST."
                      value={qaAnswer}
                      onChange={(e) => setQaAnswer(e.target.value)}
                    />
                  </div>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? 'Queueing...' : 'Save & Index Q&A'}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>

          {/* Sources Filter & List */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>Indexed & Queued Sources</CardTitle>
                  <CardDescription>
                    Inspect ingestion status, chunk counts, metadata, and error logs.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Filter by chatbot"
                    value={selectedBotFilter}
                    onChange={(e) => {
                      const val = e.target.value
                      setSelectedBotFilter(val)
                      setSearchParams(val === 'all' ? {} : { chatbotId: val })
                    }}
                    className="h-9 rounded-lg border border-white/10 bg-[#080D18] px-3 text-sm text-[#F8FAFC]"
                  >
                    <option value="all">All Chatbots ({sources.length})</option>
                    {chatbots.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => loadData(true)}
                    disabled={refreshing}
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                    Refresh
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {visibleSources.length === 0 ? (
                <div className="rounded-lg border border-dashed border-white/10 p-10 text-center">
                  <Database className="mx-auto h-9 w-9 text-[#94A3B8]/60" />
                  <p className="mt-3 text-sm font-medium">No knowledge sources yet</p>
                  <p className="mt-1 text-xs text-[#94A3B8]">
                    Add a website URL, upload a document, or enter manual Q&A above.
                  </p>
                </div>
              ) : (
                visibleSources.map((src) => {
                  const latestJob = jobsBySource[src.id]
                  const statusMeta = getSourceStatusDisplay(src, latestJob)
                  const expanded = expandedSourceId === src.id
                  const isBusyRetrying = Boolean(retryingIds[src.id])
                  const pageCount =
                    typeof src.metadata?.pageCount === 'number' ? src.metadata.pageCount : null
                  const skippedLinksCount =
                    typeof src.metadata?.skippedLinksCount === 'number'
                      ? src.metadata.skippedLinksCount
                      : 0
                  const transientRetryErr =
                    statusMeta.isRetrying && latestJob?.last_error ? latestJob.last_error : null
                  return (
                    <div
                      key={src.id}
                      className="rounded-xl border border-white/[0.08] bg-[#080D18] p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-sm text-[#F8FAFC] truncate">
                              {src.title}
                            </span>
                            <Badge variant="muted" className="uppercase text-[10px]">
                              {src.source_type}
                            </Badge>
                            <Badge variant={statusMeta.variant} className="gap-1">
                              {statusMeta.isSpinning && (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              )}
                              {src.status === 'pending' && !statusMeta.isRetrying && (
                                <Clock className="h-3 w-3" />
                              )}
                              {src.status === 'indexed' && <CheckCircle2 className="h-3 w-3" />}
                              {src.status === 'failed' && <AlertCircle className="h-3 w-3" />}
                              {statusMeta.label}
                            </Badge>
                          </div>
                          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#94A3B8]">
                            <span>Chatbot: {botNameById[src.chatbot_id] ?? src.chatbot_id}</span>
                            <span>Chunks: {src.chunk_count}</span>
                            {pageCount !== null && (
                              <span>
                                Pages crawled: {pageCount}
                                {skippedLinksCount > 0 ? ` (${skippedLinksCount} skipped)` : ''}
                              </span>
                            )}
                            <span>Added: {new Date(src.created_at).toLocaleString()}</span>
                            {src.last_processed_at && (
                              <span>
                                Processed: {new Date(src.last_processed_at).toLocaleString()}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setExpandedSourceId(expanded ? null : src.id)}
                          >
                            {expanded ? 'Hide Details' : 'Details'}
                          </Button>
                          {(src.status === 'failed' ||
                            src.status === 'indexed' ||
                            ((src.status === 'pending' || src.status === 'processing') &&
                              pollTickMs - new Date(src.updated_at).getTime() > 20_000)) && (
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={isBusyRetrying}
                              onClick={() => handleRetry(src)}
                            >
                              <RefreshCw
                                className={`h-3.5 w-3.5 ${isBusyRetrying ? 'animate-spin' : ''}`}
                              />{' '}
                              {isBusyRetrying
                                ? 'Queueing...'
                                : src.status === 'failed'
                                  ? 'Retry'
                                  : src.status === 'indexed'
                                    ? 'Re-index'
                                    : 'Resume'}
                            </Button>
                          )}
                          <Button
                            size="icon"
                            variant="ghost"
                            className="hover:text-red-400"
                            onClick={() => handleDelete(src)}
                            aria-label={`Delete ${src.title}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>

                      {transientRetryErr && latestJob && (
                        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                          Temporary worker error (attempt {latestJob.attempts}/{latestJob.max_attempts}):{' '}
                          {transientRetryErr} — Next retry scheduled for{' '}
                          {new Date(latestJob.next_run_at).toLocaleTimeString()}
                        </div>
                      )}

                      {src.error_message && (
                        <div
                          className={`rounded-lg border px-3 py-2 text-xs ${
                            src.status === 'indexed'
                              ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                              : 'border-red-500/30 bg-red-500/10 text-red-300'
                          }`}
                        >
                          {src.status === 'indexed' ? 'Notice: ' : 'Error: '}
                          {src.error_message}
                        </div>
                      )}

                      {expanded && (
                        <div className="rounded-lg border border-white/[0.06] bg-[#111827] p-3 text-xs text-[#94A3B8] space-y-1">
                          {src.source_url && (
                            <div>
                              URL: <span className="text-[#22D3EE]">{src.source_url}</span>
                            </div>
                          )}
                          {src.storage_path && (
                            <div>
                              Storage Path: <code>{src.storage_path}</code>
                            </div>
                          )}
                          {src.content_hash && (
                            <div>
                              SHA-256: <code className="text-[11px]">{src.content_hash}</code>
                            </div>
                          )}
                          <div>
                            Metadata:{' '}
                            <code className="text-[11px]">{JSON.stringify(src.metadata)}</code>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        /* Retrieval Test Lab */
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#22D3EE]" /> Vector Retrieval Test Lab
            </CardTitle>
            <CardDescription>
              Test semantic retrieval against a chatbot&apos;s indexed pgvector chunks (without
              running chat inference).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <form onSubmit={handleRetrieveTest} className="grid gap-4 md:grid-cols-4">
              <div className="space-y-2">
                <Label htmlFor="ret-bot">Chatbot</Label>
                <select
                  id="ret-bot"
                  value={retrieveBotId}
                  onChange={(e) => setRetrieveBotId(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-white/10 bg-[#080D18] px-3 text-sm text-[#F8FAFC]"
                >
                  {chatbots.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2 space-y-2">
                <Label htmlFor="ret-query">Test Query</Label>
                <Input
                  id="ret-query"
                  required
                  minLength={2}
                  placeholder="Ask a question to inspect matching chunks..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2">
                  <Label htmlFor="ret-k">Top K</Label>
                  <Input
                    id="ret-k"
                    type="number"
                    min={1}
                    max={20}
                    value={matchCount}
                    onChange={(e) => setMatchCount(Number(e.target.value))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ret-th">Min Sim</Label>
                  <Input
                    id="ret-th"
                    type="number"
                    step="0.01"
                    min={0}
                    max={0.95}
                    value={matchThreshold}
                    onChange={(e) => setMatchThreshold(Number(e.target.value))}
                  />
                </div>
              </div>
              <div className="md:col-span-4">
                <Button type="submit" disabled={retrieving}>
                  <Search className="h-4 w-4" />
                  {retrieving ? 'Searching pgvector...' : 'Run Retrieval Test'}
                </Button>
              </div>
            </form>

            {retrievalError && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
                {retrievalError}
              </div>
            )}

            {retrievalMeta && (
              <div className="text-xs text-[#94A3B8]">
                Embedding model: <code className="text-[#22D3EE]">{retrievalMeta.model}</code> (
                {retrievalMeta.dimensions} dims) • Returned {retrievedChunks.length} chunk(s)
              </div>
            )}

            {retrievedChunks.length > 0 && (
              <div className="space-y-3">
                {retrievedChunks.map((chunk) => (
                  <div
                    key={chunk.chunk_id}
                    className="rounded-xl border border-white/[0.08] bg-[#080D18] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-medium">
                        <span>{chunk.source_title}</span>
                        <Badge variant="muted" className="uppercase text-[10px]">
                          {chunk.source_type}
                        </Badge>
                        {chunk.source_url && (
                          <span className="text-[#22D3EE] truncate max-w-[260px]">
                            {chunk.source_url}
                          </span>
                        )}
                      </div>
                      <Badge variant="secondary">
                        Similarity: {(chunk.similarity * 100).toFixed(1)}%
                      </Badge>
                    </div>
                    <p className="text-sm leading-relaxed text-[#F8FAFC] whitespace-pre-wrap">
                      {chunk.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
