export const OFFICIAL_PRELAUNCH_UTC = '2026-12-20T13:20:00.000Z' // 2026-12-20 18:50:00 IST (UTC+05:30)
export const OFFICIAL_LAUNCH_UTC = '2026-12-20T13:30:00.000Z' // 2026-12-20 19:00:00 IST (UTC+05:30)
export const OFFICIAL_POST_BANNER_UNTIL_UTC = '2026-12-23T13:30:00.000Z'

export type LaunchRawStatus = 'scheduled' | 'prelaunch' | 'launched' | 'retired'
export type PublicLaunchPhase = 'scheduled' | 'prelaunch' | 'launched'

export interface LaunchScheduleRow {
  status: LaunchRawStatus
  prelaunch_at: string
  launch_at: string
  post_launch_banner_until: string
  prelaunched_at: string | null
  launched_at: string | null
  launch_route_disabled_at: string | null
}

export interface PublicLaunchPayload {
  phase: PublicLaunchPhase
  serverNowUtc: string
  prelaunchAtUtc: string
  launchAtUtc: string
  launchedAtUtc: string | null
  showPrelaunchBanner: boolean
  showLiveExperience: boolean
  showLiveAnnouncement: boolean
}

/**
 * Pure deterministic launch state evaluator (matches SQL sync_launch_state + get_public_launch_state).
 * Used by both server handlers and isolated unit tests across simulated IST timestamps.
 */
export function evaluateLaunchTransition(
  current: LaunchScheduleRow,
  nowMs: number,
  source: string,
): {
  next: LaunchScheduleRow
  emittedEvent: { eventKey: string; phase: 'prelaunch' | 'launched'; triggeredBy: string } | null
} {
  if (current.status === 'retired') {
    return { next: current, emittedEvent: null }
  }

  const prelaunchMs = Date.parse(current.prelaunch_at)
  const launchMs = Date.parse(current.launch_at)
  const nowIso = new Date(nowMs).toISOString()

  if (nowMs >= launchMs) {
    if (current.status !== 'launched') {
      return {
        next: {
          ...current,
          status: 'launched',
          launched_at: current.launched_at ?? nowIso,
        },
        emittedEvent: {
          eventKey: 'official_launch_activated:official',
          phase: 'launched',
          triggeredBy: source,
        },
      }
    }
    return { next: current, emittedEvent: null }
  }

  if (nowMs >= prelaunchMs && nowMs < launchMs) {
    if (current.status === 'scheduled') {
      return {
        next: {
          ...current,
          status: 'prelaunch',
          prelaunched_at: current.prelaunched_at ?? nowIso,
        },
        emittedEvent: {
          eventKey: 'prelaunch_activated:official',
          phase: 'prelaunch',
          triggeredBy: source,
        },
      }
    }
    return { next: current, emittedEvent: null }
  }

  return { next: current, emittedEvent: null }
}

export function buildPublicLaunchPayload(row: LaunchScheduleRow, nowMs: number): PublicLaunchPayload {
  const phase: PublicLaunchPhase =
    row.status === 'launched' || row.status === 'retired' ? 'launched' : row.status
  const bannerUntilMs = Date.parse(row.post_launch_banner_until)
  return {
    phase,
    serverNowUtc: new Date(nowMs).toISOString(),
    prelaunchAtUtc: row.prelaunch_at,
    launchAtUtc: row.launch_at,
    launchedAtUtc: row.launched_at,
    showPrelaunchBanner: phase === 'prelaunch',
    showLiveExperience: phase === 'launched',
    showLiveAnnouncement: phase === 'launched' && nowMs <= bannerUntilMs,
  }
}

export function formatIstTimestamp(isoUtc: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'long',
    timeStyle: 'medium',
    hour12: false,
  }).format(new Date(isoUtc)) + ' IST'
}
