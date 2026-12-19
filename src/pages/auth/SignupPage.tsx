import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Bot, Eye, EyeOff, MessageSquare, Network } from 'lucide-react'
import { AuthPageLayout } from '@/components/auth/AuthPageLayout'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'
import { usePageMeta } from '@/lib/seo'

const SIGNUP_HIGHLIGHTS = [
  {
    icon: <Bot className="h-[18px] w-[18px]" aria-hidden="true" />,
    title: 'Draft-to-Live Workflow',
    description: 'Validate prompts in Test Sandbox before going live on your site.',
  },
  {
    icon: <MessageSquare className="h-[18px] w-[18px]" aria-hidden="true" />,
    title: 'Real-Time Thread Telemetry',
    description: 'Monitor visitor conversations, message volume, and model latency.',
  },
  {
    icon: <Network className="h-[18px] w-[18px]" aria-hidden="true" />,
    title: 'One-Line Embed & Webhooks',
    description: 'Drop the widget into any app or trigger downstream workflows.',
  },
]

const inputClass =
  'w-full px-3 py-2 rounded-lg bg-[#0D0F16] text-[#F8FAFC] placeholder:text-[#94A3B8]/60 border border-[#222532] focus:border-[#6366F1] focus:outline-none focus:ring-1 focus:ring-[#6366F1] text-[14px] leading-[20px] transition-colors duration-150'

export function SignupPage() {
  usePageMeta({
    title: 'Create Account — DEVANS IQ Control Plane',
    description:
      'Create your DEVANS IQ workspace to train, customize, and deploy AI chatbots on your website.',
    canonicalPath: '/signup',
  })

  const [searchParams] = useSearchParams()
  const rawRedirect = searchParams.get('redirect')
  const safeRedirect =
    rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : '/dashboard'

  const [fullName, setFullName] = useState('')
  const [workspaceName, setWorkspaceName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [acceptPrivacy, setAcceptPrivacy] = useState(false)
  const [confirmAge, setConfirmAge] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    if (!isSupabaseConfigured || !supabase) {
      setError(
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local.',
      )
      return
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }

    if (!acceptTerms || !acceptPrivacy || !confirmAge) {
      setError('Please accept the Terms and Conditions, Privacy Policy, and age confirmation.')
      return
    }

    setLoading(true)
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          workspace_name: workspaceName.trim(),
        },
        emailRedirectTo: `${window.location.origin}${safeRedirect}`,
      },
    })
    setLoading(false)

    if (signUpError) {
      setError(signUpError.message)
      return
    }

    if (data.session) {
      setSuccess('Account created! Redirecting to dashboard...')
    } else {
      setSuccess(
        'Account created. Please check your inbox and click the verification link to activate your workspace.',
      )
    }
  }

  const loginLink =
    safeRedirect !== '/dashboard' ? `/login?redirect=${encodeURIComponent(safeRedirect)}` : '/login'

  return (
    <AuthPageLayout
      panelHeadline="Launch your AI chatbot control plane in minutes."
      panelDescription="Spin up your workspace, connect your knowledge base, and test Llama 3.3 assistants in a live sandbox before publishing."
      highlights={SIGNUP_HIGHLIGHTS}
      heading="Create your account"
      subheading="Set up your DEVANS IQ workspace and deploy your first chatbot."
      formAriaLabel="Create account form"
      maxWidthClass="max-w-[460px]"
      footer={
        <p className="text-[13px] leading-[18px] text-[#94A3B8]">
          Already have an account?{' '}
          <Link
            to={loginLink}
            className="text-[#C7D2FE] hover:text-[#F8FAFC] font-medium ml-1 transition-colors duration-150"
          >
            Sign in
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
        {success && (
          <div className="rounded-lg border border-[#10B981]/30 bg-[#0B2922] p-3 text-xs text-[#6EE7B7]">
            {success}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="signup-name"
              className="text-[12px] leading-[16px] tracking-[0.01em] font-medium text-[#F8FAFC]"
            >
              Full name
            </label>
            <input
              id="signup-name"
              name="fullName"
              type="text"
              autoComplete="name"
              required
              placeholder="Devansh Pal"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="signup-workspace"
              className="text-[12px] leading-[16px] tracking-[0.01em] font-medium text-[#F8FAFC]"
            >
              Workspace name
            </label>
            <input
              id="signup-workspace"
              name="workspaceName"
              type="text"
              required
              placeholder="Acme Support"
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor="signup-email"
            className="text-[12px] leading-[16px] tracking-[0.01em] font-medium text-[#F8FAFC]"
          >
            Work email
          </label>
          <input
            id="signup-email"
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
              htmlFor="signup-password"
              className="text-[12px] leading-[16px] tracking-[0.01em] font-medium text-[#F8FAFC]"
            >
              Password
            </label>
            <span className="text-[12px] leading-[14px] tracking-[0.02em] font-medium text-[#94A3B8]">
              Min. 8 characters
            </span>
          </div>
          <div className="relative flex items-center">
            <input
              id="signup-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              minLength={8}
              required
              placeholder="Create a strong password"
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

        {/* Required Agreements & Age Confirmation */}
        <div className="flex flex-col gap-2 pt-1 border-t border-[#181B25]">
          <label className="flex items-start gap-2 cursor-pointer pt-1">
            <input
              id="signup-terms"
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
              id="signup-privacy"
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

          <label className="flex items-start gap-2 cursor-pointer">
            <input
              id="signup-age"
              name="confirmAge"
              type="checkbox"
              required
              checked={confirmAge}
              onChange={(e) => setConfirmAge(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded bg-[#0D0F16] border border-[#222532] accent-[#4F46E5] cursor-pointer"
            />
            <span className="text-[13px] leading-[18px] text-[#94A3B8]">
              I confirm that I am 18 or above
            </span>
          </label>
        </div>

        {/* Primary Submit CTA */}
        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#4F46E5] text-white border border-[#6366F1]/40 hover:bg-[#6366F1] hover:shadow-[0_0_20px_rgba(99,102,241,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] disabled:opacity-60 disabled:cursor-not-allowed transition-all duration-150 cursor-pointer mt-1 text-[14px] leading-[20px] font-medium"
        >
          <span>{loading ? 'Creating account...' : 'Create Account'}</span>
          <ArrowRight className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </form>
    </AuthPageLayout>
  )
}
