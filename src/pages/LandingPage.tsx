import {
  Suspense,
  lazy,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Bot,
  Check,
  ChevronDown,
  Clock,
  Code2,
  Copy,
  Database,
  FileText,
  Globe,
  Menu,
  MessageSquare,
  Play,
  Search,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'
import {
  fetchPublicLaunchState,
  formatRemainingHms,
  type PublicLaunchState,
} from '@/lib/launch'
import {
  fetchPublicPlanDefinitions,
  formatInrFromPaise,
  formatStorageAllowance,
  formatTokenAllowance,
} from '@/lib/pricing'
import { usePageMeta } from '@/lib/seo'
import type { PlanDefinition } from '@/types/business'

const LaunchAnimation = lazy(() =>
  import('@/components/launch/LaunchAnimation').then((m) => ({ default: m.LaunchAnimation })),
)

const mobileSuggestions = [
  {
    chip: 'Return policy',
    question: 'What is your 30-day return policy?',
    answer: 'Unused items qualify for a full refund within 30 days of delivery once inspected.',
    source: 'return-policy-2026.pdf',
  },
  {
    chip: 'Domain setup',
    question: 'How do I allowlist my website?',
    answer: 'Open Studio -> Deploy, add your host domain (e.g. portal.yourcompany.com), and click Publish.',
    source: 'deployment-docs.md',
  },
  {
    chip: 'API security',
    question: 'Is my Groq API key safe?',
    answer: 'Yes. Only your public chatbot ID sits in the HTML embed; Groq inference runs strictly server-side.',
    source: 'security-architecture.md',
  },
]

const advancedCards = [
  {
    id: 'rag',
    prompt: 'Draft a customer support reply citing our verified refund policy PDF',
    reply: 'Based on return-policy-2026.pdf: annual plans include a 14-day refund window, processed directly to your workspace billing contact.',
    cite: 'return-policy-2026.pdf • Chunk #4',
  },
  {
    id: 'rls',
    prompt: 'Explain how tenant workspaces isolate chatbots and knowledge chunks',
    reply: 'PostgreSQL Row Level Security (RLS), role checks, and composite foreign keys bind every chunk and message strictly to its workspace.',
    cite: 'rls-isolation-spec.md • Chunk #2',
  },
  {
    id: 'embed',
    prompt: 'Generate a 2-line website widget snippet with zero exposed secrets',
    reply: '<script src="https://YOUR-DOMAIN/widget.js" data-chatbot-id="PUBLIC_ID" defer></script> — protected by Origin allowlist & rate limits.',
    cite: 'widget-deploy-guide.md • Chunk #1',
  },
  {
    id: 'lang',
    prompt: 'Answer a multilingual FAQ using custom chatbot tone and fallback rules',
    reply: 'Follows Studio Behaviour settings (tone, length, language) and gracefully uses your configured fallback when retrieval finds no match.',
    cite: 'studio-behaviour.md • Chunk #3',
  },
]

const faqs = [
  {
    q: 'Do I or my website visitors need our own Groq API key?',
    a: 'No. The embed script carries only your public chatbot identifier. All AI inference, knowledge retrieval, domain checks, and monthly quotas execute server-side on DEVANS IQ.',
  },
  {
    q: 'How is customer workspace data kept isolated?',
    a: 'Every workspace is enforced at the PostgreSQL layer via Row Level Security (RLS), membership validation (Owner, Admin, Member), and composite foreign keys.',
  },
  {
    q: 'What knowledge formats are supported?',
    a: 'Website URLs (with SSRF and private-IP protection), PDF, DOCX, TXT, Markdown, CSV, plain text entries, and structured Q&A pairs.',
  },
  {
    q: 'Will editing Studio drafts break my live website widget?',
    a: 'No. Published websites read from an explicit published snapshot. You can test Behaviour, Appearance, and RAG in Studio Preview safely until clicking Republish.',
  },
  {
    q: 'How do workspace plans and INR billing work?',
    a: 'Plans are priced in INR (Free ₹0, Starter ₹499/mo, Pro ₹1,999/mo, Business ₹5,999/mo, with 2 months free on annual cycles) and enforced server-side. Draft invoices are generated per request while live card/UPI checkout remains pending integration.',
  },
]

const EMBED_SNIPPET = `<script
  src="https://devans-iq.netlify.app/widget.js"
  data-chatbot-id="PUBLIC_CHATBOT_ID"
  defer>
</script>`

const CURRENT_YEAR = new Date().getFullYear()

interface RevealProps {
  children: ReactNode
  className?: string
  delayMs?: number
  durationMs?: number
  x?: number
  y?: number
  scale?: number
  rotStart?: number
  rotEnd?: number
  as?: 'div' | 'p' | 'span'
  ariaHidden?: boolean
}

const revealCallbacks = new WeakMap<Element, () => void>()
let sharedRevealObserver: IntersectionObserver | null = null

function getSharedRevealObserver(): IntersectionObserver {
  if (!sharedRevealObserver) {
    sharedRevealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const cb = revealCallbacks.get(entry.target)
            if (cb) {
              cb()
              revealCallbacks.delete(entry.target)
            }
            sharedRevealObserver?.unobserve(entry.target)
          }
        }
      },
      { threshold: 0.14 },
    )
  }
  return sharedRevealObserver
}

function Reveal({
  children,
  className = '',
  delayMs = 0,
  durationMs = 450,
  x = 0,
  y = 14,
  scale = 1,
  rotStart = 0,
  rotEnd = 0,
  as = 'div',
  ariaHidden,
}: RevealProps) {
  const ref = useRef<HTMLDivElement & HTMLParagraphElement & HTMLSpanElement>(null)
  const [visible, setVisible] = useState(
    () =>
      typeof window !== 'undefined' &&
      (window.innerWidth < 768 || window.matchMedia('(prefers-reduced-motion: reduce)').matches),
  )

  useEffect(() => {
    const el = ref.current
    if (!el || visible) return
    const obs = getSharedRevealObserver()
    revealCallbacks.set(el, () => setVisible(true))
    obs.observe(el)
    return () => {
      revealCallbacks.delete(el)
      obs.unobserve(el)
    }
  }, [visible])

  const style = {
    '--rv-x': `${x}px`,
    '--rv-y': `${y}px`,
    '--rv-scale': String(scale),
    '--rv-rot-start': `${rotStart}deg`,
    '--rv-rot-end': `${rotEnd}deg`,
    '--rv-delay': `${delayMs}ms`,
    '--rv-dur': `${durationMs}ms`,
  } as CSSProperties

  const Tag = as
  return (
    <Tag
      ref={ref}
      aria-hidden={ariaHidden}
      data-visible={visible ? 'true' : 'false'}
      style={style}
      className={`reveal-block ${className}`}
    >
      {children}
    </Tag>
  )
}

function AssembleWords({ text, delayBase = 0 }: { text: string; delayBase?: number }) {
  return (
    <Reveal as="span" className="inline-block" y={10} delayMs={Math.round(delayBase * 1000)} durationMs={360}>
      {text}
    </Reveal>
  )
}

export function LandingPage() {
  usePageMeta({
    title: 'DEVANS IQ — Intelligence Behind Every Conversation',
    description:
      'Build, train, customize, and deploy production-ready AI chatbots grounded in your business knowledge with zero exposed API keys.',
    canonicalPath: '/',
  })

  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  )
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mobileChipIdx, setMobileChipIdx] = useState(0)
  const [activePromptIdx, setActivePromptIdx] = useState(0)
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly')
  const [plans, setPlans] = useState<PlanDefinition[]>([])
  const [plansLoading, setPlansLoading] = useState(true)
  const [plansError, setPlansError] = useState<string | null>(null)
  const [studioView, setStudioView] = useState<'preview' | 'snippet'>('preview')
  const [copied, setCopied] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [launchState, setLaunchState] = useState<PublicLaunchState | null>(null)
  const [launchFetchedPerfMs, setLaunchFetchedPerfMs] = useState(0)
  const [countdownSec, setCountdownSec] = useState<number | null>(null)
  const [bannerDismissed, setBannerDismissed] = useState(false)
  const [showLaunchOverlay, setShowLaunchOverlay] = useState(false)

  useEffect(() => {
    let active = true
    const syncLaunch = async () => {
      const { state, fetchedAtPerfMs } = await fetchPublicLaunchState()
      if (!active || !state) return
      setLaunchState(state)
      setLaunchFetchedPerfMs(fetchedAtPerfMs)
      if (state.phase === 'prelaunch') {
        const rem = Math.max(
          0,
          Math.floor((Date.parse(state.launchAtUtc) - Date.parse(state.serverNowUtc)) / 1000),
        )
        setCountdownSec(rem)
      } else {
        setCountdownSec(null)
      }
      if (state.phase === 'launched' && state.showLiveExperience) {
        try {
          if (!window.sessionStorage.getItem('devans_iq_official_launch_seen_v1')) {
            window.sessionStorage.setItem('devans_iq_official_launch_seen_v1', '1')
            setShowLaunchOverlay(true)
          }
        } catch {
          setShowLaunchOverlay(true)
        }
      }
    }
    void syncLaunch()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!launchState) return

    // While waiting before 18:50 IST, schedule exact handoff at 18:50 IST
    if (launchState.phase === 'scheduled') {
      const waitMs = Math.max(
        1000,
        Date.parse(launchState.prelaunchAtUtc) -
          Date.parse(launchState.serverNowUtc) -
          (performance.now() - launchFetchedPerfMs),
      )
      const timer = window.setTimeout(() => {
        void fetchPublicLaunchState().then(({ state, fetchedAtPerfMs }) => {
          if (!state) return
          setLaunchState(state)
          setLaunchFetchedPerfMs(fetchedAtPerfMs)
          setBannerDismissed(false)
          if (state.phase === 'prelaunch') {
            setCountdownSec(
              Math.max(
                0,
                Math.floor((Date.parse(state.launchAtUtc) - Date.parse(state.serverNowUtc)) / 1000),
              ),
            )
          } else if (state.phase === 'launched' && state.showLiveExperience) {
            try {
              if (!window.sessionStorage.getItem('devans_iq_official_launch_seen_v1')) {
                window.sessionStorage.setItem('devans_iq_official_launch_seen_v1', '1')
                setShowLaunchOverlay(true)
              }
            } catch {
              setShowLaunchOverlay(true)
            }
          }
        })
      }, Math.min(waitMs, 2_147_483_647))
      return () => window.clearTimeout(timer)
    }

    if (launchState.phase !== 'prelaunch') return
    const timer = window.setInterval(() => {
      const elapsedSec = Math.floor((performance.now() - launchFetchedPerfMs) / 1000)
      const baseRem = Math.floor(
        (Date.parse(launchState.launchAtUtc) - Date.parse(launchState.serverNowUtc)) / 1000,
      )
      const nextRem = Math.max(0, baseRem - elapsedSec)
      setCountdownSec(nextRem)
      if (nextRem === 0) {
        window.clearInterval(timer)
        void fetchPublicLaunchState().then(({ state, fetchedAtPerfMs }) => {
          if (!state) return
          setLaunchState(state)
          setLaunchFetchedPerfMs(fetchedAtPerfMs)
          setBannerDismissed(false)
          if (state.phase === 'launched' && state.showLiveExperience) {
            try {
              if (!window.sessionStorage.getItem('devans_iq_official_launch_seen_v1')) {
                window.sessionStorage.setItem('devans_iq_official_launch_seen_v1', '1')
                setShowLaunchOverlay(true)
              }
            } catch {
              setShowLaunchOverlay(true)
            }
          }
        })
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [launchState, launchFetchedPerfMs])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setPrefersReducedMotion(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const loadPublicPlans = () => {
    setPlansLoading(true)
    setPlansError(null)
    fetchPublicPlanDefinitions()
      .then((rows) => {
        setPlans(rows)
        setPlansLoading(false)
      })
      .catch((err: unknown) => {
        setPlansError(err instanceof Error ? err.message : 'Unable to load plans')
        setPlansLoading(false)
      })
  }

  useEffect(() => {
    let active = true
    Promise.resolve()
      .then(() => fetchPublicPlanDefinitions())
      .then((rows) => {
        if (!active) return
        setPlans(rows)
        setPlansLoading(false)
      })
      .catch((err: unknown) => {
        if (!active) return
        setPlansError(err instanceof Error ? err.message : 'Unable to load plans')
        setPlansLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  // Hero mouse parallax via ref transform (zero React re-renders, zero Framer runtime)
  const heroHandRef = useRef<HTMLDivElement>(null)

  const handleHeroMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || !heroHandRef.current) return
    const rect = e.currentTarget.getBoundingClientRect()
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1))
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1))
    heroHandRef.current.style.transform = `translate3d(${(nx * 8).toFixed(2)}px, ${(ny * 8).toFixed(2)}px, 0) rotate(${(nx * 2).toFixed(2)}deg)`
  }

  const handleHeroMouseLeave = () => {
    if (heroHandRef.current) {
      heroHandRef.current.style.transform = 'translate3d(0px, 0px, 0) rotate(0deg)'
    }
  }

  // Mobile Phone Live Streaming Simulation on scroll-in or chip switch
  const phoneRef = useRef<HTMLDivElement>(null)
  const [phoneInView, setPhoneInView] = useState(false)
  useEffect(() => {
    const el = phoneRef.current
    if (!el) return
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setPhoneInView(true)
          obs.disconnect()
        }
      },
      { threshold: 0.3 },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  const currentMobile = mobileSuggestions[mobileChipIdx]
  const mobileWords = currentMobile.answer.split(' ')
  const [chatState, setChatState] = useState<{
    chipIdx: number
    phase: 'idle' | 'typing' | 'streaming' | 'done'
    count: number
  }>({ chipIdx: 0, phase: 'idle', count: 0 })

  useEffect(() => {
    if (!phoneInView || prefersReducedMotion) return

    let intervalId: ReturnType<typeof setInterval> | null = null
    const startTimer = setTimeout(() => {
      setChatState({ chipIdx: mobileChipIdx, phase: 'typing', count: 0 })
    }, 0)
    const typingTimer = setTimeout(() => {
      let idx = 0
      setChatState({ chipIdx: mobileChipIdx, phase: 'streaming', count: 0 })
      intervalId = setInterval(() => {
        idx += 1
        setChatState({
          chipIdx: mobileChipIdx,
          phase: idx >= mobileWords.length ? 'done' : 'streaming',
          count: idx,
        })
        if (idx >= mobileWords.length && intervalId) {
          clearInterval(intervalId)
        }
      }, 42)
    }, 800)

    return () => {
      clearTimeout(startTimer)
      clearTimeout(typingTimer)
      if (intervalId) clearInterval(intervalId)
    }
  }, [phoneInView, mobileChipIdx, prefersReducedMotion, mobileWords.length])

  const chatPhase = prefersReducedMotion
    ? 'done'
    : chatState.chipIdx === mobileChipIdx
      ? chatState.phase
      : 'typing'
  const streamCount = prefersReducedMotion
    ? mobileWords.length
    : chatState.chipIdx === mobileChipIdx
      ? chatState.count
      : 0

  // Lightweight passive rAF scroll progress bar & desktop Studio tilt (no forced mobile reflow)
  const scrollBarRef = useRef<HTMLDivElement>(null)
  const studioWindowRef = useRef<HTMLDivElement>(null)
  const studioCardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (prefersReducedMotion) return
    let rafId = 0
    const updateScroll = () => {
      rafId = 0
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      const ratio = Math.max(0, Math.min(1, window.scrollY / maxScroll))
      if (scrollBarRef.current) {
        scrollBarRef.current.style.transform = `scaleX(${ratio})`
      }
      if (studioCardRef.current && studioWindowRef.current && window.innerWidth >= 1024) {
        const rect = studioWindowRef.current.getBoundingClientRect()
        const progress = Math.max(0, Math.min(1, (window.innerHeight - rect.top) / (window.innerHeight * 0.65)))
        const deg = (1 - progress) * 6
        studioCardRef.current.style.transform = `rotateX(${deg.toFixed(2)}deg)`
      }
    }
    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(updateScroll)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [prefersReducedMotion])

  const currentPrompt = advancedCards[activePromptIdx]

  const handleCardSpotlight = (e: MouseEvent<HTMLButtonElement>) => {
    if (prefersReducedMotion) return
    const rect = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--spot-x', `${e.clientX - rect.left}px`)
    e.currentTarget.style.setProperty('--spot-y', `${e.clientY - rect.top}px`)
  }

  const copySnippet = async () => {
    try {
      await navigator.clipboard.writeText(EMBED_SNIPPET)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#04060B] text-[#F8FAFC] selection:bg-[#22D3EE]/30">
      {showLaunchOverlay && (
        <Suspense fallback={null}>
          <LaunchAnimation
            open={showLaunchOverlay}
            mode="public"
            onClose={() => setShowLaunchOverlay(false)}
          />
        </Suspense>
      )}

      {/* Server-synchronized Pre-Launch (16:50–19:00 IST) / Official Live (>= 19:00 IST) Announcement */}
      {!bannerDismissed && launchState && (launchState.showPrelaunchBanner || launchState.showLiveAnnouncement) && (
        <aside
          aria-live="polite"
          className="fixed inset-x-3 bottom-4 z-40 mx-auto max-w-2xl rounded-2xl border border-[#22D3EE]/35 bg-[#080D18]/92 px-4 py-3 shadow-[0_20px_60px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:px-5"
        >
          <div className="flex items-center justify-between gap-3">
            {launchState.showPrelaunchBanner ? (
              <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#22D3EE] uppercase sm:text-sm">
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    <span>WE ARE GOING LIVE AT 19:00 IST — IN 10 MINUTES.</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8] sm:text-xs">
                    A new era of intelligent conversations begins shortly. Stay on this page for the live reveal.
                  </p>
                </div>
                {countdownSec !== null && (
                  <div className="rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 font-mono text-xs font-semibold text-[#F8FAFC]">
                    T-{formatRemainingHms(countdownSec)}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-emerald-300 uppercase sm:text-sm">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                    <span>WE ARE LIVE — DEVANS IQ IS OFFICIALLY LIVE.</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8] sm:text-xs">
                    Intelligence Behind Every Conversation.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLaunchOverlay(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#7C5CFC] to-[#22D3EE] px-3.5 py-1.5 text-xs font-semibold text-white transition-transform hover:scale-[1.03] cursor-pointer"
                >
                  <Play className="h-3 w-3" /> Watch Launch
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="Dismiss announcement"
              className="rounded-lg p-1.5 text-[#94A3B8] transition-colors hover:bg-white/10 hover:text-[#F8FAFC] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </aside>
      )}

      {/* Top Scroll Progress Bar */}
      <div
        ref={scrollBarRef}
        aria-hidden="true"
        style={{ transform: 'scaleX(0)' }}
        className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] origin-left bg-gradient-to-r from-[#7C5CFC] via-[#22D3EE] to-[#7C5CFC] shadow-[0_0_12px_rgba(34,211,238,0.55)]"
      />
      {/* Top Centered Pill / Minimal Header + Framed Hero (fits cleanly inside 1st viewport screen) */}
      <div className="mx-auto max-w-7xl px-3 pt-2.5 pb-2 sm:px-6 sm:pt-4 lg:px-8">
        <div
          onMouseMove={handleHeroMouseMove}
          onMouseLeave={handleHeroMouseLeave}
          className="relative flex min-h-[calc(100svh-1.25rem)] flex-col overflow-hidden rounded-[24px] border border-white/[0.1] bg-[#060B16] shadow-[0_30px_90px_rgba(0,0,0,0.75)] sm:min-h-[calc(100svh-2rem)] sm:rounded-[28px] lg:max-h-[820px]"
        >
          {/* Cobalt & Violet Atmospheric Radial Glow (breathing pulse) */}
          <div className="animate-glow-breathe pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_50%_42%,rgba(37,99,235,0.42),rgba(124,92,252,0.16)_48%,transparent_78%)]" />

          {/* Embedded Top Navbar */}
          <header className="relative z-20 flex h-14 shrink-0 items-center justify-between px-4 sm:h-15 sm:px-8">
            <Link to="/" className="focus:outline-none">
              <BrandLogo />
            </Link>

            <nav className="hidden items-center gap-7 text-xs font-medium text-[#CBD5E1] md:flex" aria-label="Primary">
              <a href="#grounded" className="transition-colors hover:text-white">
                Features
              </a>
              <a href="#advanced-rag" className="transition-colors hover:text-white">
                Advanced RAG
              </a>
              <a href="#studio" className="transition-colors hover:text-white">
                Studio
              </a>
              <a href="#pricing" className="transition-colors hover:text-white">
                Pricing
              </a>
              <a href="#faq" className="transition-colors hover:text-white">
                FAQ
              </a>
            </nav>

            <div className="flex items-center gap-2.5">
              <Link
                to="/login"
                className="hidden rounded-full border border-white/15 bg-black/30 px-4 py-1.5 text-xs font-medium text-[#F8FAFC] transition-colors hover:bg-white/10 sm:inline-flex"
              >
                Launch App
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="rounded-lg p-2 text-[#CBD5E1] hover:bg-white/10 md:hidden"
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </header>

          {mobileMenuOpen && (
            <div className="relative z-20 border-y border-white/10 bg-[#050811]/95 px-5 py-4 md:hidden">
              <nav className="flex flex-col space-y-3 text-sm text-[#CBD5E1]" aria-label="Mobile menu">
                <a href="#grounded" onClick={() => setMobileMenuOpen(false)}>Features</a>
                <a href="#advanced-rag" onClick={() => setMobileMenuOpen(false)}>Advanced RAG</a>
                <a href="#studio" onClick={() => setMobileMenuOpen(false)}>Studio</a>
                <a href="#pricing" onClick={() => setMobileMenuOpen(false)}>Pricing</a>
                <a href="#faq" onClick={() => setMobileMenuOpen(false)}>FAQ</a>
                <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="font-semibold text-[#22D3EE]">
                  Launch App / Log in →
                </Link>
              </nav>
            </div>
          )}

          {/* Hero Stage: DEVANS IQ legible above, robotic hand rising cleanly with zero seam, CTA on z-20 */}
          <div className="relative flex flex-1 flex-col justify-between px-4 pt-3 pb-5 sm:px-10 sm:pt-4 sm:pb-7">
            {/* Upper Brand Display Title (renders immediately for fast FCP/LCP & zero layout shift) */}
            <div className="relative z-[5] flex select-none justify-center pt-2 sm:pt-3">
              <h1
                aria-label="DEVANS IQ — Intelligence Behind Every Conversation"
                className="font-pixel whitespace-nowrap text-center text-[clamp(2.4rem,10.8vw,7.4rem)] leading-[0.92] font-bold tracking-tight text-[#8BB8FF] drop-shadow-[0_0_40px_rgba(37,99,235,0.45)]"
              >
                DEVANS IQ
              </h1>
            </div>

            {/* Bottom-Anchored Cybernetic Hand with parallax + 5s float + seamless mask */}
            <div
              ref={heroHandRef}
              className="pointer-events-none absolute inset-x-0 bottom-20 z-10 flex justify-center transition-transform duration-200 ease-out sm:bottom-0"
            >
              <div className="animate-hero-float">
                <img
                  src="/images/hero-hand.webp"
                  alt="Sculptural chrome cybernetic hand illuminated in cobalt and cyan light representing DEVANS IQ assistant orchestration"
                  width={840}
                  height={630}
                  fetchPriority="high"
                  decoding="async"
                  className="hero-hand-blend aspect-[4/3] w-[min(108vw,420px)] max-w-none shrink-0 object-cover sm:h-[58svh] sm:max-h-[430px] sm:w-auto lg:h-[64svh] lg:max-h-[495px]"
                />
              </div>
            </div>

            {/* Subtle Bottom Vignette so tagline & CTA stay crisp over wrist */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[15] h-32 bg-gradient-to-t from-[#060B16] via-[#060B16]/85 to-transparent sm:h-32 sm:via-[#060B16]/75" />

            {/* Bottom Left Tagline + Bottom Right Pill CTA */}
            <div className="relative z-20 mt-auto flex shrink-0 flex-col items-start justify-between gap-3 pt-4 sm:flex-row sm:items-end">
              <div>
                <p className="max-w-xs text-sm leading-snug font-medium text-[#F8FAFC] sm:text-lg">
                  Intelligence Behind Every Conversation.
                </p>
                <p className="mt-0.5 text-[11px] text-[#94A3B8] sm:text-xs">
                  Train, customize &amp; deploy AI chatbots on your website in two lines.
                </p>
              </div>

              <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
                <Link
                  to="/signup"
                  className="group inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-2 text-xs font-semibold text-[#050811] shadow-lg transition-all duration-200 hover:scale-[1.02] hover:shadow-[0_0_26px_rgba(34,211,238,0.45)] sm:w-auto sm:py-2.5 sm:text-sm"
                >
                  Try DEVANS IQ Free
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#050811]/10 transition-transform duration-200 group-hover:translate-x-[3px] group-hover:-translate-y-[3px]">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section 2: GET GROUNDED — Mobile Shadow DOM Widget Mockup */}
        <section id="grounded" className="grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-12 lg:gap-12 lg:py-28">
          {/* Left on desktop, second on mobile/tablet: Glowing Cobalt Card holding Phone Mockup */}
          <div
            ref={phoneRef}
            className="order-2 relative flex justify-center lg:order-1 lg:col-span-6"
          >
            <Reveal y={20} durationMs={500} className="w-full flex justify-center">
            <div className="relative w-full max-w-md rounded-3xl bg-[radial-gradient(circle_at_50%_40%,rgba(37,99,235,0.45),rgba(17,24,39,0.85)_72%)] p-4 sm:p-7 border border-white/[0.08]">
              {/* iPhone Bezel Mockup */}
              <div className="mx-auto overflow-hidden rounded-[34px] border-[5px] border-[#1E293B] bg-[#070B14] shadow-2xl">
                {/* Status Bar & Dynamic Notch */}
                <div className="flex items-center justify-between px-6 pt-3 pb-2 text-[10px] font-medium text-[#CBD5E1]">
                  <span>9:41</span>
                  <div className="h-3.5 w-20 rounded-full bg-black" />
                  <span>5G •••</span>
                </div>

                <div className="space-y-4 px-4 pt-2 pb-5">
                  <div className="flex items-center justify-between">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#7C5CFC]/25 text-xs font-bold text-[#22D3EE]">
                      D
                    </div>
                    <span className="rounded-full border border-[#22D3EE]/30 bg-[#22D3EE]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#22D3EE]">
                      Shadow DOM Live
                    </span>
                  </div>

                  <div>
                    <div className="text-base font-semibold text-[#F8FAFC]">Hi, Business Owner!</div>
                    <div className="text-[11px] text-[#94A3B8]">
                      Ready to test grounded knowledge answers?
                    </div>
                  </div>

                  {/* Interactive Chips inside Mobile Mockup */}
                  <div className="flex flex-wrap gap-1.5">
                    {mobileSuggestions.map((s, idx) => (
                      <button
                        key={s.chip}
                        type="button"
                        onClick={() => setMobileChipIdx(idx)}
                        className={`rounded-lg border px-2.5 py-1 text-[10px] transition-colors cursor-pointer ${
                          mobileChipIdx === idx
                            ? 'border-[#22D3EE] bg-[#22D3EE]/15 text-[#F8FAFC]'
                            : 'border-white/10 bg-white/[0.04] text-[#94A3B8] hover:text-[#F8FAFC]'
                        }`}
                      >
                        {s.chip}
                      </button>
                    ))}
                  </div>

                  {/* Live Reply Bubble inside Phone (typing -> word stream -> spring citation) */}
                  <div className="min-h-[104px] rounded-xl border border-white/[0.08] bg-[#111827] p-3 text-[11px] leading-relaxed">
                    <div className="font-medium text-[#22D3EE]">{currentMobile.question}</div>
                    {chatPhase === 'typing' || chatPhase === 'idle' ? (
                      <div className="mt-2.5 flex items-center gap-1.5" role="status" aria-label="Assistant typing">
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#22D3EE] [animation-delay:0ms]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#22D3EE] [animation-delay:150ms]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#22D3EE] [animation-delay:300ms]" />
                      </div>
                    ) : (
                      <>
                        <p className="mt-1 text-[#CBD5E1]">
                          {mobileWords.slice(0, streamCount).join(' ')}
                        </p>
                        {chatPhase === 'done' && (
                          <div className="animate-prompt-enter mt-2 inline-flex items-center gap-1 rounded bg-[#182235] px-2 py-0.5 text-[9px] text-[#94A3B8]">
                            <Database className="h-2.5 w-2.5 text-[#22D3EE]" /> {currentMobile.source}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Bottom 2 Visual Cards inside Phone (independent offset floats 4s and 4.8s) */}
                  <div>
                    <div className="mb-2 flex items-center justify-between text-[10px] text-[#94A3B8]">
                      <span>Indexed Modules</span>
                      <span className="text-[#22D3EE]">pgvector</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0B1220]">
                        <div className="animate-float-card-a">
                          <img
                            src="/images/corner-docs.webp"
                            alt="3D translucent knowledge document layers"
                            width={480}
                            height={480}
                            loading="lazy"
                            decoding="async"
                            className="h-24 w-full object-cover"
                          />
                        </div>
                        <div className="px-2 py-1.5 text-[10px] font-medium text-[#F8FAFC]">
                          Docs &amp; URLs
                        </div>
                      </div>
                      <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0B1220]">
                        <div className="animate-float-card-b">
                          <img
                            src="/images/corner-bot.webp"
                            alt="3D AI assistant core sphere"
                            width={480}
                            height={480}
                            loading="lazy"
                            decoding="async"
                            className="h-24 w-full object-cover"
                          />
                        </div>
                        <div className="px-2 py-1.5 text-[10px] font-medium text-[#F8FAFC]">
                          AI Persona
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            </Reveal>
          </div>

          {/* Right on desktop, first on mobile/tablet: Pixel Heading + Copy + White Pill CTA */}
          <div className="order-1 space-y-5 lg:order-2 lg:col-span-6">
            <h2 className="font-pixel text-[clamp(2.15rem,8vw,3.75rem)] leading-[0.95] font-bold tracking-tight text-[#7DAEFF]">
              <Reveal as="span" x={-16} y={0} className="inline-block">
                GET
              </Reveal>
              <br />
              <Reveal as="span" x={16} y={0} delayMs={80} className="inline-block">
                GROUNDED
              </Reveal>
            </h2>
            <h3 className="text-xl font-semibold text-[#F8FAFC] sm:text-2xl">
              <AssembleWords text="DEVANS IQ — Everything your team needs for customer AI" delayBase={0.12} />
            </h3>
            <Reveal
              as="p"
              y={12}
              delayMs={180}
              className="max-w-lg text-sm leading-relaxed text-[#94A3B8] sm:text-base"
            >
              Ingest website URLs, PDFs, DOCX, TXT, Markdown, CSV files, and Q&amp;A pairs into an
              isolated vector knowledge base. Every chatbot streams grounded answers with real
              citations and follows strict fallback rules when information isn&apos;t present.
            </Reveal>
            <div className="flex flex-wrap gap-2 pt-1 text-xs text-[#CBD5E1]">
              {['Website Crawling (SSRF Safe)', 'PDF & DOCX', 'Q&A Pairs', 'Zero CSS Leakage'].map(
                (tag, idx) => (
                  <Reveal
                    key={tag}
                    as="span"
                    y={10}
                    scale={0.94}
                    delayMs={180 + idx * 50}
                    durationMs={340}
                    className="rounded-full border border-white/10 bg-[#111827] px-3 py-1"
                  >
                    {tag}
                  </Reveal>
                ),
              )}
            </div>
            <Reveal y={10} delayMs={280} durationMs={380} className="pt-2">
              <Link
                to="/signup"
                className="group inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#050811] transition-all hover:scale-[1.02] hover:shadow-[0_0_20px_rgba(34,211,238,0.35)] sm:text-sm"
              >
                Create Workspace <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </Reveal>
          </div>
        </section>

        {/* Section 3: ADVANCED RAG — Left Copy + Right 2x2 Frosted Cobalt Cards */}
        <section id="advanced-rag" className="grid items-center gap-10 border-t border-white/[0.06] py-14 sm:py-20 lg:grid-cols-12 lg:gap-12 lg:py-28">
          <div className="space-y-5 lg:col-span-5">
            <h2 className="font-pixel text-[clamp(2.15rem,8vw,3.75rem)] leading-[0.95] font-bold tracking-tight text-[#7DAEFF]">
              <Reveal as="span" x={-16} y={0} className="inline-block">
                ADVANCED
              </Reveal>
              <br />
              <Reveal as="span" x={16} y={0} delayMs={80} className="inline-block">
                RAG
              </Reveal>
            </h2>
            <h3 className="text-xl font-semibold text-[#F8FAFC] sm:text-2xl">
              <AssembleWords text="Create, train & deploy with DEVANS IQ" delayBase={0.1} />
            </h3>
            <Reveal
              as="p"
              y={12}
              delayMs={160}
              className="text-sm leading-relaxed text-[#94A3B8] sm:text-base"
            >
              From instant policy lookups to multi-tenant support orchestration, DEVANS IQ pairs fast
              Groq streaming with PostgreSQL Row Level Security and atomic monthly quotas. Click any
              card to preview how grounded citations work.
            </Reveal>
            <Reveal y={10} delayMs={240} durationMs={380} className="pt-2">
              <Link
                to="/signup"
                className="group inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#050811] transition-all hover:scale-[1.02] hover:shadow-[0_0_20px_rgba(34,211,238,0.35)] sm:text-sm"
              >
                Start Building <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </Reveal>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-3xl border border-white/[0.08] bg-[radial-gradient(circle_at_70%_30%,rgba(37,99,235,0.42),rgba(10,16,32,0.95)_75%)] p-5 sm:p-6">
              <div className="grid gap-3.5 sm:grid-cols-2">
                {advancedCards.map((card, idx) => {
                  const active = activePromptIdx === idx
                  return (
                    <Reveal key={card.id} y={18} delayMs={idx * 70}>
                    <button
                      type="button"
                      onClick={() => setActivePromptIdx(idx)}
                      onMouseMove={handleCardSpotlight}
                      className={`group relative flex h-full w-full min-h-[112px] flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left transition-colors cursor-pointer sm:min-h-[145px] ${
                        active
                          ? 'border-[#22D3EE]/70 bg-[#0D2149]/90 shadow-[0_0_24px_rgba(34,211,238,0.18)]'
                          : 'border-white/[0.1] bg-[#09152E]/80 hover:border-white/25'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                        style={{
                          background:
                            'radial-gradient(220px circle at var(--spot-x, 50%) var(--spot-y, 50%), rgba(34,211,238,0.18), rgba(124,92,252,0.08) 45%, transparent 75%)',
                        }}
                      />
                      <div className="relative z-10 space-y-2.5">
                        <Sparkles className={`h-4 w-4 ${active ? 'text-[#22D3EE]' : 'text-[#7DAEFF]'}`} />
                        <p className="text-xs leading-relaxed font-medium text-[#E2E8F0]">
                          {card.prompt}
                        </p>
                      </div>
                      <span className="relative z-10 text-[10px] font-medium text-[#94A3B8]">
                        DEVANS IQ
                      </span>
                    </button>
                    </Reveal>
                  )
                })}
              </div>

              {/* Grounded Output Bar below 2x2 grid (cross-fade + slide transition) */}
              <div className="mt-4 min-h-[96px] rounded-2xl border border-white/[0.1] bg-[#060B16]/90 p-4 text-xs">
                <div key={currentPrompt.id} className="animate-prompt-enter">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#22D3EE]">
                    <span className="font-semibold">Simulated Grounded Output</span>
                    <span className="rounded bg-[#111827] px-2 py-0.5 font-mono text-[10px] text-[#94A3B8]">
                      {currentPrompt.cite}
                    </span>
                  </div>
                  <p className="mt-2 leading-relaxed text-[#CBD5E1]">{currentPrompt.reply}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Desktop Studio Showcase + 4 Corner 3D Cards — sized to fit 1 screen cleanly */}
        <section
          id="studio"
          className="relative flex flex-col justify-center border-t border-white/[0.06] py-10 sm:py-12 lg:min-h-[calc(100svh-1rem)] lg:py-10"
        >
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl lg:text-4xl">
              <AssembleWords text="New business horizons with Multi-Tenant Studio" />
            </h2>
            <Reveal
              as="p"
              y={12}
              delayMs={150}
              className="mt-2.5 text-xs leading-relaxed text-[#94A3B8] sm:text-sm"
            >
              Configure chatbot behaviour, appearance, domain allowlists, analytics, and audit logs in
              one lightweight workspace control plane.
            </Reveal>
          </div>

          <div ref={studioWindowRef} className="relative mx-auto mt-6 w-full max-w-5xl sm:mt-8 lg:mt-10 lg:px-6 xl:px-0">
            {/* 4 Tilted Visual Corner Cards assembling inward into place on scroll + scale-up on hover */}
            <div className="pointer-events-none hidden lg:block">
              <Reveal
                x={-24}
                y={-16}
                scale={0.92}
                rotStart={-14}
                rotEnd={-6}
                delayMs={80}
                durationMs={520}
                className="pointer-events-auto absolute -top-6 -left-2 z-20 w-32 xl:-top-7 xl:-left-8 xl:w-40"
              >
                <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#080D18] shadow-2xl transition-transform duration-300 ease-out hover:scale-[1.06]">
                  <img src="/images/corner-docs.webp" alt="3D knowledge vectors" width={480} height={480} loading="lazy" decoding="async" className="h-20 w-full object-cover xl:h-24" />
                  <div className="px-2.5 py-1.5 text-[10px] font-medium text-[#CBD5E1] xl:text-[11px]">Vector Knowledge</div>
                </div>
              </Reveal>
              <Reveal
                x={24}
                y={-16}
                scale={0.92}
                rotStart={14}
                rotEnd={6}
                delayMs={140}
                durationMs={520}
                className="pointer-events-auto absolute -top-6 -right-2 z-20 w-32 xl:-top-7 xl:-right-8 xl:w-40"
              >
                <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#080D18] shadow-2xl transition-transform duration-300 ease-out hover:scale-[1.06]">
                  <img src="/images/corner-bot.webp" alt="3D assistant hardware orb" width={480} height={480} loading="lazy" decoding="async" className="h-20 w-full object-cover xl:h-24" />
                  <div className="px-2.5 py-1.5 text-[10px] font-medium text-[#CBD5E1] xl:text-[11px]">Custom Studio Bot</div>
                </div>
              </Reveal>
              <Reveal
                x={-24}
                y={16}
                scale={0.92}
                rotStart={-4}
                rotEnd={3}
                delayMs={200}
                durationMs={520}
                className="pointer-events-auto absolute -bottom-6 -left-2 z-20 w-32 xl:-bottom-7 xl:-left-8 xl:w-40"
              >
                <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#080D18] shadow-2xl transition-transform duration-300 ease-out hover:scale-[1.06]">
                  <img src="/images/corner-shield.webp" alt="3D sapphire tenant shield" width={480} height={480} loading="lazy" decoding="async" className="h-20 w-full object-cover xl:h-24" />
                  <div className="px-2.5 py-1.5 text-[10px] font-medium text-[#CBD5E1] xl:text-[11px]">RLS Isolation</div>
                </div>
              </Reveal>
              <Reveal
                x={24}
                y={16}
                scale={0.92}
                rotStart={4}
                rotEnd={-3}
                delayMs={260}
                durationMs={520}
                className="pointer-events-auto absolute -bottom-6 -right-2 z-20 w-32 xl:-bottom-7 xl:-right-8 xl:w-40"
              >
                <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#080D18] shadow-2xl transition-transform duration-300 ease-out hover:scale-[1.06]">
                  <img src="/images/corner-chart.webp" alt="3D analytics bars" width={480} height={480} loading="lazy" decoding="async" className="h-20 w-full object-cover xl:h-24" />
                  <div className="px-2.5 py-1.5 text-[10px] font-medium text-[#CBD5E1] xl:text-[11px]">Token Analytics</div>
                </div>
              </Reveal>
            </div>

            {/* Central Desktop macOS Window Frame (flattens from rotateX(6deg) -> 0deg on scroll) */}
            <div style={{ perspective: 1200 }}>
              <div
                ref={studioCardRef}
                className="relative z-10 overflow-hidden rounded-2xl border border-white/[0.14] bg-[#0B101B] shadow-[0_30px_100px_rgba(37,99,235,0.22)] transition-transform duration-150 ease-out will-change-transform"
              >
              {/* Window Title Bar */}
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#111827] px-3 py-2.5 sm:px-4 sm:py-3">
                <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                </div>
                <div className="max-w-[140px] truncate rounded-md border border-white/[0.06] bg-[#080D18] px-2.5 py-1 text-[10px] text-[#94A3B8] sm:max-w-none sm:px-4 sm:text-[11px]">
                  devans-iq.netlify.app/dashboard/chatbots
                </div>
                <div className="flex items-center gap-1 rounded-md border border-white/10 bg-[#080D18] p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setStudioView('preview')}
                    className={`rounded px-2 py-0.5 cursor-pointer ${
                      studioView === 'preview' ? 'bg-[#5B3DF5] text-white' : 'text-[#94A3B8]'
                    }`}
                  >
                    Studio UI
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudioView('snippet')}
                    className={`rounded px-2 py-0.5 cursor-pointer ${
                      studioView === 'snippet' ? 'bg-[#5B3DF5] text-white' : 'text-[#94A3B8]'
                    }`}
                  >
                    Embed
                  </button>
                </div>
              </div>

              {/* Window Body */}
              <div className="grid min-h-[260px] sm:min-h-[290px] md:grid-cols-12">
                {/* Mock App Sidebar */}
                <div className="hidden border-r border-white/[0.06] bg-[#080D18] p-4 md:col-span-3 md:flex md:flex-col md:justify-between">
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#111827] px-2.5 py-1.5 text-xs text-[#94A3B8]">
                      <Search className="h-3.5 w-3.5" /> Search workspace...
                    </div>
                    <div className="space-y-1 text-xs">
                      {[
                        { icon: Bot, label: 'My Chatbots', active: true },
                        { icon: Database, label: 'Knowledge Base' },
                        { icon: MessageSquare, label: 'Conversations' },
                        { icon: Users, label: 'Team & Roles' },
                        { icon: Settings, label: 'Settings & Audit' },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 ${
                            item.active
                              ? 'bg-[#7C5CFC]/20 text-[#F8FAFC]'
                              : 'text-[#94A3B8]'
                          }`}
                        >
                          <item.icon className="h-3.5 w-3.5" />
                          <span>{item.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/[0.06] bg-[#111827] p-2.5 text-[10px] text-[#94A3B8]">
                    Published snapshot stays locked while editing drafts.
                  </div>
                </div>

                {/* Mock Main Studio Area */}
                <div className="p-5 sm:p-7 md:col-span-9">
                  {studioView === 'preview' ? (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#22D3EE]/15 text-[#22D3EE]">
                            <Bot className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="text-xs font-semibold text-[#F8FAFC]">
                              Support Assistant • Sample Studio View
                            </div>
                            <div className="text-[11px] text-[#94A3B8]">
                              Draft Behaviour + Grounded RAG Preview
                            </div>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-medium text-emerald-300">
                          <span className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                          </span>
                          Published Snapshot Live
                        </span>
                      </div>

                      <div className="space-y-3 text-xs">
                        <div className="ml-auto max-w-md rounded-xl rounded-br-sm bg-[#1E293B] px-3.5 py-2.5 text-[#F8FAFC]">
                          Show customers how to install our support widget on any domain.
                        </div>
                        <div className="max-w-lg space-y-2.5 rounded-xl rounded-bl-sm border border-white/[0.08] bg-[#111827] p-4 text-[#CBD5E1]">
                          <p>
                            Add your allowed domain in Studio Deploy, publish your snapshot, and paste
                            the 2-line script before &lt;/body&gt;. No Groq key is ever sent to browsers.
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px]">
                            <span className="inline-flex items-center gap-1 rounded border border-[#22D3EE]/30 bg-[#22D3EE]/10 px-2 py-0.5 text-[#22D3EE]">
                              <FileText className="h-3 w-3" /> deployment-guide.pdf
                            </span>
                            <span className="inline-flex items-center gap-1 rounded border border-white/10 bg-[#080D18] px-2 py-0.5 text-[#94A3B8]">
                              <Globe className="h-3 w-3" /> Origin allowlisted
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
                          <Code2 className="h-4 w-4 text-[#22D3EE]" /> Two-Line Website Embed
                        </div>
                        <button
                          type="button"
                          onClick={copySnippet}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#111827] px-3 py-1.5 text-xs text-[#F8FAFC] hover:bg-white/10 cursor-pointer"
                        >
                          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                          {copied ? 'Copied' : 'Copy Snippet'}
                        </button>
                      </div>
                      <pre className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#060911] p-4 font-mono text-xs text-[#22D3EE]">
                        {EMBED_SNIPPET}
                      </pre>
                      <p className="text-xs text-[#94A3B8]">
                        Runs inside an isolated Shadow DOM (`~17 kB`) with IP &amp; chatbot rate limiting
                        and workspace-level monthly message/token enforcement.
                      </p>
                    </div>
                  )}
                </div>
              </div>
              </div>
            </div>

            {/* Mobile/Tablet Visual Grid Replacement for Corner Cards */}
            <div className="mt-6 grid grid-cols-2 gap-3 lg:hidden">
              {[
                { src: '/images/corner-docs.webp', label: 'Vector Knowledge' },
                { src: '/images/corner-bot.webp', label: 'Studio Behaviour' },
                { src: '/images/corner-shield.webp', label: 'RLS Isolation' },
                { src: '/images/corner-chart.webp', label: 'Token Analytics' },
              ].map((card) => (
                <div key={card.label} className="overflow-hidden rounded-xl border border-white/10 bg-[#0B101B]">
                  <img src={card.src} alt={card.label} width={480} height={480} loading="lazy" decoding="async" className="h-28 w-full object-cover" />
                  <div className="px-3 py-2 text-xs font-medium text-[#CBD5E1]">{card.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 5: PRICING — Deep Cobalt Watermark Matrix (like bottom-right VOXA panel) */}
        <section id="pricing" className="py-14 sm:py-20">
          <div className="relative overflow-hidden rounded-[24px] border border-white/[0.1] bg-[linear-gradient(180deg,#163F96_0%,#0B1D47_46%,#060C19_100%)] p-5 sm:rounded-[28px] sm:p-10 lg:p-12">
            {/* Watermark Pixel Display Word */}
            <Reveal
              y={18}
              durationMs={550}
              ariaHidden
              className="font-pixel pointer-events-none select-none text-[clamp(2.5rem,13vw,9.5rem)] leading-none font-bold tracking-wider text-white/[0.1]"
            >
              PRICING
            </Reveal>

            <div className="relative -mt-3 flex flex-col justify-between gap-4 sm:-mt-8 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-white sm:text-4xl">
                  <AssembleWords text="Simple INR plans verified server-side" delayBase={0.08} />
                </h2>
                <Reveal
                  as="p"
                  y={10}
                  delayMs={160}
                  className="mt-2 text-xs text-blue-100/75 sm:text-sm"
                >
                  All plan prices and monthly allowances load directly from PostgreSQL and are enforced server-side.
                </Reveal>
              </div>

              <div className="inline-flex self-start rounded-full border border-white/15 bg-black/25 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`rounded-full px-3.5 py-1.5 font-medium transition-colors cursor-pointer ${
                    billingCycle === 'monthly' ? 'bg-white text-[#050811]' : 'text-blue-100'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('annual')}
                  className={`rounded-full px-3.5 py-1.5 font-medium transition-colors cursor-pointer ${
                    billingCycle === 'annual' ? 'bg-white text-[#050811]' : 'text-blue-100'
                  }`}
                >
                  Annual (2 months free)
                </button>
              </div>
            </div>

            {plansLoading ? (
              <div className="mt-8 grid gap-4 sm:grid-cols-2 md:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-56 animate-pulse rounded-2xl border border-white/10 bg-black/25 p-4"
                  />
                ))}
              </div>
            ) : plansError || plans.length === 0 ? (
              <div className="mt-8 rounded-2xl border border-white/15 bg-black/30 p-6 text-center text-xs text-blue-100/80 sm:text-sm">
                <p>
                  {plansError
                    ? 'Live pricing catalog is currently unavailable from the database.'
                    : 'No active pricing plans found.'}
                </p>
                <button
                  type="button"
                  onClick={loadPublicPlans}
                  className="mt-3 inline-flex items-center rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-medium text-white hover:bg-white/15 cursor-pointer"
                >
                  Retry loading plans
                </button>
              </div>
            ) : (
              <>
                {/* Mobile Card Layout (< md) — Zero Horizontal Scroll */}
                <div className="mt-6 grid gap-3 sm:grid-cols-2 md:hidden">
                  {plans.map((plan) => {
                    const isPro = plan.tier === 'pro'
                    const pricePaise =
                      billingCycle === 'annual'
                        ? (plan.price_annual_paise ?? 0)
                        : (plan.price_monthly_paise ?? 0)
                    return (
                      <div
                        key={plan.tier}
                        className={`relative overflow-hidden rounded-2xl border p-4 ${
                          isPro
                            ? 'border-[#22D3EE]/50 bg-white/[0.12] shadow-[0_0_24px_rgba(34,211,238,0.12)]'
                            : 'border-white/15 bg-black/25'
                        }`}
                      >
                        {isPro && (
                          <span
                            aria-hidden="true"
                            className="pro-shimmer-ring pointer-events-none absolute inset-x-0 top-0 h-[2px]"
                          />
                        )}
                        <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
                          <div>
                            <div className="text-sm font-semibold text-white">{plan.name}</div>
                            <div className="mt-1 flex items-baseline gap-1">
                              <span className="text-xl font-bold text-white">
                                {formatInrFromPaise(pricePaise, plan.currency || 'INR')}
                              </span>
                              <span className="text-[11px] text-blue-200/75">
                                {plan.tier === 'free'
                                  ? 'forever'
                                  : billingCycle === 'annual'
                                    ? '/ year'
                                    : '/ month'}
                              </span>
                            </div>
                          </div>
                          {isPro && (
                            <span className="rounded-full bg-[#22D3EE]/15 px-2.5 py-0.5 text-[10px] font-medium text-[#22D3EE]">
                              Recommended
                            </span>
                          )}
                        </div>
                        <div className="mt-3 space-y-2 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-blue-100/75">Chatbots</span>
                            <span className="font-medium text-white">{plan.max_chatbots}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-blue-100/75">Messages / mo</span>
                            <span className="font-medium text-white">
                              {plan.monthly_messages.toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-blue-100/75">Tokens / mo</span>
                            <span className="font-medium text-white">
                              {formatTokenAllowance(plan.monthly_tokens)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-blue-100/75">Knowledge storage</span>
                            <span className="font-medium text-white">
                              {formatStorageAllowance(plan.max_knowledge_storage_mb)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-blue-100/75">Team members</span>
                            <span className="font-medium text-white">{plan.max_members}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-blue-100/75">Custom branding</span>
                            {plan.features?.customBranding ? (
                              <Check className="h-3.5 w-3.5 text-[#22D3EE]" />
                            ) : (
                              <span className="text-blue-200/45">—</span>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Matrix Table (>= md) */}
                <div className="mt-8 hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-white/15 text-blue-100">
                        <th className="py-4 pr-4 font-medium align-bottom">Plan Structure</th>
                        {plans.map((plan) => {
                          const isPro = plan.tier === 'pro'
                          const pricePaise =
                            billingCycle === 'annual'
                              ? (plan.price_annual_paise ?? 0)
                              : (plan.price_monthly_paise ?? 0)
                          return (
                            <th
                              key={plan.tier}
                              className={
                                isPro
                                  ? 'relative overflow-hidden rounded-t-xl border-x border-t border-[#22D3EE]/45 bg-white/[0.1] px-4 py-4 font-semibold text-white'
                                  : 'px-4 py-4 font-semibold'
                              }
                            >
                              {isPro && (
                                <span
                                  aria-hidden="true"
                                  className="pro-shimmer-ring pointer-events-none absolute inset-x-0 top-0 h-[3px]"
                                />
                              )}
                              <div className="flex items-center justify-between gap-2">
                                <span>{plan.name}</span>
                                {isPro && (
                                  <span className="text-[10px] font-medium text-[#22D3EE]">
                                    Recommended
                                  </span>
                                )}
                              </div>
                              <div className="mt-1.5 flex items-baseline gap-1">
                                <span className="text-xl font-bold text-white">
                                  {formatInrFromPaise(pricePaise, plan.currency || 'INR')}
                                </span>
                                <span className="text-[11px] font-normal text-blue-200/75">
                                  {plan.tier === 'free'
                                    ? 'forever'
                                    : billingCycle === 'annual'
                                      ? '/yr'
                                      : '/mo'}
                                </span>
                              </div>
                            </th>
                          )
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10 text-blue-50/90">
                      {[
                        {
                          label: 'AI Chatbots & Studio',
                          sub: 'Independent config, persona & Shadow DOM widget',
                          render: (p: PlanDefinition) => `${p.max_chatbots} chatbots`,
                        },
                        {
                          label: 'Monthly Messages',
                          sub: 'Atomic server-side reservation & enforcement',
                          render: (p: PlanDefinition) =>
                            `${p.monthly_messages.toLocaleString('en-IN')} / mo`,
                        },
                        {
                          label: 'Monthly AI Tokens',
                          sub: 'Groq streaming token allowance per workspace',
                          render: (p: PlanDefinition) =>
                            `${formatTokenAllowance(p.monthly_tokens)} / mo`,
                        },
                        {
                          label: 'Knowledge Storage',
                          sub: 'URLs, PDF, DOCX, TXT, MD, CSV & Q&A pairs',
                          render: (p: PlanDefinition) =>
                            formatStorageAllowance(p.max_knowledge_storage_mb),
                        },
                        {
                          label: 'Team Members (RBAC)',
                          sub: 'Owner, Admin & Member workspace seats',
                          render: (p: PlanDefinition) => `Up to ${p.max_members} seats`,
                        },
                        {
                          label: 'Groq AI Models',
                          sub: 'Configurable server-validated chat models',
                          render: (p: PlanDefinition) => `${p.allowed_models.length} model(s)`,
                        },
                        {
                          label: 'Custom Widget Branding',
                          sub: 'Hide DEVANS IQ footer & badge server-side',
                          render: (p: PlanDefinition) => Boolean(p.features?.customBranding),
                        },
                        {
                          label: 'Priority Support',
                          sub: 'Dedicated onboarding & priority response',
                          render: (p: PlanDefinition) => Boolean(p.features?.prioritySupport),
                        },
                      ].map((row) => (
                        <tr key={row.label}>
                          <td className="py-3.5 pr-4">
                            <div className="font-medium text-white">{row.label}</div>
                            <div className="text-[11px] text-blue-200/70">{row.sub}</div>
                          </td>
                          {plans.map((plan) => {
                            const val = row.render(plan)
                            const isPro = plan.tier === 'pro'
                            return (
                              <td
                                key={plan.tier}
                                className={`px-4 py-3.5 text-xs ${
                                  isPro
                                    ? 'border-x border-[#22D3EE]/35 bg-white/[0.08] font-medium text-white'
                                    : 'text-blue-100/85'
                                }`}
                              >
                                {typeof val === 'boolean' ? (
                                  val ? (
                                    <Check className="h-4 w-4 text-[#22D3EE]" />
                                  ) : (
                                    <span className="text-blue-200/45">—</span>
                                  )
                                ) : (
                                  val
                                )}
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
              <span className="text-xs text-blue-200/75">
                Start immediately on the Free workspace tier without card details.
              </span>
              <Link
                to="/signup"
                className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#050811] transition-transform hover:scale-[1.02]"
              >
                Create Free Workspace <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* Section 6: Compact FAQ */}
        <section id="faq" className="border-t border-white/[0.06] py-20">
          <div className="mx-auto max-w-3xl">
            <h2 className="font-pixel text-center text-2xl font-bold text-[#7DAEFF] sm:text-4xl">
              <AssembleWords text="FAQ" />
            </h2>
            <Reveal
              as="p"
              y={10}
              delayMs={80}
              durationMs={400}
              className="mt-2 text-center text-sm text-[#94A3B8]"
            >
              Security, architecture, and deployment answers
            </Reveal>
            <div className="mt-8 space-y-3">
              {faqs.map((faq, idx) => {
                const isOpen = openFaq === idx
                const panelId = `faq-panel-${idx}`
                return (
                  <Reveal
                    key={faq.q}
                    y={14}
                    delayMs={idx * 60}
                    durationMs={400}
                    className="rounded-2xl border border-white/[0.08] bg-[#0B101B]"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-medium text-[#F8FAFC] cursor-pointer"
                    >
                      {faq.q}
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#94A3B8] transition-transform duration-300 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    <div
                      id={panelId}
                      aria-hidden={!isOpen}
                      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                        isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="border-t border-white/[0.06] px-5 py-4 text-sm text-[#94A3B8]">
                          {faq.a}
                        </div>
                      </div>
                    </div>
                  </Reveal>
                )
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.08] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-5">
            <div className="md:col-span-2">
              <BrandLogo showTagline />
              <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#94A3B8]">
                Multi-tenant AI chatbot creation, training, and deployment platform built with
                PostgreSQL RLS isolation and server-side inference.
              </p>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#F8FAFC]">Product</div>
              <nav className="mt-3 flex flex-col space-y-2 text-xs text-[#94A3B8]" aria-label="Product footer links">
                <a href="#grounded" className="hover:text-[#F8FAFC]">Get Grounded</a>
                <a href="#advanced-rag" className="hover:text-[#F8FAFC]">Advanced RAG</a>
                <a href="#studio" className="hover:text-[#F8FAFC]">Studio</a>
                <a href="#pricing" className="hover:text-[#F8FAFC]">Pricing</a>
                <Link to="/login" className="hover:text-[#F8FAFC]">Launch App</Link>
              </nav>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#F8FAFC]">Resources</div>
              <nav className="mt-3 flex flex-col space-y-2 text-xs text-[#94A3B8]" aria-label="Resources footer links">
                <Link to="/guides/add-ai-chatbot-to-website" className="hover:text-[#F8FAFC]">Website Embed Guide</Link>
                <Link to="/use-cases/ecommerce-chatbot" className="hover:text-[#F8FAFC]">E-Commerce Support</Link>
                <Link to="/use-cases/agency-multi-tenant" className="hover:text-[#F8FAFC]">Agency Multi-Tenant</Link>
              </nav>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#F8FAFC]">Legal</div>
              <nav className="mt-3 flex flex-col space-y-2 text-xs text-[#94A3B8]" aria-label="Legal footer links">
                <Link to="/privacy" className="hover:text-[#F8FAFC]">Privacy Policy</Link>
                <Link to="/terms" className="hover:text-[#F8FAFC]">Terms of Service</Link>
                <Link to="/cookie-policy" className="hover:text-[#F8FAFC]">Cookie Policy</Link>
                <Link to="/refund-policy" className="hover:text-[#F8FAFC]">Refund &amp; Cancellation</Link>
                <Link to="/data-retention" className="hover:text-[#F8FAFC]">Data Retention</Link>
              </nav>
            </div>
          </div>

          <div className="mt-10 flex flex-col justify-between gap-2 border-t border-white/[0.06] pt-6 text-xs text-[#94A3B8] sm:flex-row">
            <span>© {CURRENT_YEAR} DEVANS IQ. Pre-launch production candidate.</span>
            <span>Legal entity &amp; contact placeholders marked for owner confirmation before launch.</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
