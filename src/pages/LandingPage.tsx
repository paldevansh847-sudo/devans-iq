import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bot,
  Briefcase,
  Building2,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Database,
  FileText,
  Globe,
  GraduationCap,
  Layers,
  Lock,
  Menu,
  MessageSquare,
  Palette,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { usePageMeta } from '@/lib/seo'

const capabilities = [
  {
    icon: Database,
    title: 'Grounded Knowledge Base',
    description:
      'Ingest website URLs, PDFs, DOCX, TXT, Markdown, CSVs, and custom Q&A pairs with automated chunking and pgvector similarity search.',
    accent: 'text-[#22D3EE] bg-[#22D3EE]/10 border-[#22D3EE]/20',
  },
  {
    icon: Sparkles,
    title: 'Configurable Behaviour',
    description:
      'Tailor system instructions, personality, tone, response length, fallback answers, and strict rules for each assistant.',
    accent: 'text-[#7C5CFC] bg-[#7C5CFC]/15 border-[#7C5CFC]/25',
  },
  {
    icon: Layers,
    title: 'Shadow DOM CSS Isolation',
    description:
      'Your embedded widget renders inside an isolated Shadow DOM so host website styles never break chat layout, typography, or colors.',
    accent: 'text-[#22D3EE] bg-[#22D3EE]/10 border-[#22D3EE]/20',
  },
  {
    icon: Code2,
    title: 'Two-Line Script Deployment',
    description:
      'Publish an immutable configuration snapshot, allowlist approved website domains, and embed without exposing any AI API keys.',
    accent: 'text-[#7C5CFC] bg-[#7C5CFC]/15 border-[#7C5CFC]/25',
  },
  {
    icon: Lock,
    title: 'Strict Tenant Isolation',
    description:
      'Built from the database up with PostgreSQL Row Level Security (RLS), composite tenant keys, and server-side RBAC roles.',
    accent: 'text-[#22D3EE] bg-[#22D3EE]/10 border-[#22D3EE]/20',
  },
  {
    icon: Zap,
    title: 'Server-Side Streaming AI',
    description:
      'Low-latency Groq streaming responses with source citations, prompt boundary guards, rate limits, and monthly quota checks.',
    accent: 'text-[#7C5CFC] bg-[#7C5CFC]/15 border-[#7C5CFC]/25',
  },
]

const steps = [
  {
    step: '01',
    title: 'Create & Train',
    description:
      'Create a workspace chatbot and ingest business PDFs, help docs, website URLs, or curated Q&A pairs into its dedicated index.',
  },
  {
    step: '02',
    title: 'Customize & Preview',
    description:
      'Dial in instructions, brand palette, avatar, and starter questions—then test grounded responses inside Chatbot Studio.',
  },
  {
    step: '03',
    title: 'Allowlist & Embed',
    description:
      'Approve your domain, publish a snapshot, paste the two-line script tag onto your site, and monitor usage from your dashboard.',
  },
]

const useCases = [
  {
    icon: Building2,
    title: 'SaaS Product Support',
    description:
      'Answer technical onboarding, billing, and API documentation questions accurately with source citations linking to help guides.',
  },
  {
    icon: ShoppingBag,
    title: 'E-Commerce Storefronts',
    description:
      'Resolve pre-sale shipping timelines, sizing specs, and return policies instantly using your live storefront policies.',
  },
  {
    icon: Briefcase,
    title: 'Digital Agencies',
    description:
      'Manage isolated workspaces per client brand with independent knowledge bases, custom widget branding, and role permissions.',
  },
  {
    icon: GraduationCap,
    title: 'Education & Institutes',
    description:
      'Provide 24/7 admissions, syllabus, and campus handbook answers grounded strictly in approved institutional documents.',
  },
]

const sampleQuestions = [
  {
    q: 'What is your 30-day return policy?',
    a: 'Unused items may be returned within 30 days of delivery for a full refund once inspected.',
    cite: 'return-policy-2026.pdf • 94% match',
  },
  {
    q: 'How is workspace data isolated?',
    a: 'Every workspace enforces PostgreSQL Row Level Security (RLS), membership checks, and composite chatbot-to-chunk keys.',
    cite: 'security-architecture.md • 91% match',
  },
  {
    q: 'Do website visitors need an API key?',
    a: 'No. The embed script carries only a public chatbot ID—Groq inference and domain checks run strictly server-side.',
    cite: 'widget-deployment-guide • 96% match',
  },
]

const widgetSwatches = [
  { name: 'Electric Violet', primary: '#7C5CFC', secondary: '#22D3EE' },
  { name: 'Cyan Pulse', primary: '#0891B2', secondary: '#22D3EE' },
  { name: 'Emerald Trust', primary: '#059669', secondary: '#34D399' },
  { name: 'Slate Pro', primary: '#334155', secondary: '#94A3B8' },
]

const planTiers = [
  {
    name: 'Free',
    desc: 'Evaluate Studio, RAG ingestion, and widget embedding.',
    items: ['Configured chatbot allowance', 'Knowledge storage cap', 'Monthly message & token quotas'],
  },
  {
    name: 'Starter',
    desc: 'For small businesses automating front-line customer FAQs.',
    items: ['Expanded chatbot & storage caps', 'Domain allowlisting & Studio', 'Daily usage analytics'],
  },
  {
    name: 'Pro',
    desc: 'For growing teams & storefronts scaling AI conversations.',
    highlight: true,
    items: ['Higher monthly quotas', 'Additional AI model choices', 'Multi-member workspace roles'],
  },
  {
    name: 'Business',
    desc: 'For agencies and multi-brand organizations.',
    items: ['Highest workspace allowances', 'Immutable audit trail', 'Priority support readiness'],
  },
]

const faqs = [
  {
    q: 'Do I or my website visitors need our own Groq API key?',
    a: 'No. Your published widget uses only a public chatbot identifier. All AI inference, knowledge retrieval, domain verification, and rate limits execute server-side through DEVANS IQ.',
  },
  {
    q: 'How is customer workspace data kept isolated?',
    a: 'Workspaces are enforced at the PostgreSQL layer using Row Level Security (RLS), server-validated roles (Owner, Admin, Member), and composite foreign keys across chatbots, knowledge chunks, domains, and conversations.',
  },
  {
    q: 'What knowledge formats can I train my chatbot on?',
    a: 'DEVANS IQ supports website URLs (with SSRF and private-IP protection), PDF, DOCX, TXT, Markdown, CSV, plain text entries, and structured Q&A pairs.',
  },
  {
    q: 'Will editing Studio drafts affect my live website widget?',
    a: 'No. Live websites read from an explicit published snapshot. You can iterate on instructions, colors, and suggested questions in Studio Preview safely until you click Republish.',
  },
  {
    q: 'Are commercial subscription prices finalized?',
    a: 'Commercial pricing and payment gateway activation remain pending owner confirmation before public billing launch. Configurable plan entitlements and quotas are already enforced server-side.',
  },
]

const EMBED_SNIPPET = `<script
  src="https://YOUR-DEVANS-IQ-DOMAIN/widget.js"
  data-chatbot-id="PUBLIC_CHATBOT_ID"
  defer>
</script>`

const CURRENT_YEAR = new Date().getFullYear()

export function LandingPage() {
  usePageMeta({
    title: 'DEVANS IQ — Intelligence Behind Every Conversation',
    description:
      'Build, train, customize, and deploy production-ready AI chatbots grounded in your business knowledge—without exposing API keys or writing backend code.',
    canonicalPath: '/',
  })

  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [previewTab, setPreviewTab] = useState<'rag' | 'widget' | 'snippet'>('rag')
  const [activeSampleIdx, setActiveSampleIdx] = useState(0)
  const [swatchIdx, setSwatchIdx] = useState(0)
  const [widgetPos, setWidgetPos] = useState<'right' | 'left'>('right')
  const [copiedSnippet, setCopiedSnippet] = useState(false)

  const currentSample = sampleQuestions[activeSampleIdx]
  const currentSwatch = widgetSwatches[swatchIdx]

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(EMBED_SNIPPET)
      setCopiedSnippet(true)
      setTimeout(() => setCopiedSnippet(false), 2000)
    } catch {
      setCopiedSnippet(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#080D18] text-[#F8FAFC]">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-50 border-b border-white/[0.08] bg-[#080D18]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="focus:outline-none">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-7 text-sm text-[#94A3B8] md:flex" aria-label="Primary">
            <a href="#capabilities" className="transition-colors hover:text-[#F8FAFC]">
              Capabilities
            </a>
            <a href="#how-it-works" className="transition-colors hover:text-[#F8FAFC]">
              How It Works
            </a>
            <a href="#use-cases" className="transition-colors hover:text-[#F8FAFC]">
              Use Cases
            </a>
            <a href="#knowledge" className="transition-colors hover:text-[#F8FAFC]">
              Knowledge
            </a>
            <a href="#pricing" className="transition-colors hover:text-[#F8FAFC]">
              Plans
            </a>
            <a href="#faq" className="transition-colors hover:text-[#F8FAFC]">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link to="/login" className="hidden sm:inline-block">
              <Button variant="ghost" size="sm">
                Log in
              </Button>
            </Link>
            <Link to="/signup">
              <Button size="sm">
                Get Started <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="rounded-lg p-2 text-[#94A3B8] hover:bg-white/5 hover:text-[#F8FAFC] md:hidden"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-white/[0.08] bg-[#080D18] px-4 py-4 md:hidden">
            <nav className="flex flex-col space-y-3 text-sm text-[#94A3B8]" aria-label="Mobile navigation">
              <a href="#capabilities" onClick={() => setMobileMenuOpen(false)} className="hover:text-[#F8FAFC]">
                Capabilities
              </a>
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="hover:text-[#F8FAFC]">
                How It Works
              </a>
              <a href="#use-cases" onClick={() => setMobileMenuOpen(false)} className="hover:text-[#F8FAFC]">
                Use Cases
              </a>
              <a href="#knowledge" onClick={() => setMobileMenuOpen(false)} className="hover:text-[#F8FAFC]">
                Knowledge Engine
              </a>
              <a href="#pricing" onClick={() => setMobileMenuOpen(false)} className="hover:text-[#F8FAFC]">
                Plans
              </a>
              <a href="#faq" onClick={() => setMobileMenuOpen(false)} className="hover:text-[#F8FAFC]">
                FAQ
              </a>
              <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="pt-1 font-medium text-[#F8FAFC]">
                Log in to Dashboard
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main>
        {/* 1. Hero Section */}
        <section className="relative overflow-hidden pt-14 pb-20 sm:pt-22 sm:pb-28">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(124,92,252,0.16),transparent_58%)]" />
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(248,250,252,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(248,250,252,0.03)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />

          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#111827]/90 px-3.5 py-1 text-xs font-medium text-[#CBD5E1]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22D3EE]" />
                Multi-Tenant B2B AI Chatbot Platform
              </div>
              <h1 className="text-4xl font-bold tracking-tight text-[#F8FAFC] sm:text-6xl">
                Intelligence Behind{' '}
                <span className="bg-gradient-to-r from-[#7C5CFC] to-[#22D3EE] bg-clip-text text-transparent">
                  Every Conversation
                </span>
              </h1>
              <p className="mt-6 text-base leading-relaxed text-[#94A3B8] sm:text-lg">
                Build, train, customize, and deploy production-ready AI chatbots grounded in your
                business knowledge—isolated per workspace and live on your website with two lines of HTML.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                <Link to="/signup">
                  <Button size="lg">
                    Create Free Workspace <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <a href="#how-it-works">
                  <Button variant="secondary" size="lg">
                    See How It Works
                  </Button>
                </a>
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[#94A3B8]">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#22D3EE]" /> PostgreSQL RLS Isolation
                </span>
                <span className="flex items-center gap-1.5">
                  <Zap className="h-3.5 w-3.5 text-[#7C5CFC]" /> Server-Side Groq Inference
                </span>
                <span className="flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-[#22D3EE]" /> Shadow DOM Widget (~17 kB)
                </span>
              </div>
            </div>

            {/* Interactive Studio Workbench Showcase */}
            <div className="mx-auto mt-14 max-w-5xl rounded-2xl border border-white/[0.1] bg-[#111827]/90 p-2 shadow-2xl">
              <div className="rounded-xl border border-white/[0.06] bg-[#080D18] p-4 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#7C5CFC]/20 text-[#7C5CFC]">
                      <Bot className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold">Chatbot Studio — Support Assistant</div>
                      <div className="text-xs text-[#94A3B8]">Interactive UI simulation • Sample data</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#111827] p-1">
                    {(
                      [
                        { id: 'rag', label: 'RAG Preview' },
                        { id: 'widget', label: 'Widget Theme' },
                        { id: 'snippet', label: '2-Line Embed' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setPreviewTab(t.id)}
                        className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                          previewTab === t.id
                            ? 'bg-[#7C5CFC] text-white'
                            : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {previewTab === 'rag' && (
                  <div className="mt-6 grid gap-6 md:grid-cols-12">
                    <div className="space-y-3 rounded-xl border border-white/[0.06] bg-[#111827] p-4 md:col-span-5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                        1. Indexed Knowledge Sources
                      </div>
                      <div className="flex items-center justify-between rounded-lg bg-[#182235] px-3 py-2 text-xs">
                        <span className="flex items-center gap-2 truncate">
                          <Globe className="h-3.5 w-3.5 shrink-0 text-[#22D3EE]" />
                          docs.example.com
                        </span>
                        <Badge variant="success">Indexed</Badge>
                      </div>
                      <div className="flex items-center justify-between rounded-lg bg-[#182235] px-3 py-2 text-xs">
                        <span className="flex items-center gap-2 truncate">
                          <FileText className="h-3.5 w-3.5 shrink-0 text-[#7C5CFC]" />
                          return-policy-2026.pdf
                        </span>
                        <Badge variant="success">Indexed</Badge>
                      </div>

                      <div className="pt-2 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                        2. Try a Sample Question
                      </div>
                      <div className="space-y-1.5">
                        {sampleQuestions.map((item, idx) => (
                          <button
                            key={item.q}
                            type="button"
                            onClick={() => setActiveSampleIdx(idx)}
                            className={`w-full rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                              activeSampleIdx === idx
                                ? 'border-[#7C5CFC]/60 bg-[#7C5CFC]/15 text-[#F8FAFC]'
                                : 'border-white/[0.06] bg-[#080D18] text-[#94A3B8] hover:text-[#F8FAFC]'
                            }`}
                          >
                            {item.q}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col justify-between rounded-xl border border-white/[0.06] bg-[#111827] p-4 md:col-span-7">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5 text-xs text-[#94A3B8]">
                          <span>Live Studio Test Thread</span>
                          <span className="font-mono text-[11px] text-[#22D3EE]">pgvector top-k match</span>
                        </div>
                        <div className="flex justify-end">
                          <div className="max-w-[85%] rounded-xl rounded-br-sm bg-[#7C5CFC] px-3.5 py-2 text-xs text-white">
                            {currentSample.q}
                          </div>
                        </div>
                        <div className="flex flex-col items-start gap-1.5">
                          <div className="max-w-[90%] rounded-xl rounded-bl-sm border border-white/[0.08] bg-[#182235] px-3.5 py-2.5 text-xs leading-relaxed text-[#F8FAFC]">
                            {currentSample.a}
                          </div>
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#22D3EE]/30 bg-[#22D3EE]/10 px-2 py-0.5 text-[10px] text-[#22D3EE]">
                            <Database className="h-3 w-3" /> Citation: {currentSample.cite}
                          </span>
                        </div>
                      </div>

                      <div className="mt-5 flex items-center justify-between rounded-lg border border-white/10 bg-[#080D18] px-3 py-2 text-xs text-[#94A3B8]">
                        <span className="flex items-center gap-2">
                          <MessageSquare className="h-3.5 w-3.5" />
                          Grounded only in this chatbot&apos;s workspace chunks...
                        </span>
                        <span className="rounded bg-[#182235] px-2 py-0.5 text-[10px] text-[#CBD5E1]">
                          Sample
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {previewTab === 'widget' && (
                  <div className="mt-6 grid gap-6 md:grid-cols-12">
                    <div className="space-y-4 rounded-xl border border-white/[0.06] bg-[#111827] p-4 md:col-span-5">
                      <div>
                        <div className="text-xs font-semibold text-[#F8FAFC]">Brand Accent Swatch</div>
                        <div className="mt-2.5 grid grid-cols-2 gap-2">
                          {widgetSwatches.map((s, i) => (
                            <button
                              key={s.name}
                              type="button"
                              onClick={() => setSwatchIdx(i)}
                              className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors cursor-pointer ${
                                swatchIdx === i
                                  ? 'border-white/40 bg-[#182235] text-[#F8FAFC]'
                                  : 'border-white/[0.06] bg-[#080D18] text-[#94A3B8]'
                              }`}
                            >
                              <span
                                className="h-3.5 w-3.5 shrink-0 rounded-full"
                                style={{ background: `linear-gradient(135deg, ${s.primary}, ${s.secondary})` }}
                              />
                              <span className="truncate">{s.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="text-xs font-semibold text-[#F8FAFC]">Launcher Position</div>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          {(['right', 'left'] as const).map((pos) => (
                            <button
                              key={pos}
                              type="button"
                              onClick={() => setWidgetPos(pos)}
                              className={`rounded-lg border px-3 py-1.5 text-xs capitalize transition-colors cursor-pointer ${
                                widgetPos === pos
                                  ? 'border-[#7C5CFC] bg-[#7C5CFC]/15 text-[#F8FAFC]'
                                  : 'border-white/[0.06] bg-[#080D18] text-[#94A3B8]'
                              }`}
                            >
                              Bottom {pos}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-lg border border-white/[0.06] bg-[#080D18] p-3 text-xs text-[#94A3B8]">
                        Draft appearance updates live inside Studio Preview while published websites keep
                        their stable snapshot until republished.
                      </div>
                    </div>

                    <div className="relative flex min-h-[260px] flex-col justify-between rounded-xl border border-white/[0.06] bg-[#111827] p-5 md:col-span-7">
                      <div className="text-xs text-[#94A3B8]">Host Website Container (Shadow DOM Preview)</div>
                      <div className={`flex flex-col ${widgetPos === 'left' ? 'items-start' : 'items-end'} gap-2.5`}>
                        <div className="w-full max-w-[270px] overflow-hidden rounded-2xl border border-white/15 bg-[#080D18] shadow-xl">
                          <div
                            className="flex items-center gap-2.5 px-3.5 py-2.5 text-white"
                            style={{
                              background: `linear-gradient(135deg, ${currentSwatch.primary}, ${currentSwatch.secondary})`,
                            }}
                          >
                            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-black/25 text-xs font-bold">
                              D
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold">Support Assistant</div>
                              <div className="text-[10px] opacity-85">Powered by DEVANS IQ</div>
                            </div>
                          </div>
                          <div className="space-y-2 p-3 text-xs">
                            <div className="rounded-lg bg-white/[0.07] px-2.5 py-2 text-[#F8FAFC]">
                              Hi! Ask me anything from our verified knowledge base.
                            </div>
                            <div
                              className="inline-block rounded-full border px-2.5 py-1 text-[10px]"
                              style={{ borderColor: currentSwatch.secondary, color: currentSwatch.secondary }}
                            >
                              Return policy?
                            </div>
                          </div>
                        </div>
                        <div
                          className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-lg"
                          style={{ backgroundColor: currentSwatch.primary }}
                        >
                          <MessageSquare className="h-3.5 w-3.5" /> Chat with us
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {previewTab === 'snippet' && (
                  <div className="mt-6 space-y-4 rounded-xl border border-white/[0.06] bg-[#111827] p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[#94A3B8]">
                        Paste before <code className="text-[#F8FAFC]">&lt;/body&gt;</code> on any allowlisted domain
                      </span>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary">Zero API keys in browser</Badge>
                        <Button size="sm" variant="secondary" onClick={handleCopySnippet}>
                          {copiedSnippet ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                          {copiedSnippet ? 'Copied' : 'Copy'}
                        </Button>
                      </div>
                    </div>
                    <pre className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#080D18] p-4 font-mono text-xs leading-relaxed text-[#22D3EE]">
                      {EMBED_SNIPPET}
                    </pre>
                    <p className="text-xs text-[#94A3B8]">
                      Your public chatbot ID only identifies which published assistant to load; Origin/Referer
                      allowlisting, IP/bot rate limits, and workspace quotas are all checked on DEVANS IQ servers.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 2. Product Capabilities */}
        <section id="capabilities" className="border-t border-white/[0.06] py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <Badge variant="secondary" className="mb-3">Capabilities</Badge>
              <h2 className="text-3xl font-bold tracking-tight">Built for Real Business Workflows</h2>
              <p className="mt-3 text-[#94A3B8]">
                Everything required to move from scattered business documents to a secure, embedded
                AI assistant.
              </p>
            </div>
            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {capabilities.map((f) => (
                <Card key={f.title} className="transition-colors hover:border-white/20">
                  <CardHeader>
                    <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-lg border ${f.accent}`}>
                      <f.icon className="h-5 w-5" />
                    </div>
                    <CardTitle>{f.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-[#94A3B8]">{f.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* 3. How It Works */}
        <section id="how-it-works" className="border-t border-white/[0.06] bg-[#111827]/40 py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <Badge variant="secondary" className="mb-3">Workflow</Badge>
              <h2 className="text-3xl font-bold tracking-tight">Three Steps from Setup to Live Widget</h2>
              <p className="mt-3 text-[#94A3B8]">
                Launch grounded customer assistants in minutes without standing up custom AI backends.
              </p>
            </div>
            <div className="relative mt-12 grid gap-8 md:grid-cols-3">
              {steps.map((s) => (
                <div
                  key={s.step}
                  className="relative rounded-xl border border-white/[0.08] bg-[#111827] p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold tracking-widest text-[#22D3EE]">
                      STEP {s.step}
                    </span>
                    <span className="h-2 w-2 rounded-full bg-[#7C5CFC]" />
                  </div>
                  <h3 className="mt-3 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">{s.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Use Cases */}
        <section id="use-cases" className="border-t border-white/[0.06] py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <Badge variant="secondary" className="mb-3">Use Cases</Badge>
              <h2 className="text-3xl font-bold tracking-tight">Designed Across B2B Teams</h2>
              <p className="mt-3 text-[#94A3B8]">
                One control plane to build and monitor assistants across storefronts, SaaS docs, and client portals.
              </p>
            </div>
            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {useCases.map((u) => (
                <Card key={u.title} className="transition-colors hover:border-white/15">
                  <CardHeader>
                    <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-[#182235] text-[#22D3EE]">
                      <u.icon className="h-4 w-4" />
                    </div>
                    <CardTitle className="text-base">{u.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs leading-relaxed text-[#94A3B8]">{u.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Knowledge Training & Studio Snapshot Deep Dive */}
        <section id="knowledge" className="border-t border-white/[0.06] bg-[#111827]/40 py-20">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
            <Card className="p-2">
              <CardHeader>
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#22D3EE]">
                  <Database className="h-4 w-4" /> Knowledge Ingestion &amp; RAG
                </div>
                <CardTitle className="text-xl">Train From Files, Websites &amp; Q&amp;A</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm text-[#94A3B8]">
                <p>
                  Queued background workers validate uploads and URLs (blocking private/local IPs against
                  SSRF), extract clean text, embed chunks into pgvector, and track per-source status.
                </p>
                <div className="rounded-lg border border-white/[0.06] bg-[#080D18] p-3 font-mono text-[11px] text-[#CBD5E1]">
                  Validate → Extract → Clean → Chunk → Embed → pgvector → Cite
                </div>
                <div className="flex flex-wrap gap-2">
                  {['Website URLs', 'PDF', 'DOCX', 'TXT', 'Markdown', 'CSV', 'Manual Text', 'Q&A Pairs'].map(
                    (fmt) => (
                      <Badge key={fmt} variant="secondary">
                        {fmt}
                      </Badge>
                    ),
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="p-2">
              <CardHeader>
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#7C5CFC]">
                  <Palette className="h-4 w-4" /> Studio &amp; Safe Deployment
                </div>
                <CardTitle className="text-xl">Draft Isolation &amp; Domain Controls</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm text-[#94A3B8]">
                <p>
                  Customize colors, fonts, avatars, welcome prompts, and suggested questions inside
                  Chatbot Studio. Unsaved or draft edits never affect live visitors until republished.
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
                  <div className="rounded-lg border border-white/[0.06] bg-[#080D18] p-3 text-[#CBD5E1]">
                    Shadow DOM widget isolation
                  </div>
                  <div className="rounded-lg border border-white/[0.06] bg-[#080D18] p-3 text-[#CBD5E1]">
                    Server-enforced domain allowlist
                  </div>
                  <div className="rounded-lg border border-white/[0.06] bg-[#080D18] p-3 text-[#CBD5E1]">
                    Per-IP &amp; per-bot rate limiting
                  </div>
                  <div className="rounded-lg border border-white/[0.06] bg-[#080D18] p-3 text-[#CBD5E1]">
                    Instant unpublish kill-switch
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 6. Analytics & Governance */}
        <section className="border-t border-white/[0.06] py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <Badge variant="secondary" className="mb-3">Operations &amp; Governance</Badge>
              <h2 className="text-3xl font-bold tracking-tight">Analytics &amp; Governance Ready</h2>
              <p className="mt-3 text-[#94A3B8]">
                Built for operational teams needing transparent usage accounting and multi-user controls.
              </p>
            </div>
            <div className="mt-12 grid gap-6 sm:grid-cols-3">
              <Card>
                <CardHeader>
                  <BarChart3 className="mb-2 h-5 w-5 text-[#22D3EE]" />
                  <CardTitle className="text-base">Real Usage &amp; Token Metrics</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-[#94A3B8]">
                  Inspect conversations, message counts, token consumption, daily trends, and per-chatbot
                  breakdowns across 7d, 30d, and 90d windows.
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <Users className="mb-2 h-5 w-5 text-[#7C5CFC]" />
                  <CardTitle className="text-base">Workspaces &amp; RBAC Roles</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-[#94A3B8]">
                  Switch between multiple workspaces and invite teammates using expiring tokens with
                  Owner, Admin, and Member permissions.
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <ShieldCheck className="mb-2 h-5 w-5 text-[#22D3EE]" />
                  <CardTitle className="text-base">Immutable Audit Trail</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-[#94A3B8]">
                  Append-only workspace audit logs and atomic monthly quota reservations shared across
                  Studio AI Preview and live website widgets.
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* 7. Structured Plans */}
        <section id="pricing" className="border-t border-white/[0.06] bg-[#111827]/40 py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <Badge variant="secondary" className="mb-3">Plans</Badge>
              <h2 className="text-3xl font-bold tracking-tight">Structured Plans as You Scale</h2>
              <p className="mt-3 text-[#94A3B8]">
                Commercial pricing is finalized prior to payment activation. Entitlements and monthly
                allowances are enforced server-side.
              </p>
            </div>
            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {planTiers.map((tier) => (
                <Card
                  key={tier.name}
                  className={tier.highlight ? 'border-[#7C5CFC]/60 bg-[#182235]/80' : ''}
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>{tier.name}</CardTitle>
                      {tier.highlight && <Badge>Recommended</Badge>}
                    </div>
                    <p className="text-sm text-[#94A3B8]">{tier.desc}</p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="text-xs font-medium text-[#22D3EE]">
                      Configurable Plan • Launch Pricing Pending
                    </div>
                    <ul className="space-y-2 text-sm text-[#94A3B8]">
                      {tier.items.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#7C5CFC]" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                    <Link to="/signup" className="block pt-2">
                      <Button
                        variant={tier.highlight ? 'default' : 'secondary'}
                        className="w-full"
                      >
                        Start Free Workspace
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* 8. FAQ */}
        <section id="faq" className="border-t border-white/[0.06] py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <Badge variant="secondary" className="mb-3">FAQ</Badge>
              <h2 className="text-3xl font-bold tracking-tight">Frequently Asked Questions</h2>
            </div>
            <div className="mt-10 space-y-3">
              {faqs.map((faq, idx) => {
                const isOpen = openFaq === idx
                const panelId = `faq-panel-${idx}`
                return (
                  <div
                    key={faq.q}
                    className="rounded-xl border border-white/[0.08] bg-[#111827]"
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
                        className={`h-4 w-4 shrink-0 text-[#94A3B8] transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div
                        id={panelId}
                        className="border-t border-white/[0.06] px-5 py-4 text-sm text-[#94A3B8]"
                      >
                        {faq.a}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* 9. Final CTA */}
        <section className="border-t border-white/[0.06] py-20">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
            <div className="rounded-2xl border border-[#7C5CFC]/35 bg-gradient-to-b from-[#182235]/85 to-[#111827] p-8 sm:p-12">
              <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#7C5CFC]/20 text-[#22D3EE]">
                <Activity className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Build Your First Grounded AI Chatbot
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm text-[#94A3B8]">
                Create an isolated workspace, ingest your business knowledge, test live answers in
                Studio, and deploy to your website in minutes.
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <Link to="/signup">
                  <Button size="lg">
                    Get Started Free <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/login">
                  <Button size="lg" variant="secondary">
                    Sign In
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 10. Multi-Column Footer */}
      <footer className="border-t border-white/[0.08] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="md:col-span-2">
              <BrandLogo showTagline />
              <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#94A3B8]">
                Multi-tenant AI chatbot creation, training, and deployment platform engineered for
                businesses without exposing API keys.
              </p>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#F8FAFC]">Product</div>
              <nav className="mt-3 flex flex-col space-y-2 text-xs text-[#94A3B8]" aria-label="Product footer links">
                <a href="#capabilities" className="hover:text-[#F8FAFC]">Capabilities</a>
                <a href="#use-cases" className="hover:text-[#F8FAFC]">Use Cases</a>
                <a href="#pricing" className="hover:text-[#F8FAFC]">Plans</a>
                <Link to="/login" className="hover:text-[#F8FAFC]">Log in</Link>
                <Link to="/signup" className="hover:text-[#F8FAFC]">Create Workspace</Link>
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
  )
}
