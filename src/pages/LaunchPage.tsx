import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import {
  Calendar,
  Clock,
  Lock,
  Play,
  RefreshCw,
  Rocket,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'
import { LaunchAnimation } from '@/components/launch/LaunchAnimation'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/hooks/useAuth'
import { usePageMeta } from '@/lib/seo'
import type { LaunchAdminSnapshot } from '@/lib/launch'

export function LaunchPage() {
  usePageMeta({
    title: 'DEVANS IQ — Launch Control',
    description: 'Private platform owner launch preview and schedule status.',
    canonicalPath: '/launch',
    noindex: true,
  })

  const { user, session, loading: authLoading } = useAuth()
  const [snapshot, setSnapshot] = useState<LaunchAdminSnapshot | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [retired, setRetired] = useState(false)
  const [retiring, setRetiring] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)

  const loadSnapshot = useCallback(async () => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
    const accessToken = session?.access_token
    if (!supabaseUrl || !accessToken) return

    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`${supabaseUrl}/functions/v1/launch-admin`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: 'no-store',
      })
      const payload = (await res.json().catch(() => ({}))) as LaunchAdminSnapshot & {
        error?: string
        message?: string
      }

      if (res.status === 410) {
        setRetired(true)
        setSnapshot(null)
        return
      }
      if (!res.ok) {
        setError(payload.error ?? `Authorization failed (${res.status}).`)
        setSnapshot(null)
        return
      }
      setRetired(Boolean(payload.retired))
      setSnapshot(payload)
    } catch {
      setError('Unable to reach server launch controller.')
    } finally {
      setLoading(false)
    }
  }, [session?.access_token])

  useEffect(() => {
    if (!user || !session?.access_token) return
    const timer = window.setTimeout(() => {
      void loadSnapshot()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [user, session?.access_token, loadSnapshot])

  const handleRetireAdmin = async () => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
    const accessToken = session?.access_token
    if (!supabaseUrl || !accessToken) return
    if (
      !window.confirm(
        'Disable temporary /launch administrative controls permanently? The public launched state on DEVANS IQ will remain active.',
      )
    ) {
      return
    }
    setRetiring(true)
    setError(null)
    try {
      const res = await fetch(`${supabaseUrl}/functions/v1/launch-admin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ action: 'retire_admin' }),
      })
      const payload = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok && res.status !== 410) {
        setError(payload.error ?? 'Failed to retire launch admin.')
        return
      }
      setRetired(true)
      setSnapshot(null)
    } finally {
      setRetiring(false)
    }
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080D18] text-sm text-[#94A3B8]">
        Verifying platform authorization...
      </div>
    )
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#080D18] px-4 text-[#F8FAFC]">
        <Card className="w-full max-w-md border-white/10 bg-[#111827]">
          <CardHeader className="space-y-3 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-[#7C5CFC]/30 bg-[#7C5CFC]/15 text-[#22D3EE]">
              <Lock className="h-5 w-5" />
            </div>
            <CardTitle>Restricted Launch Console</CardTitle>
            <CardDescription>
              Owner authentication is required to access DEVANS IQ launch scheduling and preview controls.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Link to="/login?redirect=/launch">
              <Button className="w-full">Sign In as Owner</Button>
            </Link>
            <Link to="/">
              <Button variant="ghost" className="w-full text-xs text-[#94A3B8]">
                Return to Homepage
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (retired) {
    return <Navigate to="/" replace />
  }

  return (
    <div className="min-h-screen bg-[#080D18] px-4 py-10 text-[#F8FAFC]">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <BrandLogo showTagline />
          <Badge variant="muted" className="gap-1.5 border-[#22D3EE]/30 text-[#22D3EE]">
            <ShieldCheck className="h-3.5 w-3.5" /> Private Owner Console (noindex)
          </Badge>
        </div>

        {loading ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-[#94A3B8]">
              Loading authoritative launch schedule...
            </CardContent>
          </Card>
        ) : error ? (
          <Card className="border-red-500/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-red-300">
                <ShieldAlert className="h-5 w-5" /> Access Denied
              </CardTitle>
              <CardDescription>{error}</CardDescription>
            </CardHeader>
            <CardContent className="flex gap-3">
              <Link to="/dashboard">
                <Button variant="secondary" size="sm">
                  Back to Dashboard
                </Button>
              </Link>
              <Button variant="ghost" size="sm" onClick={() => void loadSnapshot()}>
                <RefreshCw className="h-3.5 w-3.5" /> Retry
              </Button>
            </CardContent>
          </Card>
        ) : snapshot ? (
          <>
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Rocket className="h-5 w-5 text-[#7C5CFC]" /> Official Go-Live Schedule
                    </CardTitle>
                    <CardDescription className="mt-1">
                      Authoritative Asia/Kolkata (IST) timestamps stored in PostgreSQL. Previews run
                      locally and never trigger the live public launch early.
                    </CardDescription>
                  </div>
                  <Badge
                    variant={
                      snapshot.config.status === 'launched'
                        ? 'success'
                        : snapshot.config.status === 'prelaunch'
                          ? 'warning'
                          : 'secondary'
                    }
                    className="uppercase"
                  >
                    Status: {snapshot.config.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/10 bg-[#080D18] p-4 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs text-[#94A3B8]">
                      <Clock className="h-3.5 w-3.5 text-[#22D3EE]" /> Pre-Launch Announcement
                    </div>
                    <div className="text-sm font-semibold text-[#F8FAFC]">
                      {snapshot.config.prelaunchAtIst}
                    </div>
                    <div className="font-mono text-[11px] text-[#94A3B8]">
                      UTC: {snapshot.config.prelaunchAtUtc}
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#080D18] p-4 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs text-[#94A3B8]">
                      <Calendar className="h-3.5 w-3.5 text-[#7C5CFC]" /> Official Public Launch
                    </div>
                    <div className="text-sm font-semibold text-[#F8FAFC]">
                      {snapshot.config.launchAtIst}
                    </div>
                    <div className="font-mono text-[11px] text-[#94A3B8]">
                      UTC: {snapshot.config.launchAtUtc}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Button onClick={() => setPreviewOpen(true)}>
                      <Play className="h-4 w-4" /> Preview Launch Animation
                    </Button>
                    <Button variant="secondary" onClick={() => void loadSnapshot()}>
                      <RefreshCw className="h-4 w-4" /> Refresh Server State
                    </Button>
                  </div>

                  {snapshot.config.status === 'launched' && (
                    <Button variant="destructive" onClick={handleRetireAdmin} disabled={retiring}>
                      {retiring ? 'Retiring...' : 'Retire /launch Admin Controls'}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Server Launch Event Log</CardTitle>
                <CardDescription>
                  Idempotent transition records persisted in PostgreSQL (`launch_events`).
                </CardDescription>
              </CardHeader>
              <CardContent>
                {snapshot.events.length === 0 ? (
                  <p className="text-xs text-[#94A3B8]">
                    No launch transition events recorded yet. Transitions execute automatically at 16:50 IST and 19:00 IST.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {snapshot.events.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#080D18] px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-mono text-[#22D3EE]">{ev.event_key}</span>{' '}
                          <span className="text-[#94A3B8]">by {ev.triggered_by}</span>
                        </div>
                        <span className="text-[#94A3B8]">
                          {new Date(ev.executed_at).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        ) : null}
      </div>

      <LaunchAnimation open={previewOpen} mode="preview" onClose={() => setPreviewOpen(false)} />
    </div>
  )
}
