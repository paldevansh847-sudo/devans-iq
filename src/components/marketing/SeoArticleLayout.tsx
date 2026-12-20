import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronRight } from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'

interface SeoArticleLayoutProps {
  category: string
  title: string
  subtitle: string
  readTime: string
  children: ReactNode
}

export function SeoArticleLayout({
  category,
  title,
  subtitle,
  readTime,
  children,
}: SeoArticleLayoutProps) {
  return (
    <div className="min-h-screen bg-[#04060B] text-[#F8FAFC]">
      <header className="border-b border-white/[0.08] bg-[#04060B]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/">
            <BrandLogo />
          </Link>
          <nav className="hidden items-center gap-6 text-xs text-[#94A3B8] md:flex" aria-label="Guide navigation">
            <Link to="/guides/add-ai-chatbot-to-website" className="hover:text-[#F8FAFC]">
              Embed Guide
            </Link>
            <Link to="/use-cases/ecommerce-chatbot" className="hover:text-[#F8FAFC]">
              E-Commerce
            </Link>
            <Link to="/use-cases/agency-multi-tenant" className="hover:text-[#F8FAFC]">
              Agencies
            </Link>
            <a href="/#pricing" className="hover:text-[#F8FAFC]">
              Pricing
            </a>
          </nav>
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="text-xs font-medium text-[#CBD5E1] hover:text-white"
            >
              Sign in
            </Link>
            <Link
              to="/signup"
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-[#050811] hover:bg-blue-50"
            >
              Start Free <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <nav className="mb-6 flex items-center gap-1.5 text-xs text-[#94A3B8]" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-[#F8FAFC]">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="text-[#CBD5E1]">{category}</span>
        </nav>

        <div className="mb-10 border-b border-white/[0.08] pb-8">
          <div className="mb-3 flex flex-wrap items-center gap-3 text-xs">
            <span className="rounded-full border border-[#22D3EE]/30 bg-[#22D3EE]/10 px-3 py-1 font-medium text-[#22D3EE]">
              {category}
            </span>
            <span className="text-[#94A3B8]">{readTime}</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {title}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#94A3B8]">{subtitle}</p>
        </div>

        <article className="space-y-8 text-sm leading-relaxed text-[#CBD5E1] sm:text-base">
          {children}
        </article>

        <section className="mt-14 rounded-2xl border border-[#22D3EE]/25 bg-[linear-gradient(135deg,rgba(124,92,252,0.16),rgba(34,211,238,0.08))] p-6 sm:p-8">
          <h2 className="text-xl font-bold text-white">
            Ready to deploy your knowledge-grounded AI assistant?
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[#CBD5E1]">
            Start on the Free workspace tier (₹0 forever, up to 2 chatbots and 200 messages/month) with no API keys exposed in your website code.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/signup"
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#050811] hover:bg-blue-50"
            >
              Create Free Workspace <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/#pricing"
              className="inline-flex items-center rounded-full border border-white/15 bg-black/30 px-5 py-2.5 text-xs font-medium text-white hover:bg-white/10"
            >
              Compare INR Plans
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.08] py-10 text-xs text-[#94A3B8]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <span>DEVANS IQ — Intelligence Behind Every Conversation.</span>
          <div className="flex flex-wrap gap-5">
            <Link to="/guides/add-ai-chatbot-to-website" className="hover:text-[#F8FAFC]">
              Embed Guide
            </Link>
            <Link to="/use-cases/ecommerce-chatbot" className="hover:text-[#F8FAFC]">
              E-Commerce
            </Link>
            <Link to="/use-cases/agency-multi-tenant" className="hover:text-[#F8FAFC]">
              Agencies
            </Link>
            <Link to="/privacy" className="hover:text-[#F8FAFC]">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-[#F8FAFC]">
              Terms
            </Link>
            <Link to="/cookie-policy" className="hover:text-[#F8FAFC]">
              Cookies
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
