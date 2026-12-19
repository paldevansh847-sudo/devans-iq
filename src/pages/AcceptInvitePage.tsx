import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/hooks/useAuth'
import { usePageMeta } from '@/lib/seo'
import { supabase } from '@/lib/supabase'

export function AcceptInvitePage() {
  usePageMeta({
    title: 'Accept Invitation — DEVANS IQ',
    description: 'Accept an expiring workspace team invitation on DEVANS IQ.',
    canonicalPath: '/accept-invite',
    noindex: true,
  })
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const navigate = useNavigate()
  const { user, loading, refreshWorkspace, switchWorkspace } = useAuth()

  const [accepting, setAccepting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const redirectTarget = `/accept-invite?token=${encodeURIComponent(token)}`

  const handleAccept = async () => {
    if (!supabase || !token) return
    setAccepting(true)
    setError(null)

    const { data, error: rpcError } = await supabase.rpc('accept_workspace_invitation', {
      invite_token: token,
    })

    setAccepting(false)
    if (rpcError) {
      setError(rpcError.message)
      return
    }

    await refreshWorkspace()
    if (typeof data === 'string') {
      switchWorkspace(data)
    }
    navigate('/dashboard', { replace: true })
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#080D18] px-4">
      <Link to="/" className="mb-8">
        <BrandLogo />
      </Link>
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <ShieldCheck className="h-5 w-5 text-[#22D3EE]" />
            Workspace Invitation
          </CardTitle>
          <CardDescription>
            Join a DEVANS IQ workspace using your verified email address.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!token ? (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              Missing invitation token. Please check the link you received.
            </div>
          ) : loading ? (
            <p className="text-sm text-[#94A3B8]">Checking authentication session...</p>
          ) : !user ? (
            <div className="space-y-4">
              <p className="text-sm text-[#94A3B8]">
                Please sign in or create an account with the invited email address to accept this
                invitation.
              </p>
              <div className="flex gap-3">
                <Link to={`/login?redirect=${encodeURIComponent(redirectTarget)}`} className="flex-1">
                  <Button className="w-full">Sign In</Button>
                </Link>
                <Link to={`/signup?redirect=${encodeURIComponent(redirectTarget)}`} className="flex-1">
                  <Button variant="secondary" className="w-full">
                    Create Account
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-lg border border-white/[0.08] bg-[#080D18] p-3 text-xs text-[#94A3B8]">
                Signed in as <strong className="text-[#F8FAFC]">{user.email}</strong>
              </div>
              {error && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
                  {error}
                </div>
              )}
              <Button onClick={handleAccept} className="w-full" disabled={accepting}>
                {accepting ? 'Accepting...' : 'Accept Invitation'}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
