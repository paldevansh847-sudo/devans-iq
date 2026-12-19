import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion'
import {
  ArrowUpRight,
  Bot,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Database,
  FileText,
  Globe,
  Menu,
  MessageSquare,
  Search,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'
import {
  fetchPublicPlanDefinitions,
  formatInrFromPaise,
  formatStorageAllowance,
  formatTokenAllowance,
} from '@/lib/pricing'
import { usePageMeta } from '@/lib/seo'
import type { PlanDefinition } from '@/types/business'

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

const HERO_CHARS = 'DEVANS IQ'.split('')
const CURRENT_YEAR = new Date().getFullYear()

function AssembleWords({ text, delayBase = 0 }: { text: string; delayBase?: number }) {
  const words = text.split(' ')
  return (
    <>
      {words.map((word, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          className="inline-block"
          initial={{ opacity: 0, y: 14, scale: 0.96 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{
            duration: 0.42,
            delay: delayBase + idx * 0.045,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          {word}
          {idx < words.length - 1 ? '\u00A0' : ''}
        </motion.span>
      ))}
    </>
  )
}

export function LandingPage() {
  usePageMeta({
    title: 'DEVANS IQ — Intelligence Behind Every Conversation',
    description:
      'Build, train, customize, and deploy production-ready AI chatbots grounded in your business knowledge with zero exposed API keys.',
    canonicalPath: '/',
  })

  const prefersReducedMotion = useReducedMotion()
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

  // Hero mouse parallax (zero React re-renders)
  const mouseX = useMotionValue(0)
  const mouseY = useMotionValue(0)
  const handShiftX = useSpring(useTransform(mouseX, [-1, 1], [-8, 8]), { stiffness: 160, damping: 24 })
  const handShiftY = useSpring(useTransform(mouseY, [-1, 1], [-8, 8]), { stiffness: 160, damping: 24 })
  const handTilt = useSpring(useTransform(mouseX, [-1, 1], [-2, 2]), { stiffness: 160, damping: 24 })

  const handleHeroMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return
    const rect = e.currentTarget.getBoundingClientRect()
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
    mouseX.set(Math.max(-1, Math.min(1, nx)))
    mouseY.set(Math.max(-1, Math.min(1, ny)))
  }

  const handleHeroMouseLeave = () => {
    mouseX.set(0)
    mouseY.set(0)
  }

  // Mobile Phone Live Streaming Simulation on scroll-in or chip switch
  const phoneRef = useRef<HTMLDivElement>(null)
  const phoneInView = useInView(phoneRef, { once: true, amount: 0.3 })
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

  // Global scroll progress indicator
  const { scrollYProgress: pageScrollProgress } = useScroll()
  const scrollBarScaleX = useSpring(pageScrollProgress, {
    stiffness: 260,
    damping: 30,
    restDelta: 0.001,
  })

  // Studio Desktop Window Scroll Perspective Flatten (6deg -> 0deg)
  const studioWindowRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress: studioProgress } = useScroll({
    target: studioWindowRef,
    offset: ['start end', 'center center'],
  })
  const studioRotateX = useTransform(studioProgress, [0, 1], [6, 0])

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
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-[#04060B] text-[#F8FAFC] selection:bg-[#22D3EE]/30">
      {/* Top Scroll Progress Bar */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: prefersReducedMotion ? 0 : scrollBarScaleX }}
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
            {/* Upper Brand Display Title (staggered cybernetic reveal on load) */}
            <div className="relative z-[5] flex select-none justify-center pt-2 sm:pt-3">
              <h1
                aria-label="DEVANS IQ — Intelligence Behind Every Conversation"
                className="font-pixel whitespace-nowrap text-center text-[clamp(2.4rem,10.8vw,7.4rem)] leading-[0.92] font-bold tracking-tight text-[#8BB8FF] drop-shadow-[0_0_40px_rgba(37,99,235,0.45)]"
              >
                {HERO_CHARS.map((ch, idx) => (
                  <motion.span
                    key={`${ch}-${idx}`}
                    aria-hidden="true"
                    className="inline-block"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.45,
                      delay: idx * 0.045,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  >
                    {ch === ' ' ? '\u00A0' : ch}
                  </motion.span>
                ))}
              </h1>
            </div>

            {/* Bottom-Anchored Cybernetic Hand with parallax + 5s float + seamless mask */}
            <motion.div
              style={{ x: handShiftX, y: handShiftY, rotate: handTilt }}
              className="pointer-events-none absolute inset-x-0 bottom-20 z-10 flex justify-center sm:bottom-0"
            >
              <div className="animate-hero-float">
                <img
                  src="/images/hero-hand.jpg"
                  alt="Sculptural chrome cybernetic hand illuminated in cobalt and cyan light representing DEVANS IQ assistant orchestration"
                  className="hero-hand-blend aspect-[4/3] w-[min(108vw,420px)] max-w-none shrink-0 object-cover sm:h-[58svh] sm:max-h-[430px] sm:w-auto lg:h-[64svh] lg:max-h-[495px]"
                />
              </div>
            </motion.div>

            {/* Subtle Bottom Vignette so tagline & CTA stay crisp over wrist */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[15] h-32 bg-gradient-to-t from-[#060B16] via-[#060B16]/85 to-transparent sm:h-32 sm:via-[#060B16]/75" />

            {/* Bottom Left Tagline + Bottom Right Pill CTA (staggered 0.2s after title) */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.22, ease: 'easeOut' }}
              className="relative z-20 mt-auto flex shrink-0 flex-col items-start justify-between gap-3 pt-4 sm:flex-row sm:items-end"
            >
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
            </motion.div>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section 2: GET GROUNDED — Mobile Shadow DOM Widget Mockup (VOXA "GET INSPIRED" layout) */}
        <section id="grounded" className="grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-12 lg:gap-12 lg:py-28">
          {/* Left on desktop, second on mobile/tablet: Glowing Cobalt Card holding Phone Mockup */}
          <motion.div
            ref={phoneRef}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            className="order-2 relative flex justify-center lg:order-1 lg:col-span-6"
          >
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
                      <div className="mt-2.5 flex items-center gap-1.5" aria-label="Assistant typing">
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
                          <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ type: 'spring', stiffness: 380, damping: 22 }}
                            className="mt-2 inline-flex items-center gap-1 rounded bg-[#182235] px-2 py-0.5 text-[9px] text-[#94A3B8]"
                          >
                            <Database className="h-2.5 w-2.5 text-[#22D3EE]" /> {currentMobile.source}
                          </motion.div>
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
                            src="/images/corner-docs.jpg"
                            alt="3D translucent knowledge document layers"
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
                            src="/images/corner-bot.jpg"
                            alt="3D AI assistant core sphere"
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
          </motion.div>

          {/* Right on desktop, first on mobile/tablet: Pixel Heading + Copy + White Pill CTA */}
          <div className="order-1 space-y-5 lg:order-2 lg:col-span-6">
            <h2 className="font-pixel text-[clamp(2.15rem,8vw,3.75rem)] leading-[0.95] font-bold tracking-tight text-[#7DAEFF]">
              <motion.span
                className="inline-block"
                initial={{ opacity: 0, x: -16 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              >
                GET
              </motion.span>
              <br />
              <motion.span
                className="inline-block"
                initial={{ opacity: 0, x: 16 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              >
                GROUNDED
              </motion.span>
            </h2>
            <h3 className="text-xl font-semibold text-[#F8FAFC] sm:text-2xl">
              <AssembleWords text="DEVANS IQ — Everything your team needs for customer AI" delayBase={0.12} />
            </h3>
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.45, delay: 0.18 }}
              className="max-w-lg text-sm leading-relaxed text-[#94A3B8] sm:text-base"
            >
              Ingest website URLs, PDFs, DOCX, TXT, Markdown, CSV files, and Q&amp;A pairs into an
              isolated vector knowledge base. Every chatbot streams grounded answers with real
              citations and follows strict fallback rules when information isn&apos;t present.
            </motion.p>
            <div className="flex flex-wrap gap-2 pt-1 text-xs text-[#CBD5E1]">
              {['Website Crawling (SSRF Safe)', 'PDF & DOCX', 'Q&A Pairs', 'Zero CSS Leakage'].map(
                (tag, idx) => (
                  <motion.span
                    key={tag}
                    initial={{ opacity: 0, y: 10, scale: 0.94 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: 0.35, delay: 0.2 + idx * 0.06 }}
                    className="rounded-full border border-white/10 bg-[#111827] px-3 py-1"
                  >
                    {tag}
                  </motion.span>
                ),
              )}
            </div>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.4, delay: 0.32 }}
              className="pt-2"
            >
              <Link
                to="/signup"
                className="group inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#050811] transition-all hover:scale-[1.02] hover:shadow-[0_0_20px_rgba(34,211,238,0.35)] sm:text-sm"
              >
                Create Workspace <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </motion.div>
          </div>
        </section>

        {/* Section 3: ADVANCED RAG — Left Copy + Right 2x2 Frosted Cobalt Cards */}
        <section id="advanced-rag" className="grid items-center gap-10 border-t border-white/[0.06] py-14 sm:py-20 lg:grid-cols-12 lg:gap-12 lg:py-28">
          <div className="space-y-5 lg:col-span-5">
            <h2 className="font-pixel text-[clamp(2.15rem,8vw,3.75rem)] leading-[0.95] font-bold tracking-tight text-[#7DAEFF]">
              <motion.span
                className="inline-block"
                initial={{ opacity: 0, x: -16 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              >
                ADVANCED
              </motion.span>
              <br />
              <motion.span
                className="inline-block"
                initial={{ opacity: 0, x: 16 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              >
                RAG
              </motion.span>
            </h2>
            <h3 className="text-xl font-semibold text-[#F8FAFC] sm:text-2xl">
              <AssembleWords text="Create, train & deploy with DEVANS IQ" delayBase={0.1} />
            </h3>
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.45, delay: 0.18 }}
              className="text-sm leading-relaxed text-[#94A3B8] sm:text-base"
            >
              From instant policy lookups to multi-tenant support orchestration, DEVANS IQ pairs fast
              Groq streaming with PostgreSQL Row Level Security and atomic monthly quotas. Click any
              card to preview how grounded citations work.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.4, delay: 0.26 }}
              className="pt-2"
            >
              <Link
                to="/signup"
                className="group inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#050811] transition-all hover:scale-[1.02] hover:shadow-[0_0_20px_rgba(34,211,238,0.35)] sm:text-sm"
              >
                Start Building <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </motion.div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-3xl border border-white/[0.08] bg-[radial-gradient(circle_at_70%_30%,rgba(37,99,235,0.42),rgba(10,16,32,0.95)_75%)] p-5 sm:p-6">
              <div className="grid gap-3.5 sm:grid-cols-2">
                {advancedCards.map((card, idx) => {
                  const active = activePromptIdx === idx
                  return (
                    <motion.button
                      key={card.id}
                      type="button"
                      onClick={() => setActivePromptIdx(idx)}
                      onMouseMove={handleCardSpotlight}
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.2 }}
                      transition={{ duration: 0.45, delay: idx * 0.08, ease: 'easeOut' }}
                      className={`group relative flex min-h-[112px] flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left transition-colors cursor-pointer sm:min-h-[145px] ${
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
                    </motion.button>
                  )
                })}
              </div>

              {/* Grounded Output Bar below 2x2 grid (cross-fade + slide transition) */}
              <div className="mt-4 min-h-[96px] rounded-2xl border border-white/[0.1] bg-[#060B16]/90 p-4 text-xs">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentPrompt.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.22, ease: 'easeOut' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#22D3EE]">
                      <span className="font-semibold">Simulated Grounded Output</span>
                      <span className="rounded bg-[#111827] px-2 py-0.5 font-mono text-[10px] text-[#94A3B8]">
                        {currentPrompt.cite}
                      </span>
                    </div>
                    <p className="mt-2 leading-relaxed text-[#CBD5E1]">{currentPrompt.reply}</p>
                  </motion.div>
                </AnimatePresence>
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
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.45, delay: 0.16 }}
              className="mt-2.5 text-xs leading-relaxed text-[#94A3B8] sm:text-sm"
            >
              Configure chatbot behaviour, appearance, domain allowlists, analytics, and audit logs in
              one lightweight workspace control plane.
            </motion.p>
          </div>

          <div ref={studioWindowRef} className="relative mx-auto mt-6 w-full max-w-5xl sm:mt-8 lg:mt-10 lg:px-6 xl:px-0">
            {/* 4 Tilted Visual Corner Cards assembling inward into place on scroll + scale-up on hover */}
            <div className="pointer-events-none hidden lg:block">
              <motion.div
                initial={{ opacity: 0, x: -24, y: -16, rotate: -14, scale: 0.92 }}
                whileInView={{ opacity: 1, x: 0, y: 0, rotate: -6, scale: 1 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-auto absolute -top-6 -left-2 z-20 w-32 xl:-top-7 xl:-left-8 xl:w-40"
              >
                <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#080D18] shadow-2xl transition-transform duration-300 ease-out hover:scale-[1.06]">
                  <img src="/images/corner-docs.jpg" alt="3D knowledge vectors" className="h-20 w-full object-cover xl:h-24" />
                  <div className="px-2.5 py-1.5 text-[10px] font-medium text-[#CBD5E1] xl:text-[11px]">Vector Knowledge</div>
                </div>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, x: 24, y: -16, rotate: 14, scale: 0.92 }}
                whileInView={{ opacity: 1, x: 0, y: 0, rotate: 6, scale: 1 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.55, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-auto absolute -top-6 -right-2 z-20 w-32 xl:-top-7 xl:-right-8 xl:w-40"
              >
                <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#080D18] shadow-2xl transition-transform duration-300 ease-out hover:scale-[1.06]">
                  <img src="/images/corner-bot.jpg" alt="3D assistant hardware orb" className="h-20 w-full object-cover xl:h-24" />
                  <div className="px-2.5 py-1.5 text-[10px] font-medium text-[#CBD5E1] xl:text-[11px]">Custom Studio Bot</div>
                </div>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, x: -24, y: 16, rotate: -4, scale: 0.92 }}
                whileInView={{ opacity: 1, x: 0, y: 0, rotate: 3, scale: 1 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.55, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-auto absolute -bottom-6 -left-2 z-20 w-32 xl:-bottom-7 xl:-left-8 xl:w-40"
              >
                <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#080D18] shadow-2xl transition-transform duration-300 ease-out hover:scale-[1.06]">
                  <img src="/images/corner-shield.jpg" alt="3D sapphire tenant shield" className="h-20 w-full object-cover xl:h-24" />
                  <div className="px-2.5 py-1.5 text-[10px] font-medium text-[#CBD5E1] xl:text-[11px]">RLS Isolation</div>
                </div>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, x: 24, y: 16, rotate: 4, scale: 0.92 }}
                whileInView={{ opacity: 1, x: 0, y: 0, rotate: -3, scale: 1 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.55, delay: 0.26, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-auto absolute -bottom-6 -right-2 z-20 w-32 xl:-bottom-7 xl:-right-8 xl:w-40"
              >
                <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#080D18] shadow-2xl transition-transform duration-300 ease-out hover:scale-[1.06]">
                  <img src="/images/corner-chart.jpg" alt="3D analytics bars" className="h-20 w-full object-cover xl:h-24" />
                  <div className="px-2.5 py-1.5 text-[10px] font-medium text-[#CBD5E1] xl:text-[11px]">Token Analytics</div>
                </div>
              </motion.div>
            </div>

            {/* Central Desktop macOS Window Frame (flattens from rotateX(6deg) -> 0deg on scroll) */}
            <div style={{ perspective: 1200 }}>
              <motion.div
                style={{ rotateX: prefersReducedMotion ? 0 : studioRotateX }}
                className="relative z-10 overflow-hidden rounded-2xl border border-white/[0.14] bg-[#0B101B] shadow-[0_30px_100px_rgba(37,99,235,0.22)] will-change-transform"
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
                      studioView === 'preview' ? 'bg-[#7C5CFC] text-white' : 'text-[#94A3B8]'
                    }`}
                  >
                    Studio UI
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudioView('snippet')}
                    className={`rounded px-2 py-0.5 cursor-pointer ${
                      studioView === 'snippet' ? 'bg-[#7C5CFC] text-white' : 'text-[#94A3B8]'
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
              </motion.div>
            </div>

            {/* Mobile/Tablet Visual Grid Replacement for Corner Cards */}
            <div className="mt-6 grid grid-cols-2 gap-3 lg:hidden">
              {[
                { src: '/images/corner-docs.jpg', label: 'Vector Knowledge' },
                { src: '/images/corner-bot.jpg', label: 'Studio Behaviour' },
                { src: '/images/corner-shield.jpg', label: 'RLS Isolation' },
                { src: '/images/corner-chart.jpg', label: 'Token Analytics' },
              ].map((card) => (
                <div key={card.label} className="overflow-hidden rounded-xl border border-white/10 bg-[#0B101B]">
                  <img src={card.src} alt={card.label} className="h-28 w-full object-cover" />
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
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
              className="font-pixel pointer-events-none select-none text-[clamp(2.5rem,13vw,9.5rem)] leading-none font-bold tracking-wider text-white/[0.1]"
            >
              PRICING
            </motion.div>

            <div className="relative -mt-3 flex flex-col justify-between gap-4 sm:-mt-8 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-white sm:text-4xl">
                  <AssembleWords text="Simple INR plans verified server-side" delayBase={0.08} />
                </h2>
                <motion.p
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.45, delay: 0.16 }}
                  className="mt-2 text-xs text-blue-100/75 sm:text-sm"
                >
                  All plan prices and monthly allowances load directly from PostgreSQL and are enforced server-side.
                </motion.p>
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
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.4, delay: 0.08 }}
              className="mt-2 text-center text-sm text-[#94A3B8]"
            >
              Security, architecture, and deployment answers
            </motion.p>
            <div className="mt-8 space-y-3">
              {faqs.map((faq, idx) => {
                const isOpen = openFaq === idx
                const panelId = `faq-panel-${idx}`
                return (
                  <motion.div
                    key={faq.q}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.4, delay: idx * 0.06, ease: 'easeOut' }}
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
                  </motion.div>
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
              <div className="text-xs font-semibold uppercase tracking-wider text-[#F8FAFC]">Legal (Draft)</div>
              <nav className="mt-3 flex flex-col space-y-2 text-xs text-[#94A3B8]" aria-label="Legal footer links">
                <Link to="/privacy" className="hover:text-[#F8FAFC]">Privacy Policy</Link>
                <Link to="/terms" className="hover:text-[#F8FAFC]">Terms of Service</Link>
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
    </MotionConfig>
  )
}
