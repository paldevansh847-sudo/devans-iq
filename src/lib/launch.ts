export type PublicLaunchPhase = 'scheduled' | 'prelaunch' | 'launched'

export interface PublicLaunchState {
  phase: PublicLaunchPhase
  serverNowUtc: string
  prelaunchAtUtc: string
  launchAtUtc: string
  launchedAtUtc: string | null
  showPrelaunchBanner: boolean
  showLiveExperience: boolean
  showLiveAnnouncement: boolean
}

export interface LaunchAdminSnapshot {
  authorized: boolean
  ownerEmail: string
  retired: boolean
  config: {
    status: 'scheduled' | 'prelaunch' | 'launched' | 'retired'
    serverNowUtc: string
    prelaunchAtUtc: string
    prelaunchAtIst: string
    launchAtUtc: string
    launchAtIst: string
    prelaunchedAtUtc: string | null
    launchedAtUtc: string | null
    launchRouteDisabledAtUtc: string | null
  }
  events: Array<{
    id: string
    event_key: string
    phase: string
    triggered_by: string
    scheduled_for: string | null
    executed_at: string
    metadata: Record<string, unknown>
  }>
}

export async function fetchPublicLaunchState(): Promise<{
  state: PublicLaunchState | null
  fetchedAtPerfMs: number
}> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
  if (!supabaseUrl) {
    return { state: null, fetchedAtPerfMs: performance.now() }
  }

  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/launch-status`, {
      method: 'GET',
      cache: 'no-store',
    })
    if (!res.ok) {
      return { state: null, fetchedAtPerfMs: performance.now() }
    }
    const data = (await res.json()) as PublicLaunchState
    if (!data || typeof data.phase !== 'string') {
      return { state: null, fetchedAtPerfMs: performance.now() }
    }
    return { state: data, fetchedAtPerfMs: performance.now() }
  } catch {
    return { state: null, fetchedAtPerfMs: performance.now() }
  }
}

export function formatRemainingHms(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(clamped / 3600)
  const minutes = Math.floor((clamped % 3600) / 60)
  const seconds = clamped % 60
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':')
}
