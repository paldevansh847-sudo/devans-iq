import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, BookOpen, Eye, EyeOff, Shield, Zap } from 'lucide-react'
import { AuthPageLayout } from '@/components/auth/AuthPageLayout'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'
import { usePageMeta } from '@/lib/seo'

const LOGIN_HIGHLIGHTS = [
  {
    icon: <Zap className="h-[18px] w-[18px]" aria-hidden="true" />,
    title: 'Low-Latency Groq Inference',
    description: 'Stream Llama 3.3 responses with deterministic token controls.',
  },
  {
    icon: <BookOpen className="h-[18px] w-[18px]" aria-hidden="true" />,
    title: 'Grounded Knowledge Base',
    description: 'Sync PDFs, docs, and URLs with instant retrieval grounding.',
  },
  {
    icon: <Shield className="h-[18px] w-[18px]" aria-hidden="true" />,
    title: 'Isolated Workspaces',
    description: 'Scoped API keys, sandbox testing, and full thread auditability.',
  },
]

const inputClass =
  'w-full px-3 py-2 rounded-lg bg-[#0D0F16] text-[#F8FAFC] placeholder:text-[#94A3B8]/60 border border-[#222532] focus:border-[#6366F1] focus:outline-none focus:ring-1 focus:ring-[#6366F1] text-[14px] leading-[20px] transition-colors duration-150'

export function LoginPage() {
  usePageMeta({
    title: 'Sign In — DEVANS IQ Control Plane',
    description:
      'Sign in to your DEVANS IQ workspace to manage chatbots, knowledge bases, and deployment widgets.',
    canonicalPath: '/login',
  })

  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const rawRedirect = searchParams.get('redirect')
  const safeRedirect =
    rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : '/dashboard'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [acceptPrivacy, setAcceptPrivacy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!isSupabaseConfigured || !supabase) {
      setError(
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local.',
      )
      return
    }

    if (!acceptTerms || !acceptPrivacy) {
      setError('Please accept the Terms and Conditions and Privacy Policy to continue.')
      return
    }

    setLoading(true)
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    setLoading(false)

    if (authError) {
      setError(authError.message)
      return
    }

    navigate(safeRedirect, { replace: true })
  }

  const signupLink =
    safeRedirect !== '/dashboard' ? `/signup?redirect=${encodeURIComponent(safeRedirect)}` : '/signup'

  return (
    <AuthPageLayout
      panelHeadline="Control plane for production AI chatbots."
      panelDescription="Configure Groq-powered assistants, index private knowledge bases, and inspect live visitor threads from one unified workspace."
      highlights={LOGIN_HIGHLIGHTS}
      heading="Sign in to your workspace"
      subheading="Enter your credentials to access the DEVANS IQ Control Plane."
      formAriaLabel="Sign in form"
      maxWidthClass="max-w-[440px]"
      footer={
        <p className="text-[13px] leading-[18px] text-[#94A3B8]">
          Don&apos;t have an account?{' '}
          <Link
            to={signupLink}
            className="text-[#C7D2FE] hover:text-[#F8FAFC] font-medium ml-1 transition-colors duration-150"
          >
            Create account
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {!isSupabaseConfigured && (
          <div className="rounded-lg border border-amber-500/30 bg-[#2A1F0A] p-3 text-xs text-[#FCD34D]">
            Supabase environment variables are not configured yet. See{' '}
            <code>docs/SUPABASE-SETUP.md</code>.
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-[#EF4444]/30 bg-[#2D1215] p-3 text-xs text-[#FCA5A5]">
            {error}
          </div>
        )}

        <div className="flex flex-col gap-1">
          <label
            htmlFor="signin-email"
            className="text-[12px] leading-[16px] tracking-[0.01em] font-medium text-[#F8FAFC]"
          >
            Work email
          </label>
          <input
            id="signin-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="signin-password"
              className="text-[12px] leading-[16px] tracking-[0.01em] font-medium text-[#F8FAFC]"
            >
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-[12px] leading-[14px] tracking-[0.02em] font-medium text-[#C7D2FE] hover:text-[#F8FAFC] transition-colors duration-150"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative flex items-center">
            <input
              id="signin-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${inputClass} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2 inline-flex items-center justify-center w-7 h-7 rounded text-[#94A3B8] hover:text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
              ) : (
                <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Required Legal Agreements */}
        <div className="flex flex-col gap-2 pt-1 border-t border-[#181B25]">
          <label className="flex items-start gap-2 cursor-pointer pt-1">
            <input
              id="signin-terms"
              name="acceptTerms"
              type="checkbox"
              required
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded bg-[#0D0F16] border border-[#222532] accent-[#4F46E5] cursor-pointer"
            />
            <span className="text-[13px] leading-[18px] text-[#94A3B8]">
              I agree to the{' '}
              <Link
                to="/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#C7D2FE] hover:text-[#F8FAFC] underline"
              >
                Terms and Conditions
              </Link>
            </span>
          </label>

          <label className="flex items-start gap-2 cursor-pointer">
            <input
              id="signin-privacy"
              name="acceptPrivacy"
              type="checkbox"
              required
              checked={acceptPrivacy}
              onChange={(e) => setAcceptPrivacy(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded bg-[#0D0F16] border border-[#222532] accent-[#4F46E5] cursor-pointer"
            />
            <span className="text-[13px] leading-[18px] text-[#94A3B8]">
              I agree to the{' '}
              <Link
                to="/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#C7D2FE] hover:text-[#F8FAFC] underline"
              >
                Privacy Policy
              </Link>
            </span>
          </label>
        </div>

        {/* Primary Submit CTA */}
        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#4F46E5] text-white border border-[#6366F1]/40 hover:bg-[#6366F1] hover:shadow-[0_0_20px_rgba(99,102,241,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] disabled:opacity-60 disabled:cursor-not-allowed transition-all duration-150 cursor-pointer mt-1 text-[14px] leading-[20px] font-medium"
        >
          <span>{loading ? 'Signing in...' : 'Sign In'}</span>
          <ArrowRight className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </form>
    </AuthPageLayout>
  )
}
