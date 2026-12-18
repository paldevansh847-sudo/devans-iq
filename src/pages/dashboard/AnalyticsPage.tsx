import { useCallback, useEffect, useState } from 'react'
import { Activity, BarChart3, Bot, Globe, MessageSquare, RefreshCw, Zap } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import type { WorkspaceAnalyticsData } from '@/types/business'
import type { Chatbot } from '@/types/database'

export function AnalyticsPage() {
  const { workspace } = useAuth()
  const workspaceId = workspace?.id

  const [days, setDays] = useState<number>(30)
  const [chatbotId, setChatbotId] = useState<string>('all')
  const [chatbots, setChatbots] = useState<Array<Pick<Chatbot, 'id' | 'name'>>>([])
  const [analytics, setAnalytics] = useState<WorkspaceAnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadAnalytics = useCallback(async () => {
    if (!supabase || !workspaceId) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)

    const [botsRes, analyticsRes] = await Promise.all([
      supabase
        .from('chatbots')
        .select('id, name')
        .eq('workspace_id', workspaceId)
        .order('name', { ascending: true }),
      supabase.rpc('get_workspace_analytics', {
        p_workspace_id: workspaceId,
        p_days: days,
        p_chatbot_id: chatbotId === 'all' ? null : chatbotId,
      }),
    ])

    if (!botsRes.error && botsRes.data) {
      setChatbots(botsRes.data as Array<Pick<Chatbot, 'id' | 'name'>>)
    }

    if (analyticsRes.error) {
      setError(analyticsRes.error.message)
      setAnalytics(null)
    } else {
      setAnalytics(analyticsRes.data as WorkspaceAnalyticsData)
    }
    setLoading(false)
  }, [chatbotId, days, workspaceId])

  useEffect(() => {
    Promise.resolve().then(() => loadAnalytics())
  }, [loadAnalytics])

  const summary = analytics?.summary
  const daily = analytics?.daily ?? []
  const maxDailyMsgs = Math.max(1, ...daily.map((d) => d.messages))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Analytics & Usage</h1>
          <p className="text-sm text-[#94A3B8]">
            Actual conversation, message, and token metrics for {workspace?.name ?? 'your workspace'}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter analytics by chatbot"
            value={chatbotId}
            onChange={(e) => setChatbotId(e.target.value)}
            className="h-9 rounded-lg border border-white/10 bg-[#111827] px-3 text-sm text-[#F8FAFC]"
          >
            <option value="all">All Chatbots</option>
            {chatbots.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <div className="flex rounded-lg border border-white/10 bg-[#111827] p-0.5">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  days === d ? 'bg-[#7C5CFC] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>

          <Button size="sm" variant="secondary" onClick={loadAnalytics} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Chatbots (Published / Draft)</CardDescription>
            <Bot className="h-4 w-4 text-[#7C5CFC]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loading || !summary ? '—' : summary.total_chatbots}
            </div>
            {summary && (
              <div className="mt-1 text-xs text-[#94A3B8]">
                {summary.published_chatbots} published • {summary.unpublished_chatbots} draft
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Conversations ({days}d)</CardDescription>
            <MessageSquare className="h-4 w-4 text-[#22D3EE]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loading || !summary ? '—' : summary.total_conversations}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Messages ({days}d)</CardDescription>
            <Activity className="h-4 w-4 text-[#7C5CFC]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loading || !summary ? '—' : summary.total_messages}
            </div>
            {summary && (
              <div className="mt-1 text-xs text-[#94A3B8]">
                {summary.month_messages_quota_used} billed turns this month
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Tokens Consumed ({days}d)</CardDescription>
            <Zap className="h-4 w-4 text-[#22D3EE]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loading || !summary ? '—' : summary.total_tokens.toLocaleString()}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Daily Trend Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#7C5CFC]" /> Daily Message Volume ({days} Days)
          </CardTitle>
          <CardDescription>
            Each bar represents recorded user & assistant messages for that day.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-12 text-center text-sm text-[#94A3B8]">Loading trend data...</div>
          ) : daily.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#94A3B8]">
              Analytics data unavailable.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex h-44 items-end gap-1 rounded-lg border border-white/[0.06] bg-[#080D18] p-4">
                {daily.map((d) => {
                  const pct = d.messages === 0 ? 2 : Math.max(8, Math.round((d.messages / maxDailyMsgs) * 100))
                  return (
                    <div
                      key={d.day}
                      title={`${d.day}: ${d.messages} messages, ${d.conversations} conversations, ${d.tokens} tokens`}
                      className="group relative flex flex-1 flex-col items-center justify-end h-full"
                    >
                      <div
                        className={`w-full rounded-t transition-all ${
                          d.messages > 0
                            ? 'bg-gradient-to-t from-[#7C5CFC] to-[#22D3EE]'
                            : 'bg-white/10'
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                  )
                })}
              </div>
              <div className="flex justify-between text-[11px] text-[#94A3B8]">
                <span>{daily[0]?.day}</span>
                <span>{daily[Math.floor(daily.length / 2)]?.day}</span>
                <span>{daily[daily.length - 1]?.day}</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Per-Chatbot Breakdown */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Chatbot Breakdown</CardTitle>
            <CardDescription>Activity per chatbot in the selected window</CardDescription>
          </CardHeader>
          <CardContent>
            {(analytics?.per_chatbot?.length ?? 0) === 0 ? (
              <p className="text-sm text-[#94A3B8]">No chatbots found in this workspace.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-xs text-[#94A3B8]">
                      <th className="pb-2 font-medium">Chatbot</th>
                      <th className="pb-2 font-medium">Status</th>
                      <th className="pb-2 font-medium text-right">Convs</th>
                      <th className="pb-2 font-medium text-right">Messages</th>
                      <th className="pb-2 font-medium text-right">Tokens</th>
                      <th className="pb-2 font-medium text-right">Widget Loads</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {analytics?.per_chatbot.map((row) => (
                      <tr key={row.chatbot_id}>
                        <td className="py-2.5 font-medium">{row.name}</td>
                        <td className="py-2.5">
                          <Badge variant={row.status === 'published' ? 'success' : 'muted'}>
                            {row.status}
                          </Badge>
                        </td>
                        <td className="py-2.5 text-right">{row.conversations}</td>
                        <td className="py-2.5 text-right">{row.messages}</td>
                        <td className="py-2.5 text-right">{row.tokens.toLocaleString()}</td>
                        <td className="py-2.5 text-right">{row.widget_loads}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#22D3EE]" /> Recent Activity
            </CardTitle>
            <CardDescription>Latest recorded workspace events</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(analytics?.recent_activity?.length ?? 0) === 0 ? (
              <p className="text-sm text-[#94A3B8]">No activity recorded yet.</p>
            ) : (
              analytics?.recent_activity.map((act) => (
                <div
                  key={act.id}
                  className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#080D18] px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-medium text-[#F8FAFC]">{act.action}</div>
                    <div className="text-[11px] text-[#94A3B8]">
                      {new Date(act.created_at).toLocaleString()}
                    </div>
                  </div>
                  <Badge variant={act.actor_type === 'system' ? 'secondary' : 'muted'}>
                    {act.actor_type}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
