import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, Bot, Globe, MessageSquare, Plus } from 'lucide-react'
import { OnboardingCard } from '@/components/OnboardingCard'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'

export function OverviewPage() {
  const { workspace } = useAuth()
  const [counts, setCounts] = useState({
    total: 0,
    published: 0,
    conversations: 0,
    messages: 0,
  })
  const [loading, setLoading] = useState(Boolean(supabase && workspace))

  useEffect(() => {
    if (!supabase || !workspace) {
      return
    }
    let active = true
    Promise.all([
      supabase.from('chatbots').select('status').eq('workspace_id', workspace.id),
      supabase
        .from('conversations')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', workspace.id),
      supabase.from('chatbot_usage').select('messages_count').eq('workspace_id', workspace.id),
    ]).then(([botsRes, convRes, usageRes]) => {
      if (!active) return
      const botRows = botsRes.data ?? []
      const usageRows = (usageRes.data ?? []) as Array<{ messages_count: number }>
      const totalMsgs = usageRows.reduce((acc, r) => acc + (r.messages_count ?? 0), 0)
      setCounts({
        total: botRows.length,
        published: botRows.filter((c) => c.status === 'published').length,
        conversations: convRes.count ?? 0,
        messages: totalMsgs,
      })
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [workspace])

  const stats = [
    { label: 'Total Chatbots', value: loading ? '—' : counts.total, icon: Bot },
    { label: 'Published Chatbots', value: loading ? '—' : counts.published, icon: Globe },
    {
      label: 'Total Conversations',
      value: loading ? '—' : counts.conversations,
      icon: MessageSquare,
    },
    { label: 'Total Messages', value: loading ? '—' : counts.messages, icon: Activity },
  ]

  return (
    <div className="space-y-6">
      <OnboardingCard />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
          <p className="text-sm text-[#94A3B8]">
            Workspace summary for {workspace?.name ?? 'your workspace'}
          </p>
        </div>
        <Link to="/dashboard/chatbots">
          <Button>
            <Plus className="h-4 w-4" /> Create Chatbot
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardDescription>{s.label}</CardDescription>
              <s.icon className="h-4 w-4 text-[#7C5CFC]" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{s.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Conversations</CardTitle>
            <CardDescription>Studio AI tests and visitor chats</CardDescription>
          </CardHeader>
          <CardContent>
            {counts.conversations === 0 ? (
              <div className="rounded-lg border border-dashed border-white/10 p-8 text-center">
                <MessageSquare className="mx-auto h-8 w-8 text-[#94A3B8]/60" />
                <p className="mt-3 text-sm font-medium">No conversations yet</p>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  Test your chatbot in Studio → Preview (Live Groq AI) to see conversations appear.
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#080D18] p-4">
                <span className="text-sm text-[#94A3B8]">
                  {counts.conversations} conversation(s) recorded
                </span>
                <Link to="/dashboard/conversations">
                  <Button size="sm" variant="secondary">
                    View Threads
                  </Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quick Links</CardTitle>
            <CardDescription>Manage chatbots, knowledge, and team access</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-[#94A3B8]">
            <p>
              Configure AI behaviour and Groq models inside{' '}
              <Link to="/dashboard/chatbots" className="text-[#22D3EE] hover:underline">
                My Chatbots
              </Link>
              .
            </p>
            <p>
              Train documents and test vector retrieval in{' '}
              <Link to="/dashboard/knowledge" className="text-[#22D3EE] hover:underline">
                Knowledge Base
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
