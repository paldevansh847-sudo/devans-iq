import { useState, type FormEvent } from 'react'
import { CheckCircle2, Sparkles } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'

export function OnboardingCard() {
  const { user, profile, workspace, currentRole, refreshWorkspace } = useAuth()
  const navigate = useNavigate()
  const [wsName, setWsName] = useState(workspace?.name ?? '')
  const [botName, setBotName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!profile || profile.onboarding_completed || !workspace) {
    return null
  }

  const markComplete = async () => {
    if (!supabase || !user) return
    await supabase
      .from('profiles')
      .update({ onboarding_completed: true })
      .eq('id', user.id)
    await refreshWorkspace()
  }

  const handleComplete = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase || !user || !workspace) return
    setSaving(true)
    setError(null)

    const trimmedWs = wsName.trim()
    if (
      trimmedWs.length >= 2 &&
      trimmedWs !== workspace.name &&
      (currentRole === 'owner' || currentRole === 'admin')
    ) {
      const { error: wsErr } = await supabase
        .from('workspaces')
        .update({ name: trimmedWs })
        .eq('id', workspace.id)
      if (wsErr) {
        setError(wsErr.message)
        setSaving(false)
        return
      }
    }

    const trimmedBot = botName.trim()
    if (trimmedBot.length > 0) {
      const { error: botErr } = await supabase.from('chatbots').insert({
        workspace_id: workspace.id,
        name: trimmedBot,
        description: 'Created during workspace onboarding',
      })
      if (botErr) {
        setError(botErr.message)
        setSaving(false)
        return
      }
    }

    await markComplete()
    setSaving(false)
    if (trimmedBot.length > 0) {
      navigate('/dashboard/chatbots')
    }
  }

  return (
    <Card className="border-[#7C5CFC]/40 bg-gradient-to-br from-[#111827] to-[#182235]">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Sparkles className="h-5 w-5 text-[#22D3EE]" />
              Welcome to DEVANS IQ — Quick Setup
            </CardTitle>
            <CardDescription>
              Personalize your workspace and optionally create your first chatbot.
            </CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={markComplete} disabled={saving}>
            Skip for now
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleComplete} className="grid gap-4 md:grid-cols-2">
          {error && (
            <div className="md:col-span-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {error}
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="onboard-ws">1. Workspace Name</Label>
            <Input
              id="onboard-ws"
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              disabled={currentRole === 'member'}
              maxLength={80}
              placeholder="Acme Corp Support"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="onboard-bot">2. First Chatbot Name (Optional)</Label>
            <Input
              id="onboard-bot"
              value={botName}
              onChange={(e) => setBotName(e.target.value)}
              maxLength={100}
              placeholder="e.g. Support Assistant"
            />
          </div>
          <div className="md:col-span-2 flex items-center justify-between pt-2">
            <span className="flex items-center gap-1.5 text-xs text-[#94A3B8]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#22D3EE]" />
              You can invite teammates anytime in Settings.
            </span>
            <Button type="submit" disabled={saving}>
              {saving ? 'Finishing...' : 'Complete Setup'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
