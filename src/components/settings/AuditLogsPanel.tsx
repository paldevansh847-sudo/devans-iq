import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, Search, ShieldAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { supabase } from '@/lib/supabase'
import type { AuditLogRecord } from '@/types/business'

export function AuditLogsPanel({ workspaceId }: { workspaceId: string }) {
  const [logs, setLogs] = useState<AuditLogRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [actorFilter, setActorFilter] = useState<'all' | 'user' | 'system'>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')

  const loadLogs = useCallback(async () => {
    if (!supabase) return
    setLoading(true)
    const { data } = await supabase
      .from('audit_logs')
      .select('*')
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false })
      .limit(200)

    setLogs((data as AuditLogRecord[]) ?? [])
    setLoading(false)
  }, [workspaceId])

  useEffect(() => {
    Promise.resolve().then(() => loadLogs())
  }, [loadLogs])

  const filtered = logs.filter((log) => {
    const matchesActor = actorFilter === 'all' || log.actor_type === actorFilter
    const matchesCat = categoryFilter === 'all' || log.action.startsWith(`${categoryFilter}.`)
    const q = search.trim().toLowerCase()
    const matchesSearch =
      !q ||
      log.action.toLowerCase().includes(q) ||
      (log.target_type ?? '').toLowerCase().includes(q) ||
      JSON.stringify(log.metadata).toLowerCase().includes(q)
    return matchesActor && matchesCat && matchesSearch
  })

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#22D3EE]" /> Workspace Audit Logs
            </CardTitle>
            <CardDescription>
              Immutable server-recorded log of workspace, team, chatbot, knowledge, and
              subscription events.
            </CardDescription>
          </div>
          <Button size="sm" variant="secondary" onClick={loadLogs} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <Input
              className="pl-9"
              placeholder="Search actions, entities, or metadata..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 rounded-lg border border-white/10 bg-[#080D18] px-3 text-sm text-[#F8FAFC]"
          >
            <option value="all">All Categories</option>
            <option value="workspace">Workspace</option>
            <option value="member">Members</option>
            <option value="invitation">Invitations</option>
            <option value="chatbot">Chatbots</option>
            <option value="knowledge">Knowledge</option>
            <option value="subscription">Subscriptions</option>
          </select>

          <select
            aria-label="Filter by actor type"
            value={actorFilter}
            onChange={(e) => setActorFilter(e.target.value as 'all' | 'user' | 'system')}
            className="h-10 rounded-lg border border-white/10 bg-[#080D18] px-3 text-sm text-[#F8FAFC]"
          >
            <option value="all">All Actors</option>
            <option value="user">User Actions</option>
            <option value="system">System Events</option>
          </select>
        </div>

        {loading ? (
          <p className="py-6 text-center text-sm text-[#94A3B8]">Loading audit logs...</p>
        ) : filtered.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#94A3B8]">No matching audit records.</p>
        ) : (
          <div className="space-y-2 max-h-[520px] overflow-y-auto">
            {filtered.map((log) => (
              <div
                key={log.id}
                className="rounded-lg border border-white/[0.06] bg-[#080D18] p-3 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-[#F8FAFC]">{log.action}</span>
                    <Badge variant={log.actor_type === 'system' ? 'secondary' : 'muted'}>
                      {log.actor_type}
                    </Badge>
                    {log.target_type && (
                      <span className="text-[#94A3B8]">target: {log.target_type}</span>
                    )}
                  </div>
                  <span className="text-[#94A3B8]">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
                <div className="font-mono text-[11px] text-[#94A3B8] break-all">
                  {JSON.stringify(log.metadata)}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
