import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BrandLogo } from '@/components/BrandLogo'

export interface AuthHighlight {
  icon: ReactNode
  title: string
  description: string
}

interface AuthPageLayoutProps {
  panelHeadline: string
  panelDescription: string
  highlights: AuthHighlight[]
  heading: string
  subheading: string
  formAriaLabel: string
  maxWidthClass?: string
  children: ReactNode
  footer: ReactNode
}

export function AuthPageLayout({
  panelHeadline,
  panelDescription,
  highlights,
  heading,
  subheading,
  formAriaLabel,
  maxWidthClass = 'max-w-[440px]',
  children,
  footer,
}: AuthPageLayoutProps) {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#090A0F] text-[#F8FAFC] antialiased selection:bg-[#4F46E5]/30 selection:text-[#F8FAFC]">
      {/* Left Architectural Brand & Platform Panel (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-5 min-h-screen bg-[#0D0F16] border-r border-[#222532] p-8 flex-col justify-between">
        <div className="flex flex-col gap-8">
          {/* Brand Mark */}
          <Link
            to="/"
            className="inline-flex items-center gap-2 w-fit focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] rounded"
          >
            <BrandLogo />
            <span className="text-[12px] leading-[14px] tracking-[0.02em] font-medium px-1.5 py-0.5 rounded bg-[#181B24] text-[#94A3B8] border border-[#222532]">
              IQ
            </span>
          </Link>

          {/* Editorial Value Prop */}
          <div className="flex flex-col gap-3 max-w-md">
            <div className="inline-flex items-center gap-1.5 w-fit px-2 py-1 rounded-full bg-[#11131A] border border-[#222532]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" aria-hidden="true" />
              <span className="font-mono text-[12px] leading-[16px] font-medium text-[#94A3B8]">
                Groq LPU · Operational
              </span>
            </div>
            <h2 className="text-[28px] leading-[34px] tracking-[-0.02em] font-semibold text-[#F8FAFC] text-balance">
              {panelHeadline}
            </h2>
            <p className="text-[14px] leading-[20px] text-[#94A3B8] text-pretty">
              {panelDescription}
            </p>
          </div>

          {/* Platform Highlights */}
          <div className="flex flex-col gap-4 max-w-md">
            {highlights.map((item) => (
              <div key={item.title} className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#1E1F3B] border border-[#6366F1]/20 flex items-center justify-center shrink-0 text-[#C7D2FE]">
                  {item.icon}
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[15px] leading-[22px] tracking-[-0.01em] font-semibold text-[#F8FAFC]">
                    {item.title}
                  </span>
                  <span className="text-[13px] leading-[18px] text-[#94A3B8]">
                    {item.description}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Subtle Platform Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-[#222532]">
          <span className="text-[12px] leading-[14px] tracking-[0.02em] font-medium text-[#94A3B8]">
            DEVANS IQ Control Plane
          </span>
        </div>
      </aside>

      {/* Right Auth Stage */}
      <main className="lg:col-span-7 min-h-screen flex flex-col items-center justify-center px-4 py-8 bg-[#090A0F]">
        <div className={`w-full ${maxWidthClass} flex flex-col gap-6`}>
          {/* Mobile Brand Header */}
          <div className="flex lg:hidden flex-col items-center text-center gap-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] rounded"
            >
              <BrandLogo />
              <span className="text-[12px] leading-[14px] tracking-[0.02em] font-medium px-1.5 py-0.5 rounded bg-[#181B24] text-[#94A3B8] border border-[#222532]">
                IQ
              </span>
            </Link>
          </div>

          {/* Auth Heading */}
          <div className="flex flex-col gap-1">
            <h1 className="text-[24px] leading-[32px] tracking-[-0.02em] font-semibold text-[#F8FAFC] text-balance">
              {heading}
            </h1>
            <p className="text-[14px] leading-[20px] text-[#94A3B8] text-pretty">
              {subheading}
            </p>
          </div>

          {/* Elevated Auth Card */}
          <section
            aria-label={formAriaLabel}
            className="bg-[#11131A] border border-[#222532] rounded-xl p-6 flex flex-col gap-5 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.65)]"
          >
            {children}
          </section>

          {/* Footer Link */}
          <div className="flex flex-col items-center gap-3 text-center">{footer}</div>
        </div>
      </main>
    </div>
  )
}
