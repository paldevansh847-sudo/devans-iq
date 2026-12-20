import { type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowLeft } from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'
import { Button } from '@/components/ui/button'

interface PublicLegalLayoutProps {
  title: string
  subtitle: string
  lastUpdated: string
  effectiveDate?: string
  isDraft?: boolean
  children: ReactNode
}

const CURRENT_YEAR = new Date().getFullYear()

export function PublicLegalLayout({
  title,
  subtitle,
  lastUpdated,
  effectiveDate,
  isDraft = true,
  children,
}: PublicLegalLayoutProps) {
  return (
    <div className="min-h-screen bg-[#080D18] text-[#F8FAFC]">
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#080D18]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="focus:outline-none">
            <BrandLogo />
          </Link>
          <div className="flex items-center gap-3">
            <Link to="/">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
              </Button>
            </Link>
            <Link to="/signup">
              <Button size="sm">Get Started</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        {isDraft && (
          <div
            role="note"
            className="mb-8 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-200"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <div>
                <strong className="font-semibold text-amber-100">
                  Draft Document — Legal Review Required Before Public Launch:
                </strong>{' '}
                This document accurately describes DEVANS IQ&apos;s implemented technical architecture,
                but includes marked <code className="text-amber-100">[OWNER CONFIRMATION REQUIRED]</code>{' '}
                placeholders and has not been formally reviewed by legal counsel. We strongly recommend
                review by qualified Indian legal counsel prior to commercial publication.
              </div>
            </div>
          </div>
        )}

        <header className="border-b border-white/[0.08] pb-6">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-2 text-sm text-[#94A3B8]">{subtitle}</p>
          <p className="mt-3 text-xs text-[#94A3B8]">
            {isDraft ? (
              <>
                Draft status: Prepared {lastUpdated} • Effective date:{' '}
                <span className="text-amber-300">[OWNER CONFIRMATION REQUIRED]</span>
              </>
            ) : (
              <>
                Effective Date: {effectiveDate ?? lastUpdated} • Last Updated: {lastUpdated}
              </>
            )}
          </p>
        </header>

        <article className="mt-8 space-y-8 text-sm leading-relaxed text-[#CBD5E1]">
          {children}
        </article>
      </main>

      <footer className="mt-16 border-t border-white/[0.08] py-8">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[#94A3B8] sm:px-6 lg:px-8">
          <span>
            © {CURRENT_YEAR} DEVANS IQ.{isDraft ? ' Draft pre-launch documentation.' : ''}
          </span>
          <nav className="flex flex-wrap gap-5" aria-label="Legal navigation">
            <Link to="/privacy" className="hover:text-[#F8FAFC]">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-[#F8FAFC]">
              Terms of Service
            </Link>
            <Link to="/cookie-policy" className="hover:text-[#F8FAFC]">
              Cookie Policy
            </Link>
            <Link to="/refund-policy" className="hover:text-[#F8FAFC]">
              Refund & Cancellation
            </Link>
            <Link to="/data-retention" className="hover:text-[#F8FAFC]">
              Data Retention
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
