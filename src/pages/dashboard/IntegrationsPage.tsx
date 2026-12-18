import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Code2, Copy, ExternalLink, Globe, Plug, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import type { Chatbot } from '@/types/database'

interface ChatbotIntegrationSummary {
  bot: Chatbot
  domains: string[]
}

export function IntegrationsPage() {
  const { workspace } = useAuth()
  const [items, setItems] = useState<ChatbotIntegrationSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  useEffect(() => {
    if (!supabase || !workspace) return
    const client = supabase
    let active = true

    Promise.resolve().then(async () => {
      if (!active) return
      setLoading(true)
      const [botsRes, domRes] = await Promise.all([
        client
          .from('chatbots')
          .select('*')
          .eq('workspace_id', workspace.id)
          .order('updated_at', { ascending: false }),
        client
          .from('chatbot_domains')
          .select('chatbot_id, domain')
          .eq('workspace_id', workspace.id),
      ])
      if (!active) return
      const domMap = new Map<string, string[]>()
      for (const row of (domRes.data ?? []) as Array<{ chatbot_id: string; domain: string }>) {
        const list = domMap.get(row.chatbot_id) ?? []
        list.push(row.domain)
        domMap.set(row.chatbot_id, list)
      }
      const combined = ((botsRes.data ?? []) as Chatbot[]).map((bot) => ({
        bot,
        domains: domMap.get(bot.id) ?? [],
      }))
      setItems(combined)
      setLoading(false)
    })

    return () => {
      active = false
    }
  }, [workspace])

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://YOUR-DEVANS-IQ-DOMAIN'

  const copySnippet = async (bot: Chatbot) => {
    const snippet = `<script\n  src="${origin}/widget.js"\n  data-chatbot-id="${bot.public_id}"\n  defer>\n</script>`
    await navigator.clipboard.writeText(snippet)
    setCopiedId(bot.id)
    setTimeout(() => setCopiedId((prev) => (prev === bot.id ? null : prev)), 2000)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Integrations & Deployment Hub</h1>
          <p className="text-sm text-[#94A3B8]">
            Website widget snippets and domain allowlists across {workspace?.name ?? 'your workspace'}.
          </p>
        </div>
        <Link to="/dashboard/chatbots">
          <Button size="sm" variant="secondary">
            Manage Chatbots
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Code2 className="h-4 w-4 text-[#7C5CFC]" /> Website Widget Embeds
          </CardTitle>
          <CardDescription>
            Each published chatbot serves over Shadow DOM via <code>/widget.js</code> with server-enforced domain allowlists.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-[#94A3B8]">Loading workspace deployments...</p>
          ) : items.length === 0 ? (
            <div className="rounded-lg border border-dashed border-white/10 p-8 text-center">
              <Plug className="mx-auto h-8 w-8 text-[#94A3B8]/60" />
              <p className="mt-3 text-sm font-medium">No chatbots to integrate yet</p>
              <p className="mt-1 text-xs text-[#94A3B8]">
                Create a chatbot and configure its allowed domains to generate an embed snippet.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map(({ bot, domains }) => {
                const isPublished = bot.status === 'published'
                return (
                  <div
                    key={bot.id}
                    className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-[#080D18] p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-medium text-sm text-[#F8FAFC]">{bot.name}</span>
                        <Badge variant={isPublished ? 'success' : 'secondary'}>
                          {isPublished ? 'Published' : 'Draft'}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#94A3B8]">
                        <span className="font-mono text-[#22D3EE]">{bot.public_id}</span>
                        <span className="flex items-center gap-1">
                          <Globe className="h-3.5 w-3.5" />
                          {domains.length > 0 ? domains.join(', ') : 'No domains allowlisted'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button size="sm" variant="secondary" onClick={() => copySnippet(bot)}>
                        {copiedId === bot.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedId === bot.id ? 'Copied' : 'Copy Snippet'}
                      </Button>
                      <Link to={`/dashboard/chatbots/${bot.id}`}>
                        <Button size="sm" variant="outline">
                          Deploy Studio <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#22D3EE]" /> Planned External Connectors (V2 Roadmap)
          </CardTitle>
          <CardDescription>
            Additional messaging and automation integrations are planned after core launch.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3 text-xs text-[#94A3B8]">
          {[
            { name: 'Outgoing Webhooks', desc: 'Conversation events & lead capture payloads' },
            { name: 'CRM & Ticketing Sync', desc: 'Handoff transcripts to external support desks' },
            { name: 'Slack & Teams Alerts', desc: 'Real-time workspace notifications' },
          ].map((c) => (
            <div key={c.name} className="rounded-lg border border-white/[0.06] bg-[#080D18] p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[#F8FAFC]">{c.name}</span>
                <Badge variant="secondary">Planned V2</Badge>
              </div>
              <p className="mt-1.5">{c.desc}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
