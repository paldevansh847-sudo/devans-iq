import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Circle, Database, Eye, Palette, Sliders, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { Chatbot } from '@/types/database'
import type { ChatbotDraftConfig, SuggestedQuestion } from '@/types/studio'

export type StudioTab =
  | 'overview'
  | 'behaviour'
  | 'appearance'
  | 'questions'
  | 'deploy'
  | 'settings'
  | 'preview'

interface StudioOverviewTabProps {
  chatbot: Chatbot
  config: ChatbotDraftConfig
  suggestedQuestions: SuggestedQuestion[]
  onNavigateTab: (tab: StudioTab) => void
}

export function StudioOverviewTab({
  chatbot,
  config,
  suggestedQuestions,
  onNavigateTab,
}: StudioOverviewTabProps) {
  const enabledQuestions = suggestedQuestions.filter((q) => q.enabled)

  const checklist = [
    {
      label: 'System instructions defined',
      done: config.behaviour.systemInstructions.trim().length >= 10,
      tab: 'behaviour' as StudioTab,
    },
    {
      label: 'Welcome & fallback responses configured',
      done:
        config.behaviour.welcomeMessage.trim().length > 0 &&
        config.behaviour.fallbackResponse.trim().length > 0,
      tab: 'behaviour' as StudioTab,
    },
    {
      label: 'Widget appearance & branding set',
      done: config.appearance.headerTitle.trim().length > 0,
      tab: 'appearance' as StudioTab,
    },
    {
      label: `Suggested questions added (${enabledQuestions.length} active)`,
      done: enabledQuestions.length > 0,
      tab: 'questions' as StudioTab,
    },
  ]

  const completedCount = checklist.filter((c) => c.done).length

  return (
    <div className="space-y-6">
      {/* Identity & Metadata */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <CardTitle className="text-xl">{chatbot.name}</CardTitle>
                <Badge variant={chatbot.status === 'published' ? 'success' : 'muted'}>
                  {chatbot.status}
                </Badge>
              </div>
              <CardDescription className="mt-1">
                {chatbot.description || 'No description added yet. You can add one in Settings.'}
              </CardDescription>
            </div>
            <div className="text-right text-xs text-[#94A3B8] space-y-1">
              <div>
                Public ID: <code className="text-[#22D3EE]">{chatbot.public_id}</code>
              </div>
              <div>Created: {new Date(chatbot.created_at).toLocaleString()}</div>
              <div>Updated: {new Date(chatbot.updated_at).toLocaleString()}</div>
            </div>
          </div>
        </CardHeader>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Configuration Readiness */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Studio Configuration Progress</CardTitle>
              <Badge variant="secondary">
                {completedCount}/{checklist.length} ready
              </Badge>
            </div>
            <CardDescription>
              Complete these sections before connecting knowledge and AI inference in Phases 4–6.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {checklist.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigateTab(item.tab)}
                className="flex w-full items-center justify-between rounded-lg border border-white/[0.06] bg-[#080D18] px-3.5 py-2.5 text-left text-sm transition-colors hover:border-white/20 cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  {item.done ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  ) : (
                    <Circle className="h-4 w-4 text-[#94A3B8]/50 shrink-0" />
                  )}
                  <span className={item.done ? 'text-[#F8FAFC]' : 'text-[#94A3B8]'}>
                    {item.label}
                  </span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-[#94A3B8]" />
              </button>
            ))}
          </CardContent>
        </Card>

        {/* Quick Actions & Roadmap Notice */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Navigation</CardTitle>
            <CardDescription>
              Jump directly to configure behaviour, branding, or test the interactive preview.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              variant="secondary"
              className="w-full justify-between"
              onClick={() => onNavigateTab('behaviour')}
            >
              <span className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-[#7C5CFC]" /> Configure AI Behaviour & Prompt
              </span>
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              variant="secondary"
              className="w-full justify-between"
              onClick={() => onNavigateTab('appearance')}
            >
              <span className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-[#22D3EE]" /> Customize Widget Appearance
              </span>
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              variant="secondary"
              className="w-full justify-between"
              onClick={() => onNavigateTab('preview')}
            >
              <span className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-[#7C5CFC]" /> Open Interactive Live Preview
              </span>
              <ArrowRight className="h-4 w-4" />
            </Button>

            <Link to={`/dashboard/knowledge?chatbotId=${chatbot.id}`} className="block">
              <Button variant="secondary" className="w-full justify-between">
                <span className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-[#22D3EE]" /> Manage Knowledge Base
                </span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>

            <div className="mt-4 rounded-lg border border-white/[0.06] bg-[#080D18] p-3.5 text-xs text-[#94A3B8]">
              <div className="flex items-center gap-1.5 font-medium text-[#F8FAFC]">
                <Sparkles className="h-3.5 w-3.5 text-[#22D3EE]" />
                Upcoming Capabilities
              </div>
              <p className="mt-1">
                Groq AI inference (Phase 5) and live widget publishing (Phase 6) will connect
                directly to this chatbot&apos;s configuration and indexed knowledge.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
