import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  Plus,
  Rocket,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { supabase } from '@/lib/supabase'
import type { Chatbot } from '@/types/database'
import type { ChatbotDraftConfig } from '@/types/studio'

interface DomainRow {
  id: string
  domain: string
  created_at: string
}

interface StudioDeployTabProps {
  workspaceId: string
  chatbot: Chatbot
  draftConfig: ChatbotDraftConfig
  publishedConfig: ChatbotDraftConfig | null
  hasUnsavedDraft: boolean
  onRefresh: () => Promise<void>
}

function normalizeDomainInput(raw: string): string {
  const trimmed = raw.trim().toLowerCase()
  if (!trimmed) return ''
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    return new URL(withProto).host.toLowerCase()
  } catch {
    return trimmed
      .replace(/^https?:\/\//i, '')
      .split('/')[0]
      .split('?')[0]
      .trim()
      .toLowerCase()
  }
}

export function StudioDeployTab({
  workspaceId,
  chatbot,
  draftConfig,
  publishedConfig,
  hasUnsavedDraft,
  onRefresh,
}: StudioDeployTabProps) {
  const [domains, setDomains] = useState<DomainRow[]>([])
  const [newDomain, setNewDomain] = useState('')
  const [loadingDomains, setLoadingDomains] = useState(true)
  const [busyPublish, setBusyPublish] = useState(false)
  const [busyDomain, setBusyDomain] = useState(false)
  const [copied, setCopied] = useState(false)
  const [eventCounts, setEventCounts] = useState<{ loaded: number; opened: number; completed: number }>({
    loaded: 0,
    opened: 0,
    completed: 0,
  })
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const loadDeployState = useCallback(async () => {
    if (!supabase) return
    setLoadingDomains(true)
    const [domRes, evRes] = await Promise.all([
      supabase
        .from('chatbot_domains')
        .select('id, domain, created_at')
        .eq('chatbot_id', chatbot.id)
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: true }),
      supabase
        .from('widget_events')
        .select('event_type')
        .eq('chatbot_id', chatbot.id)
        .eq('workspace_id', workspaceId)
        .limit(500),
    ])

    if (!domRes.error && domRes.data) {
      setDomains(domRes.data as DomainRow[])
    }
    if (!evRes.error && evRes.data) {
      const rows = evRes.data as Array<{ event_type: string }>
      setEventCounts({
        loaded: rows.filter((r) => r.event_type === 'widget_loaded').length,
        opened: rows.filter((r) => r.event_type === 'chat_opened').length,
        completed: rows.filter((r) => r.event_type === 'conversation_completed').length,
      })
    }
    setLoadingDomains(false)
  }, [chatbot.id, workspaceId])

  useEffect(() => {
    Promise.resolve().then(() => loadDeployState())
  }, [loadDeployState])

  const isPublished = chatbot.status === 'published'
  const hasPendingSnapshotUpdates =
    isPublished &&
    Boolean(publishedConfig) &&
    (JSON.stringify(draftConfig.behaviour) !== JSON.stringify(publishedConfig?.behaviour) ||
      JSON.stringify(draftConfig.appearance) !== JSON.stringify(publishedConfig?.appearance) ||
      JSON.stringify(draftConfig.ai) !== JSON.stringify(publishedConfig?.ai))

  const snippetOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://YOUR-DOMAIN'
  const embedSnippet = `<script\n  src="${snippetOrigin}/widget.js"\n  data-chatbot-id="${chatbot.public_id}"\n  defer>\n</script>`

  const handlePublish = async () => {
    if (!supabase) return
    if (hasUnsavedDraft) {
      setFeedback({
        type: 'error',
        text: 'Save your pending Studio changes first before publishing.',
      })
      return
    }
    setBusyPublish(true)
    setFeedback(null)
    const { error } = await supabase.rpc('publish_chatbot', { p_chatbot_id: chatbot.id })
    setBusyPublish(false)

    if (error) {
      setFeedback({ type: 'error', text: error.message })
      return
    }
    setFeedback({
      type: 'success',
      text: 'Chatbot published! The live widget now serves this updated snapshot.',
    })
    await onRefresh()
  }

  const handleUnpublish = async () => {
    if (!supabase) return
    if (
      !window.confirm(
        'Unpublish this chatbot? Embedded widgets on external websites will stop answering immediately.',
      )
    ) {
      return
    }
    setBusyPublish(true)
    setFeedback(null)
    const { error } = await supabase.rpc('unpublish_chatbot', { p_chatbot_id: chatbot.id })
    setBusyPublish(false)

    if (error) {
      setFeedback({ type: 'error', text: error.message })
      return
    }
    setFeedback({ type: 'success', text: 'Chatbot unpublished and reverted to draft status.' })
    await onRefresh()
  }

  const addDomainValue = async (raw: string) => {
    if (!supabase) return
    const normalized = normalizeDomainInput(raw)
    if (!normalized || normalized.length < 3 || normalized.includes('/')) {
      setFeedback({
        type: 'error',
        text: 'Enter a valid domain (e.g. portal.wmmsols.com or localhost:5173).',
      })
      return
    }
    setBusyDomain(true)
    setFeedback(null)
    const { error } = await supabase.from('chatbot_domains').insert({
      chatbot_id: chatbot.id,
      workspace_id: workspaceId,
      domain: normalized,
    })
    setBusyDomain(false)
    if (error) {
      setFeedback({ type: 'error', text: error.message })
      return
    }
    setNewDomain('')
    setFeedback({ type: 'success', text: `Added "${normalized}" to allowed domains.` })
    await loadDeployState()
  }

  const handleAddDomain = async (e: FormEvent) => {
    e.preventDefault()
    await addDomainValue(newDomain)
  }

  const handleRemoveDomain = async (row: DomainRow) => {
    if (!supabase) return
    const { error } = await supabase
      .from('chatbot_domains')
      .delete()
      .eq('id', row.id)
      .eq('workspace_id', workspaceId)

    if (error) {
      setFeedback({ type: 'error', text: error.message })
      return
    }
    await loadDeployState()
  }

  const handleCopy = async () => {
    await navigator.clipboard.writeText(embedSnippet)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-6">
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

      {/* Publication Status Card */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <CardTitle className="flex items-center gap-2">
                  <Rocket className="h-4 w-4 text-[#7C5CFC]" /> Publication Status
                </CardTitle>
                <Badge variant={isPublished ? 'success' : 'muted'}>
                  {isPublished ? 'Published' : 'Draft (Not Public)'}
                </Badge>
              </div>
              <CardDescription className="mt-1">
                {isPublished && chatbot.published_at
                  ? `Live snapshot published on ${new Date(chatbot.published_at).toLocaleString()}.`
                  : 'Publish your chatbot to enable the embeddable widget and public chat endpoints.'}
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isPublished && (
                <Button variant="destructive" size="sm" onClick={handleUnpublish} disabled={busyPublish}>
                  Unpublish
                </Button>
              )}
              <Button size="sm" onClick={handlePublish} disabled={busyPublish}>
                {busyPublish
                  ? 'Updating...'
                  : isPublished
                    ? 'Republish Updates'
                    : 'Publish Chatbot'}
              </Button>
            </div>
          </div>
        </CardHeader>
        {(hasUnsavedDraft || hasPendingSnapshotUpdates) && (
          <CardContent>
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                {hasUnsavedDraft
                  ? 'You have unsaved Studio edits. Save Configuration before publishing.'
                  : 'Your saved draft differs from the live published snapshot. Click "Republish Updates" to push changes to external websites.'}
              </span>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Allowed Domains */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#22D3EE]" /> Allowed Website Domains
              </CardTitle>
              <CardDescription>
                Public widget requests are validated server-side against this allowlist (supports
                exact hosts like <code>portal.wmmsols.com</code> or wildcards like{' '}
                <code>*.wmmsols.com</code>).
              </CardDescription>
            </div>
            {typeof window !== 'undefined' && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={busyDomain}
                onClick={() => addDomainValue(window.location.host)}
              >
                <Plus className="h-3.5 w-3.5" /> Add {window.location.host}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleAddDomain} className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[220px] space-y-2">
              <Label htmlFor="deploy-domain">Website Domain</Label>
              <Input
                id="deploy-domain"
                placeholder="e.g. portal.wmmsols.com"
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={busyDomain}>
              <Plus className="h-4 w-4" /> Add Domain
            </Button>
          </form>

          {loadingDomains ? (
            <p className="text-xs text-[#94A3B8]">Loading domains...</p>
          ) : domains.length === 0 ? (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">
              No allowed domains configured yet. Add at least one domain (e.g.,{' '}
              <code>portal.wmmsols.com</code> or <code>localhost:5173</code>) before embedding.
            </div>
          ) : (
            <div className="space-y-2">
              {domains.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#080D18] px-3.5 py-2 text-sm"
                >
                  <span className="flex items-center gap-2 font-mono text-xs text-[#F8FAFC]">
                    <Globe className="h-3.5 w-3.5 text-[#22D3EE]" />
                    {d.domain}
                  </span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="hover:text-red-400"
                    onClick={() => handleRemoveDomain(d)}
                    aria-label={`Remove ${d.domain}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2-Line Embed Snippet & Instructions */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Code2 className="h-4 w-4 text-[#7C5CFC]" /> Website Installation Snippet
              </CardTitle>
              <CardDescription>
                Paste this before the closing <code>&lt;/body&gt;</code> tag on any allowed website.
                No API keys or Supabase credentials are ever exposed.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {isPublished && (
                <a
                  href={`/widget-test.html?chatbotId=${encodeURIComponent(chatbot.public_id)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button size="sm" variant="secondary">
                    Test External Page <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </a>
              )}
              <Button size="sm" onClick={handleCopy}>
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy Snippet'}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {!isPublished && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                This chatbot is currently in <strong>Draft</strong> status. Click{' '}
                <strong>Publish Chatbot</strong> above so this snippet loads on external websites.
              </span>
            </div>
          )}
          <pre className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#080D18] p-4 font-mono text-xs text-[#22D3EE]">
            {embedSnippet}
          </pre>

          <div className="grid gap-4 md:grid-cols-3 text-xs">
            <div className="rounded-lg border border-white/[0.06] bg-[#080D18] p-3">
              <div className="text-[#94A3B8]">Widget Loads</div>
              <div className="mt-1 text-lg font-bold text-[#F8FAFC]">{eventCounts.loaded}</div>
            </div>
            <div className="rounded-lg border border-white/[0.06] bg-[#080D18] p-3">
              <div className="text-[#94A3B8]">Chats Opened</div>
              <div className="mt-1 text-lg font-bold text-[#F8FAFC]">{eventCounts.opened}</div>
            </div>
            <div className="rounded-lg border border-white/[0.06] bg-[#080D18] p-3">
              <div className="text-[#94A3B8]">Completed Replies</div>
              <div className="mt-1 text-lg font-bold text-[#F8FAFC]">{eventCounts.completed}</div>
            </div>
          </div>

          <div className="rounded-lg border border-white/[0.06] bg-[#080D18] p-4 text-xs text-[#94A3B8] space-y-1.5">
            <div className="font-semibold text-[#F8FAFC]">Troubleshooting Checklist</div>
            <p>1. Ensure the chatbot status is <strong>Published</strong> above.</p>
            <p>
              2. Confirm the exact host domain (e.g. <code>portal.wmmsols.com</code> or{' '}
              <code>localhost:5173</code>) is listed in <strong>Allowed Website Domains</strong>.
            </p>
            <p>
              3. If you edited Behaviour or Appearance, click <strong>Republish Updates</strong> to
              refresh the live snapshot.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
