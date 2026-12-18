import { useCallback, useEffect, useState } from 'react'
import { Mail, RefreshCw, Send } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import type { EmailLogRecord } from '@/types/business'

export function EmailLogsPanel({ workspaceId }: { workspaceId: string }) {
  const { user, workspace } = useAuth()
  const [logs, setLogs] = useState<EmailLogRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const loadLogs = useCallback(async () => {
    if (!supabase) return
    setLoading(true)
    const { data } = await supabase
      .from('email_logs')
      .select('*')
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false })
      .limit(100)

    setLogs((data as EmailLogRecord[]) ?? [])
    setLoading(false)
  }, [workspaceId])

  useEffect(() => {
    Promise.resolve().then(() => loadLogs())
  }, [loadLogs])

  const handleTestWelcome = async () => {
    if (!supabase || !user?.email) return
    setSending(true)
    setNotice(null)
    const { data, error } = await supabase.functions.invoke('send-notification', {
      body: {
        workspaceId,
        templateKey: 'welcome',
        recipientEmail: user.email,
        variables: { workspaceName: workspace?.name ?? 'DEVANS IQ' },
      },
    })
    setSending(false)
    if (error) {
      setNotice(`Error: ${error.message}`)
    } else {
      const status = (data as { result?: { status?: string; error?: string } })?.result?.status
      const errMsg = (data as { result?: { error?: string } })?.result?.error
      setNotice(
        status === 'sent'
          ? 'Email dispatched via Resend.'
          : `Logged status "${status ?? 'unknown'}": ${errMsg ?? 'check logs below.'}`,
      )
    }
    await loadLogs()
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-[#7C5CFC]" /> Email Notification Logs
            </CardTitle>
            <CardDescription>
              Delivery audit trail for transactional notifications (Resend server adapter).
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={handleTestWelcome} disabled={sending}>
              <Send className="h-3.5 w-3.5" /> {sending ? 'Sending...' : 'Trigger Welcome Email'}
            </Button>
            <Button size="sm" variant="ghost" onClick={loadLogs} disabled={loading}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {notice && (
          <div className="rounded-lg border border-white/10 bg-[#080D18] p-3 text-xs text-[#22D3EE]">
            {notice}
          </div>
        )}

        {loading ? (
          <p className="py-6 text-center text-sm text-[#94A3B8]">Loading email logs...</p>
        ) : logs.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#94A3B8]">
            No email notifications logged yet.
          </p>
        ) : (
          <div className="space-y-2 max-h-[460px] overflow-y-auto">
            {logs.map((log) => (
              <div
                key={log.id}
                className="rounded-lg border border-white/[0.06] bg-[#080D18] p-3 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-medium text-[#F8FAFC]">{log.template_key}</span> →{' '}
                    <span className="text-[#94A3B8]">{log.recipient_email}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        log.status === 'sent'
                          ? 'success'
                          : log.status === 'failed'
                            ? 'warning'
                            : 'muted'
                      }
                    >
                      {log.status}
                    </Badge>
                    <span className="text-[#94A3B8]">
                      {new Date(log.created_at).toLocaleString()}
                    </span>
                  </div>
                </div>
                {log.error_message && (
                  <div className="text-[11px] text-amber-300">{log.error_message}</div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
