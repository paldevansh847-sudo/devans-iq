import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bot,
  Check,
  ChevronDown,
  Code2,
  Database,
  FileText,
  Globe,
  Layers,
  Lock,
  Menu,
  MessageSquare,
  Palette,
  ShieldCheck,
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
      'Ingest website URLs, PDFs, DOCX, TXT, Markdown, CSVs, and custom Q&A pairs with structured chunking and pgvector search.',
  },
  {
    icon: Sparkles,
    title: 'Configurable Behaviour',
    description:
      'Define system instructions, tone, formality, response length, fallback messages, and strict rules per chatbot.',
  },
  {
    icon: Layers,
    title: 'Isolated Shadow DOM Widget',
    description:
      'Embed on any website without CSS conflicts—preserving your custom colors, typography, avatars, and launcher position.',
  },
  {
    icon: Code2,
    title: 'Two-Line Deployment',
    description:
      'Publish an explicit configuration snapshot, allowlist host domains, and copy a lightweight script tag without exposing API keys.',
  },
  {
    icon: Lock,
    title: 'Multi-Tenant Isolation',
    description:
      'Enforced at PostgreSQL Row Level Security (RLS), composite tenant foreign keys, and role-based workspace permissions.',
  },
  {
    icon: Zap,
    title: 'Streaming AI Orchestration',
    description:
      'Server-side Groq chat streaming with citations, prompt boundaries, rate limits, and atomic monthly quota enforcement.',
  },
]

const steps = [
  {
    step: '01',
    title: 'Create & Train',
    description:
      'Create a workspace chatbot and ingest business docs, website pages, or Q&A entries into its isolated vector index.',
  },
  {
    step: '02',
    title: 'Customize & Preview',
    description:
      'Tune instructions, themes, avatars, and suggested questions, then test live RAG responses inside Chatbot Studio.',
  },
  {
    step: '03',
    title: 'Embed & Monitor',
    description:
      'Allowlist your domains, publish, drop the widget script on your website, and monitor conversations and token usage.',
  },
]

const planTiers = [
  {
    name: 'Free',
    desc: 'Evaluate the platform and launch an initial assistant.',
    items: ['Configurable chatbot cap', 'Knowledge storage allowance', 'Monthly message & token quotas'],
  },
  {
    name: 'Starter',
    desc: 'For small businesses automating everyday customer support.',
    items: ['Higher chatbot & storage limits', 'Domain allowlisting & Studio', 'Usage analytics'],
  },
  {
    name: 'Pro',
    desc: 'For growing SaaS & e-commerce teams scaling AI support.',
    highlight: true,
    items: ['Expanded monthly quota', 'Multiple AI model choices', 'Team workspaces & roles'],
  },
  {
    name: 'Business',
    desc: 'For agencies and multi-brand organizations.',
    items: ['Highest workspace allowances', 'Immutable audit logs', 'Priority support readiness'],
  },
]

const faqs = [
  {
    q: 'Do I or my website visitors need our own Groq API key?',
    a: 'No. Your published widget only carries a public chatbot identifier. All AI inference, knowledge retrieval, domain checks, and rate limits execute server-side through DEVANS IQ.',
  },
  {
    q: 'How is customer workspace data kept separate?',
    a: 'Every workspace uses PostgreSQL Row Level Security (RLS), server-validated workspace roles (Owner, Admin, Member), and composite foreign keys linking chatbots, chunks, domains, and conversations.',
  },
  {
    q: 'What knowledge formats can I train my chatbot on?',
    a: 'DEVANS IQ supports website URLs (with SSRF and private-IP protection), PDF, DOCX, TXT, Markdown, CSV, plain text entries, and structured Q&A pairs.',
  },
  {
    q: 'Will editing Studio drafts break my live website widget?',
    a: 'No. Your live widget serves from an explicit published configuration snapshot. Draft changes can be previewed inside Studio without affecting visitors until you click Republish.',
  },
  {
    q: 'Are commercial subscription prices finalized?',
    a: 'Final commercial pricing and payment gateway activation remain pending owner review prior to public commercial launch. Configurable plan entitlements and limits are already enforced server-side.',
  },
]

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
  const [previewTab, setPreviewTab] = useState<'rag' | 'snippet'>('rag')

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
              <a href="#knowledge" onClick={() => setMobileMenuOpen(false)} className="hover:text-[#F8FAFC]">
                Knowledge & Training
              </a>
              <a href="#pricing" onClick={() => setMobileMenuOpen(false)} className="hover:text-[#F8FAFC]">
                Plans
              </a>
              <a href="#faq" onClick={() => setMobileMenuOpen(false)} className="hover:text-[#F8FAFC]">
                FAQ
              </a>
              <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="pt-1 text-[#F8FAFC] font-medium">
                Log in to Dashboard
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main>
        {/* 1. Hero Section */}
        <section className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-28">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(124,92,252,0.16),transparent_60%)]" />
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <Badge variant="secondary" className="mb-6">
                B2B AI Chatbot Platform
              </Badge>
              <h1 className="text-4xl font-bold tracking-tight text-[#F8FAFC] sm:text-6xl">
                Intelligence Behind{' '}
                <span className="bg-gradient-to-r from-[#7C5CFC] to-[#22D3EE] bg-clip-text text-transparent">
                  Every Conversation
                </span>
              </h1>
              <p className="mt-6 text-lg leading-relaxed text-[#94A3B8]">
                A platform that helps businesses build, train, customize, and deploy AI chatbots using
                their own knowledge—with multi-tenant security and a two-line website embed.
              </p>
              <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
                <Link to="/signup">
                  <Button size="lg">
                    Create Workspace <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <a href="#how-it-works">
                  <Button variant="secondary" size="lg">
                    See How It Works
                  </Button>
                </a>
              </div>
            </div>

            {/* Interactive Product Preview */}
            <div className="mx-auto mt-14 max-w-5xl rounded-2xl border border-white/[0.08] bg-[#111827]/90 p-2 shadow-2xl">
              <div className="rounded-xl border border-white/[0.06] bg-[#080D18] p-5 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#7C5CFC]/20 text-[#7C5CFC]">
                      <Bot className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold">Support Assistant — Studio Preview</div>
                      <div className="text-xs text-[#94A3B8]">Sample UI preview • Workspace isolated</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewTab('rag')}
                      className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        previewTab === 'rag'
                          ? 'bg-[#7C5CFC] text-white'
                          : 'bg-[#111827] text-[#94A3B8] hover:text-[#F8FAFC]'
                      }`}
                    >
                      RAG Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab('snippet')}
                      className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        previewTab === 'snippet'
                          ? 'bg-[#7C5CFC] text-white'
                          : 'bg-[#111827] text-[#94A3B8] hover:text-[#F8FAFC]'
                      }`}
                    >
                      Embed Snippet
                    </button>
                  </div>
                </div>

                {previewTab === 'rag' ? (
                  <div className="mt-6 grid gap-6 md:grid-cols-2">
                    <div className="space-y-3 rounded-xl border border-white/[0.06] bg-[#111827] p-4">
                      <div className="text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
                        Indexed Knowledge Sources
                      </div>
                      <div className="flex items-center justify-between rounded-lg bg-[#182235] px-3 py-2.5 text-sm">
                        <span className="flex items-center gap-2 truncate">
                          <Globe className="h-4 w-4 shrink-0 text-[#22D3EE]" />
                          https://docs.example.com
                        </span>
                        <Badge variant="success">Indexed</Badge>
                      </div>
                      <div className="flex items-center justify-between rounded-lg bg-[#182235] px-3 py-2.5 text-sm">
                        <span className="flex items-center gap-2 truncate">
                          <FileText className="h-4 w-4 shrink-0 text-[#7C5CFC]" />
                          return-policy-2026.pdf
                        </span>
                        <Badge variant="success">Indexed</Badge>
                      </div>
                    </div>

                    <div className="flex flex-col justify-between rounded-xl border border-white/[0.06] bg-[#111827] p-4">
                      <div className="space-y-3">
                        <div className="flex items-start gap-2.5">
                          <div className="rounded-lg bg-[#182235] px-3 py-2 text-xs text-[#F8FAFC]">
                            What is your 30-day return policy?
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1.5">
                          <div className="rounded-lg border border-[#7C5CFC]/30 bg-[#7C5CFC]/20 px-3 py-2 text-xs text-[#F8FAFC]">
                            Unused items may be returned within 30 days of delivery for a full refund.
                          </div>
                          <span className="rounded border border-white/10 px-2 py-0.5 text-[10px] text-[#94A3B8]">
                            Citation: return-policy-2026.pdf
                          </span>
                        </div>
                      </div>
                      <div className="mt-4 flex items-center gap-2 rounded-lg border border-white/10 bg-[#080D18] px-3 py-2 text-xs text-[#94A3B8]">
                        <MessageSquare className="h-3.5 w-3.5" />
                        Ask a question grounded in your workspace docs...
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-6 space-y-3 rounded-xl border border-white/[0.06] bg-[#111827] p-5">
                    <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                      <span>Paste before &lt;/body&gt; on any allowlisted website</span>
                      <Badge variant="secondary">Zero API keys exposed</Badge>
                    </div>
                    <pre className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#080D18] p-4 font-mono text-xs text-[#22D3EE]">
{`<script
  src="https://YOUR-DEVANS-IQ-DOMAIN/widget.js"
  data-chatbot-id="PUBLIC_CHATBOT_ID"
  defer>
</script>`}
                    </pre>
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
              <h2 className="text-3xl font-bold tracking-tight">Built for Real Business Workflows</h2>
              <p className="mt-3 text-[#94A3B8]">
                Everything required to move from scattered business documents to a secure, embedded
                AI assistant.
              </p>
            </div>
            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {capabilities.map((f) => (
                <Card key={f.title} className="transition-colors hover:border-white/15">
                  <CardHeader>
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#7C5CFC]/15 text-[#7C5CFC]">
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
              <h2 className="text-3xl font-bold tracking-tight">How It Works</h2>
              <p className="mt-3 text-[#94A3B8]">Three clear steps from workspace setup to live deployment.</p>
            </div>
            <div className="mt-12 grid gap-8 md:grid-cols-3">
              {steps.map((s) => (
                <div
                  key={s.step}
                  className="rounded-xl border border-white/[0.08] bg-[#111827] p-6"
                >
                  <span className="text-xs font-bold tracking-widest text-[#22D3EE]">
                    STEP {s.step}
                  </span>
                  <h3 className="mt-3 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">{s.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Knowledge Training & 5. Customization / Deployment */}
        <section id="knowledge" className="border-t border-white/[0.06] py-20">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
            <Card className="p-2">
              <CardHeader>
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#22D3EE]">
                  <Database className="h-4 w-4" /> Knowledge Training Engine
                </div>
                <CardTitle className="text-xl">Train From Files, Websites &amp; Q&amp;A</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm text-[#94A3B8]">
                <p>
                  Asynchronous ingestion validates sources, protects against SSRF and oversized uploads,
                  extracts clean text, generates 384-dimensional embeddings, and stores isolated vectors
                  per chatbot.
                </p>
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
                  <Palette className="h-4 w-4" /> Studio &amp; Shadow DOM Widget
                </div>
                <CardTitle className="text-xl">Custom Branded, Domain-Protected Deployment</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm text-[#94A3B8]">
                <p>
                  Match your brand palette, header title, avatar, corner radius, and launcher position.
                  Published snapshots prevent unfinished drafts from leaking to live website visitors.
                </p>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-lg border border-white/[0.06] bg-[#080D18] p-3">
                    Shadow DOM style isolation
                  </div>
                  <div className="rounded-lg border border-white/[0.06] bg-[#080D18] p-3">
                    Server-enforced domain allowlist
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 6. Analytics & Business Features */}
        <section className="border-t border-white/[0.06] bg-[#111827]/40 py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight">Analytics &amp; Governance Ready</h2>
              <p className="mt-3 text-[#94A3B8]">
                Built for operational teams needing clear usage visibility and multi-user governance.
              </p>
            </div>
            <div className="mt-12 grid gap-6 sm:grid-cols-3">
              <Card>
                <CardHeader>
                  <BarChart3 className="mb-2 h-5 w-5 text-[#22D3EE]" />
                  <CardTitle className="text-base">Real Usage Analytics</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-[#94A3B8]">
                  Track conversations, message counts, token usage, daily trends, and per-chatbot
                  activity with date filters.
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <Users className="mb-2 h-5 w-5 text-[#7C5CFC]" />
                  <CardTitle className="text-base">Workspaces &amp; Roles</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-[#94A3B8]">
                  Invite collaborators via expiring tokens with server-enforced Owner, Admin, and Member
                  role permissions.
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <ShieldCheck className="mb-2 h-5 w-5 text-[#22D3EE]" />
                  <CardTitle className="text-base">Immutable Audit Trail</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-[#94A3B8]">
                  Append-only workspace audit logs and atomic server-side quota enforcement across Studio
                  and public widgets.
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* 7. Pricing Plans */}
        <section id="pricing" className="border-t border-white/[0.06] py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight">Structured Plans as You Scale</h2>
              <p className="mt-3 text-[#94A3B8]">
                Commercial pricing is finalized prior to billing activation. Plan entitlements and usage
                quotas are enforced server-side.
              </p>
            </div>
            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {planTiers.map((tier) => (
                <Card
                  key={tier.name}
                  className={tier.highlight ? 'border-[#7C5CFC]/50 bg-[#182235]/70' : ''}
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>{tier.name}</CardTitle>
                      {tier.highlight && <Badge>Recommended Tier</Badge>}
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
        <section id="faq" className="border-t border-white/[0.06] bg-[#111827]/40 py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-center text-3xl font-bold tracking-tight">
              Frequently Asked Questions
            </h2>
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
            <div className="rounded-2xl border border-[#7C5CFC]/30 bg-gradient-to-b from-[#182235]/80 to-[#111827] p-8 sm:p-12">
              <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#7C5CFC]/20 text-[#22D3EE]">
                <Activity className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Build Your First Grounded AI Chatbot
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm text-[#94A3B8]">
                Create an isolated workspace, ingest your docs, test live answers in Studio, and embed
                in minutes.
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

      {/* 10. Footer */}
      <footer className="border-t border-white/[0.08] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
            <BrandLogo showTagline />
            <nav className="flex flex-wrap gap-6 text-xs text-[#94A3B8]" aria-label="Footer">
              <Link to="/privacy" className="hover:text-[#F8FAFC]">
                Privacy Policy (Draft)
              </Link>
              <Link to="/terms" className="hover:text-[#F8FAFC]">
                Terms of Service (Draft)
              </Link>
              <Link to="/refund-policy" className="hover:text-[#F8FAFC]">
                Refund &amp; Cancellation (Draft)
              </Link>
              <Link to="/data-retention" className="hover:text-[#F8FAFC]">
                Data Retention (Draft)
              </Link>
              <Link to="/login" className="hover:text-[#F8FAFC]">
                Login
              </Link>
              <Link to="/signup" className="hover:text-[#F8FAFC]">
                Sign up
              </Link>
            </nav>
          </div>
          <div className="mt-8 flex flex-col justify-between gap-2 border-t border-white/[0.06] pt-6 text-xs text-[#94A3B8] sm:flex-row">
            <span>© {CURRENT_YEAR} DEVANS IQ. Pre-launch production candidate.</span>
            <span>Legal &amp; company entity details marked for owner confirmation before public launch.</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
