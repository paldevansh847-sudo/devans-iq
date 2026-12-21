import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bot,
  Database,
  Globe,
  MessageSquare,
  Plug,
  Plus,
  Sliders,
} from 'lucide-react'
import { OnboardingCard } from '@/components/OnboardingCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'

interface RecentConversationPreview {
  id: string
  chatbotId: string
  source: 'studio_preview' | 'widget'
  visitorId: string | null
  updatedAt: string
  firstPrompt: string | null
  messageCount: number
}

function Sparkline({ path, stroke }: { path: string; stroke: string }) {
  return (
    <svg
      viewBox="0 0 80 28"
      fill="none"
      className="h-7 w-20 shrink-0 opacity-75"
      aria-hidden="true"
    >
      <path
        d={path}
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function OverviewPage() {
  const { workspace } = useAuth()
  const [counts, setCounts] = useState({
    total: 0,
    published: 0,
    conversations: 0,
    messages: 0,
  })
  const [recentThreads, setRecentThreads] = useState<RecentConversationPreview[]>([])
  const [botNames, setBotNames] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(Boolean(supabase && workspace))

  useEffect(() => {
    if (!supabase || !workspace) {
      return
    }
    let active = true
    Promise.all([
      supabase.from('chatbots').select('id, name, status').eq('workspace_id', workspace.id),
      supabase
        .from('conversations')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', workspace.id),
      supabase.from('chatbot_usage').select('messages_count').eq('workspace_id', workspace.id),
      supabase
        .from('conversations')
        .select('id, chatbot_id, source, visitor_id, updated_at')
        .eq('workspace_id', workspace.id)
        .order('updated_at', { ascending: false })
        .limit(4),
    ]).then(async ([botsRes, convRes, usageRes, recentRes]) => {
      if (!active) return
      const botRows = (botsRes.data ?? []) as Array<{ id: string; name: string; status: string }>
      const usageRows = (usageRes.data ?? []) as Array<{ messages_count: number }>
      const totalMsgs = usageRows.reduce((acc, r) => acc + (r.messages_count ?? 0), 0)
      const nameMap = Object.fromEntries(botRows.map((b) => [b.id, b.name]))

      setBotNames(nameMap)
      setCounts({
        total: botRows.length,
        published: botRows.filter((c) => c.status === 'published').length,
        conversations: convRes.count ?? 0,
        messages: totalMsgs,
      })

      const recentRows = (recentRes.data ?? []) as Array<{
        id: string
        chatbot_id: string
        source: 'studio_preview' | 'widget'
        visitor_id: string | null
        updated_at: string
      }>

      if (recentRows.length > 0 && supabase) {
        const convIds = recentRows.map((r) => r.id)
        const { data: msgData } = await supabase
          .from('messages')
          .select('conversation_id, role, content, created_at')
          .in('conversation_id', convIds)
          .eq('workspace_id', workspace.id)
          .order('created_at', { ascending: true })

        if (!active) return
        const msgRows = (msgData ?? []) as Array<{
          conversation_id: string
          role: string
          content: string
        }>

        const countByConv = new Map<string, number>()
        const firstPromptByConv = new Map<string, string>()
        for (const m of msgRows) {
          countByConv.set(m.conversation_id, (countByConv.get(m.conversation_id) ?? 0) + 1)
          if (m.role === 'user' && !firstPromptByConv.has(m.conversation_id)) {
            firstPromptByConv.set(m.conversation_id, m.content)
          }
        }

        setRecentThreads(
          recentRows.map((r) => ({
            id: r.id,
            chatbotId: r.chatbot_id,
            source: r.source,
            visitorId: r.visitor_id,
            updatedAt: r.updated_at,
            firstPrompt: firstPromptByConv.get(r.id) ?? null,
            messageCount: countByConv.get(r.id) ?? 0,
          })),
        )
      } else {
        setRecentThreads([])
      }

      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [workspace])

  const livePct =
    counts.total > 0 ? Math.round((counts.published / counts.total) * 100) : 0
  const avgMsgsPerChat =
    counts.conversations > 0 ? (counts.messages / counts.conversations).toFixed(1) : '0.0'
  const draftCount = Math.max(0, counts.total - counts.published)

  const stats = [
    {
      label: 'Total Chatbots',
      value: loading ? '—' : counts.total,
      icon: Bot,
      to: '/dashboard/chatbots',
      context: loading
        ? 'Loading...'
        : counts.total === 0
          ? 'Ready to build'
          : `${draftCount} draft • ${counts.published} live`,
      sparkPath: 'M2 22 L18 18 L34 20 L50 11 L66 13 L78 5',
      sparkColor: '#6366F1',
    },
    {
      label: 'Published Chatbots',
      value: loading ? '—' : counts.published,
      icon: Globe,
      to: null,
      context: loading ? 'Loading...' : `${livePct}% live`,
      sparkPath: 'M2 23 L20 23 L36 16 L54 16 L68 8 L78 6',
      sparkColor: '#22D3EE',
    },
    {
      label: 'Total Conversations',
      value: loading ? '—' : counts.conversations,
      icon: MessageSquare,
      to: '/dashboard/conversations',
      context: loading
        ? 'Loading...'
        : counts.conversations > 0
          ? `Avg ${avgMsgsPerChat} msgs/chat`
          : 'Awaiting threads',
      sparkPath: 'M2 24 L16 19 L30 21 L46 13 L62 9 L78 4',
      sparkColor: '#7C3AED',
    },
    {
      label: 'Total Messages',
      value: loading ? '—' : counts.messages,
      icon: Activity,
      to: null,
      context: loading
        ? 'Loading...'
        : counts.messages > 0
          ? 'Groq SSE turns'
          : 'Zero usage yet',
      sparkPath: 'M2 21 L18 15 L34 17 L50 9 L64 11 L78 3',
      sparkColor: '#10B981',
    },
  ]

  const quickActions = [
    {
      title: 'Configure AI & Groq Models',
      description: 'Tune system prompts, temperature, and Groq LLM selection',
      to: '/dashboard/chatbots',
      icon: Sliders,
    },
    {
      title: 'Train Knowledge Base',
      description: 'Upload documents and test vector retrieval chunks',
      to: '/dashboard/knowledge',
      icon: Database,
    },
    {
      title: 'Deploy & Embed Widget',
      description: 'Copy script tag or configure allowed domains',
      to: '/dashboard/integrations',
      icon: Plug,
    },
  ]

  return (
    <div className="space-y-6">
      <OnboardingCard />

      {/* Main Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">Overview</h1>
          <p className="text-sm text-[#94A3B8]">
            Workspace summary for {workspace?.name ?? 'your workspace'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Badge
            variant="success"
            className="gap-1.5 border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            Groq Engine Ready
          </Badge>
          <Link to="/dashboard/chatbots">
            <Button className="bg-[#6366F1] text-white hover:bg-[#5558E6]">
              <Plus className="h-4 w-4" /> Create Chatbot
            </Button>
          </Link>
        </div>
      </div>

      {/* 4-Card SaaS KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => {
          const cardBody = (
            <Card className="group relative h-full overflow-hidden border-white/10 bg-[#11131C] transition-colors hover:border-indigo-500/40">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"
              />
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <CardDescription className="text-xs font-medium text-[#94A3B8]">
                  {s.label}
                </CardDescription>
                <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-[#6366F1]/25 bg-[#6366F1]/12 text-[#818CF8] shadow-[0_0_20px_rgba(99,102,241,0.22)]">
                  <s.icon className="h-4 w-4" />
                </div>
              </CardHeader>
              <CardContent className="flex items-end justify-between gap-2">
                <div className="space-y-1.5">
                  <div className="text-3xl font-bold tracking-tight tabular-nums text-[#F8FAFC]">
                    {s.value}
                  </div>
                  <div className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-[#CBD5E1]">
                    <span>{s.context}</span>
                    {s.to && (
                      <ArrowUpRight className="h-3 w-3 text-[#818CF8] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    )}
                  </div>
                </div>
                <Sparkline path={s.sparkPath} stroke={s.sparkColor} />
              </CardContent>
            </Card>
          )

          return s.to ? (
            <Link
              key={s.label}
              to={s.to}
              className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
            >
              {cardBody}
            </Link>
          ) : (
            <div key={s.label}>{cardBody}</div>
          )
        })}
      </div>

      {/* Main Content Split (~60% Activity / ~40% Quick Actions) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="border-white/10 bg-[#11131C] lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
            <div>
              <CardTitle>Recent Conversations</CardTitle>
              <CardDescription className="mt-1">
                Studio AI tests and live website visitor chats
              </CardDescription>
            </div>
            {counts.conversations > 0 && (
              <Link to="/dashboard/conversations">
                <Button size="sm" variant="secondary">
                  View Threads
                </Button>
              </Link>
            )}
          </CardHeader>
          <CardContent>
            {counts.conversations === 0 ? (
              <div className="rounded-xl border border-dashed border-white/10 bg-[#090A0F]/60 p-8 text-center">
                <MessageSquare className="mx-auto h-8 w-8 text-[#94A3B8]/60" />
                <p className="mt-3 text-sm font-medium text-[#F8FAFC]">No conversations yet</p>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  Test your chatbot in Studio → Preview (Live Groq AI) to see conversations appear.
                </p>
              </div>
            ) : recentThreads.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#090A0F] p-4">
                <div className="flex items-center gap-2.5 text-sm text-[#CBD5E1]">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                  <span>{counts.conversations} conversation(s) recorded in workspace</span>
                </div>
                <Link to="/dashboard/conversations">
                  <Button size="sm" variant="secondary">
                    Open Thread Inspector <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentThreads.map((thread) => (
                  <Link
                    key={thread.id}
                    to="/dashboard/conversations"
                    className="group flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#090A0F]/80 px-3.5 py-3 transition-colors hover:border-indigo-500/40 hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={thread.source === 'widget' ? 'secondary' : 'muted'}
                          className="text-[10px] uppercase"
                        >
                          {thread.source === 'widget' ? 'Visitor Widget' : 'Studio AI'}
                        </Badge>
                        <span className="text-xs font-medium text-[#CBD5E1] truncate">
                          {botNames[thread.chatbotId] ?? 'Chatbot'}
                        </span>
                        <span className="text-[11px] text-[#94A3B8]">
                          • {new Date(thread.updatedAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="truncate text-xs text-[#94A3B8]">
                        {thread.firstPrompt
                          ? thread.firstPrompt
                          : `Session ${thread.visitorId ?? thread.id.slice(0, 8)}`}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 text-xs text-[#94A3B8]">
                      <span className="rounded-md border border-white/[0.08] bg-[#11131C] px-2 py-0.5 tabular-nums text-[11px] text-[#CBD5E1]">
                        {thread.messageCount} {thread.messageCount === 1 ? 'msg' : 'msgs'}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#F8FAFC]" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-white/10 bg-[#11131C] lg:col-span-5">
          <CardHeader>
            <CardTitle>Quick Actions &amp; System Setup</CardTitle>
            <CardDescription>
              Configure AI models, knowledge bases, and widget deployment
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {quickActions.map((action) => (
              <Link
                key={action.title}
                to={action.to}
                className="group flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#090A0F]/80 p-3.5 transition-colors hover:border-indigo-500/40 hover:bg-white/[0.03]"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#6366F1]/25 bg-[#6366F1]/12 text-[#818CF8]">
                    <action.icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#F8FAFC] group-hover:text-white">
                      {action.title}
                    </div>
                    <p className="mt-0.5 text-xs text-[#94A3B8] leading-relaxed">
                      {action.description}
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#818CF8]" />
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
