import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Sparkles, X } from 'lucide-react'

interface LaunchAnimationProps {
  open: boolean
  mode: 'public' | 'preview'
  onClose: () => void
}

const TOTAL_DURATION_MS = 19_000

type SceneStage = 0 | 1 | 2 | 3 | 4 | 5

function getStageForElapsed(ms: number): SceneStage {
  if (ms < 1800) return 0 // Dark obsidian + electric cyan particles
  if (ms < 5200) return 1 // Futuristic AI Assistant Sphere
  if (ms < 8800) return 2 // Glass data layers & floating cubes
  if (ms < 12600) return 3 // Cybernetic chrome robotic hand
  if (ms < 15800) return 4 // DEVANS IQ logo + brand name + tagline
  return 5 // Final WE ARE LIVE / DEVANS IQ IS OFFICIALLY LIVE
}

export function LaunchAnimation({ open, mode, onClose }: LaunchAnimationProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [reducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [elapsedMs, setElapsedMs] = useState(() => (reducedMotion ? TOTAL_DURATION_MS : 0))

  // Timeline playback (smooth RAF clock; reduced-motion renders final reveal immediately)
  useEffect(() => {
    if (!open || reducedMotion) return

    const start = performance.now()
    let rafId = 0

    const tick = (now: number) => {
      const next = Math.min(TOTAL_DURATION_MS, now - start)
      setElapsedMs(next)
      if (next < TOTAL_DURATION_MS) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [open, reducedMotion])

  // Escape key dismissal
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  // Lightweight electric-cyan particle atmosphere
  useEffect(() => {
    if (!open || reducedMotion) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = (canvas.width = window.innerWidth)
    let height = (canvas.height = window.innerHeight)

    const onResize = () => {
      if (!canvasRef.current) return
      width = canvasRef.current.width = window.innerWidth
      height = canvasRef.current.height = window.innerHeight
    }
    window.addEventListener('resize', onResize)

    const count = width < 640 ? 28 : 54
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.8 + Math.random() * 1.9,
      vx: (Math.random() - 0.5) * 0.35,
      vy: -0.25 - Math.random() * 0.45,
      alpha: 0.2 + Math.random() * 0.65,
      cyan: Math.random() > 0.3,
    }))

    let rafId = 0
    const draw = () => {
      ctx.clearRect(0, 0, width, height)
      for (const p of particles) {
        p.x += p.vx
        p.y += p.vy
        if (p.y < -10) {
          p.y = height + 10
          p.x = Math.random() * width
        }
        if (p.x < -10) p.x = width + 10
        if (p.x > width + 10) p.x = -10

        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fillStyle = p.cyan
          ? `rgba(34, 211, 238, ${p.alpha})`
          : `rgba(124, 92, 252, ${p.alpha})`
        ctx.fill()
      }
      rafId = window.requestAnimationFrame(draw)
    }

    rafId = window.requestAnimationFrame(draw)
    return () => {
      window.removeEventListener('resize', onResize)
      window.cancelAnimationFrame(rafId)
    }
  }, [open, reducedMotion])

  if (!open) return null

  const stage: SceneStage = reducedMotion ? 5 : getStageForElapsed(elapsedMs)
  const progressPct = reducedMotion
    ? 100
    : Math.min(100, Math.round((elapsedMs / TOTAL_DURATION_MS) * 100))

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="DEVANS IQ Official Launch Presentation"
      className="fixed inset-0 z-[100] flex flex-col justify-between overflow-hidden bg-[#04060B] text-[#F8FAFC] select-none"
    >
      {/* Atmospheric Radial Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-1000"
        style={{
          background:
            stage >= 4
              ? 'radial-gradient(circle at 50% 42%, rgba(124,92,252,0.28) 0%, rgba(34,211,238,0.16) 35%, rgba(8,13,24,0.96) 76%)'
              : stage >= 1
                ? 'radial-gradient(circle at 50% 48%, rgba(34,211,238,0.22) 0%, rgba(124,92,252,0.16) 40%, rgba(4,6,11,0.98) 78%)'
                : 'radial-gradient(circle at 50% 50%, rgba(34,211,238,0.08) 0%, rgba(4,6,11,1) 68%)',
        }}
      />

      {/* Subtle Particle Field */}
      {!reducedMotion && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-80"
        />
      )}

      {/* Top Controls Bar */}
      <div className="relative z-20 flex items-center justify-between px-4 py-4 sm:px-8 sm:py-6">
        <div className="flex items-center gap-2.5">
          {mode === 'preview' ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold tracking-wider text-amber-200 uppercase">
              <Sparkles className="h-3 w-3" /> Preview Mode — Scheduled 20 Dec 2026, 19:00 IST
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#22D3EE]/35 bg-[#22D3EE]/10 px-3 py-1 text-[11px] font-semibold tracking-wider text-[#22D3EE] uppercase">
              Official Launch • 20 December 2026
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-[#F8FAFC] backdrop-blur-md transition-colors hover:bg-white/15 cursor-pointer"
        >
          <span>{stage === 5 ? 'Close' : 'Skip Intro'}</span>
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Central Cinematic Stage */}
      <div className="relative z-10 flex flex-1 items-center justify-center px-4 py-4 sm:px-8">
        {/* Scene 0: Awakening Signal */}
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center px-6 text-center transition-all duration-700 ${
            stage === 0 ? 'opacity-100 scale-100' : 'pointer-events-none opacity-0 scale-95'
          }`}
        >
          <div className="h-3 w-3 rounded-full bg-[#22D3EE] shadow-[0_0_28px_8px_rgba(34,211,238,0.6)]" />
          <p className="mt-6 font-mono text-xs tracking-[0.35em] text-[#22D3EE]/85 uppercase sm:text-sm">
            Initializing Core Intelligence
          </p>
        </div>

        {/* Scene 1: Futuristic AI Assistant Sphere */}
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center px-6 text-center transition-all duration-700 ${
            stage === 1 ? 'opacity-100 scale-100' : 'pointer-events-none opacity-0 scale-105'
          }`}
        >
          <div className="relative flex items-center justify-center">
            <div className="absolute h-56 w-56 rounded-full border border-[#22D3EE]/30 shadow-[0_0_70px_rgba(34,211,238,0.28)] sm:h-72 sm:w-72" />
            <div className="absolute h-72 w-72 rounded-full border border-[#7C5CFC]/25 sm:h-96 sm:w-96" />
            <img
              src="/images/corner-bot.webp"
              alt="DEVANS IQ Futuristic AI Sphere"
              width={480}
              height={480}
              className="hero-hand-blend relative h-44 w-44 rounded-3xl object-contain sm:h-60 sm:w-60"
            />
          </div>
          <p className="mt-8 font-mono text-xs tracking-[0.28em] text-[#22D3EE] uppercase">
            01 // Autonomous AI Neural Core
          </p>
          <h2 className="mt-2 max-w-xl text-xl font-semibold tracking-tight text-[#F8FAFC] sm:text-3xl">
            Sub-second reasoning grounded in real business knowledge
          </h2>
        </div>

        {/* Scene 2: Translucent Glass Data Layers & Floating Cubes */}
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center px-4 text-center transition-all duration-700 sm:px-8 ${
            stage === 2 ? 'opacity-100 translate-y-0' : 'pointer-events-none opacity-0 translate-y-6'
          }`}
        >
          <div className="grid max-w-3xl grid-cols-3 gap-3 sm:gap-6">
            {[
              { img: '/images/corner-docs.webp', label: 'Vector Knowledge', sub: '384-Dim RAG' },
              { img: '/images/corner-shield.webp', label: 'Tenant Isolation', sub: 'PostgreSQL RLS' },
              { img: '/images/corner-chart.webp', label: 'Live Telemetry', sub: 'Tokens & Quotas' },
            ].map((layer, idx) => (
              <div
                key={layer.label}
                className="flex flex-col items-center rounded-2xl border border-white/15 bg-[#111827]/75 p-3 shadow-[0_20px_50px_rgba(0,0,0,0.5)] backdrop-blur-xl sm:p-5"
                style={{
                  transform: reducedMotion ? 'none' : `translateY(${idx === 1 ? '-10px' : '6px'})`,
                }}
              >
                <img
                  src={layer.img}
                  alt={layer.label}
                  width={480}
                  height={480}
                  className="hero-hand-blend h-20 w-20 rounded-xl object-contain sm:h-32 sm:w-32"
                />
                <div className="mt-3 text-xs font-semibold text-[#F8FAFC] sm:text-sm">
                  {layer.label}
                </div>
                <div className="text-[10px] text-[#22D3EE] sm:text-xs">{layer.sub}</div>
              </div>
            ))}
          </div>
          <p className="mt-8 font-mono text-xs tracking-[0.28em] text-[#7C5CFC] uppercase">
            02 // Multi-Tenant Knowledge Architecture
          </p>
          <h2 className="mt-2 max-w-xl text-xl font-semibold tracking-tight text-[#F8FAFC] sm:text-3xl">
            Glass-isolated data layers for every enterprise workspace
          </h2>
        </div>

        {/* Scene 3: Futuristic Chrome Robotic Hand */}
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center px-6 text-center transition-all duration-700 ${
            stage === 3 ? 'opacity-100 translate-y-0' : 'pointer-events-none opacity-0 translate-y-8'
          }`}
        >
          <div className="relative flex items-center justify-center">
            <div className="absolute -inset-6 rounded-full bg-[radial-gradient(circle,rgba(34,211,238,0.32),rgba(124,92,252,0.22),transparent_72%)] blur-2xl" />
            <img
              src="/images/hero-hand.webp"
              alt="DEVANS IQ Chrome Robotic Hand"
              width={840}
              height={630}
              className="hero-hand-blend relative h-52 w-auto max-w-[90vw] object-contain sm:h-80"
            />
          </div>
          <p className="mt-4 font-mono text-xs tracking-[0.28em] text-[#22D3EE] uppercase">
            03 // Human-First Deployment
          </p>
          <h2 className="mt-2 max-w-xl text-xl font-semibold tracking-tight text-[#F8FAFC] sm:text-3xl">
            Two lines of code. Zero exposed API keys.
          </h2>
        </div>

        {/* Scene 4: Brand Emblem + Name + Tagline */}
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center px-6 text-center transition-all duration-700 ${
            stage === 4 ? 'opacity-100 scale-100' : 'pointer-events-none opacity-0 scale-95'
          }`}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7C5CFC] to-[#22D3EE] p-[2px] shadow-[0_0_50px_rgba(124,92,252,0.5)] sm:h-20 sm:w-20">
            <div className="flex h-full w-full items-center justify-center rounded-[14px] bg-[#080D18]">
              <svg viewBox="0 0 24 24" fill="none" className="h-9 w-9 sm:h-11 sm:w-11" aria-hidden="true">
                <path
                  d="M5 6.5C5 5.67 5.67 5 6.5 5H13.5C16.54 5 19 7.46 19 10.5C19 13.54 16.54 16 13.5 16H9L5.5 19V6.5Z"
                  stroke="url(#launch-brand-grad)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <circle cx="12" cy="10.5" r="1.75" fill="#22D3EE" />
                <defs>
                  <linearGradient id="launch-brand-grad" x1="5" y1="5" x2="19" y2="19" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#7C5CFC" />
                    <stop offset="1" stopColor="#22D3EE" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
          </div>

          <div className="font-pixel mt-6 text-4xl font-bold tracking-tight text-[#8BB8FF] drop-shadow-[0_0_36px_rgba(34,211,238,0.45)] sm:text-6xl md:text-7xl">
            DEVANS IQ
          </div>
          <p className="mt-4 max-w-xl text-base font-medium tracking-wide text-[#CBD5E1] sm:text-2xl">
            Intelligence Behind Every Conversation.
          </p>
        </div>

        {/* Scene 5: Final Official Launch Reveal */}
        <div
          className={`relative flex max-w-3xl flex-col items-center justify-center px-4 text-center transition-all duration-700 ${
            stage === 5 ? 'opacity-100 scale-100' : 'pointer-events-none opacity-0 scale-95'
          }`}
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-[#22D3EE]/50 bg-[#22D3EE]/15 px-4 py-1.5 text-xs font-bold tracking-[0.25em] text-[#22D3EE] shadow-[0_0_30px_rgba(34,211,238,0.28)] uppercase">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
            WE ARE LIVE
          </div>

          <div className="font-pixel mt-6 text-4xl font-bold tracking-tight text-[#8BB8FF] drop-shadow-[0_0_40px_rgba(124,92,252,0.5)] sm:text-6xl md:text-7xl">
            DEVANS IQ
          </div>

          <h2 className="mt-4 text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-4xl">
            DEVANS IQ IS OFFICIALLY LIVE.
          </h2>

          <p className="mt-3 max-w-lg text-sm text-[#94A3B8] sm:text-base">
            Intelligence Behind Every Conversation. Create isolated workspaces, train grounded RAG
            assistants, and embed everywhere in minutes.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {mode === 'preview' ? (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#7C5CFC] to-[#22D3EE] px-6 py-3 text-sm font-semibold text-white shadow-lg transition-transform hover:scale-[1.02] cursor-pointer"
              >
                Return to Launch Console
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#04060B] shadow-lg transition-transform hover:scale-[1.02] cursor-pointer"
                >
                  Explore Platform <ArrowUpRight className="h-4 w-4" />
                </button>
                <Link
                  to="/signup"
                  onClick={onClose}
                  className="inline-flex items-center gap-2 rounded-full border border-[#7C5CFC]/60 bg-[#7C5CFC]/20 px-6 py-3 text-sm font-semibold text-[#F8FAFC] transition-colors hover:bg-[#7C5CFC]/35"
                >
                  Create Free Workspace
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Cinematic Progress Bar */}
      <div className="relative z-20 px-4 pb-5 sm:px-8">
        <div className="mx-auto max-w-xl">
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-[#7C5CFC] to-[#22D3EE] transition-[width] duration-150 ease-linear"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
