import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Check,
  Eye,
  HelpCircle,
  LayoutDashboard,
  Palette,
  Rocket,
  RotateCcw,
  Save,
  Settings,
  Sliders,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChatbotPreviewWidget } from '@/components/studio/ChatbotPreviewWidget'
import { StudioAppearanceTab } from '@/components/studio/StudioAppearanceTab'
import { StudioBehaviourTab } from '@/components/studio/StudioBehaviourTab'
import { StudioOverviewTab, type StudioTab } from '@/components/studio/StudioOverviewTab'
import { StudioDeployTab } from '@/components/studio/StudioDeployTab'
import { StudioSettingsTab } from '@/components/studio/StudioSettingsTab'
import { StudioSuggestedQuestionsTab } from '@/components/studio/StudioSuggestedQuestionsTab'
import { useAuth } from '@/hooks/useAuth'
import { mergeDraftConfig } from '@/lib/studioDefaults'
import { supabase } from '@/lib/supabase'
import type { Chatbot } from '@/types/database'
import type { ChatbotDraftConfig, ChatbotSettingsRow, SuggestedQuestion } from '@/types/studio'

const STUDIO_TABS: Array<{ id: StudioTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'behaviour', label: 'Behaviour', icon: Sliders },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'questions', label: 'Suggested Questions', icon: HelpCircle },
  { id: 'deploy', label: 'Deploy', icon: Rocket },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'preview', label: 'Preview', icon: Eye },
]

export function ChatbotStudioPage() {
  const { chatbotId } = useParams<{ chatbotId: string }>()
  const navigate = useNavigate()
  const { workspace } = useAuth()

  const [activeTab, setActiveTab] = useState<StudioTab>('overview')
  const [chatbot, setChatbot] = useState<Chatbot | null>(null)
  const [settingsVersion, setSettingsVersion] = useState<number>(1)
  const [savedConfig, setSavedConfig] = useState<ChatbotDraftConfig | null>(null)
  const [publishedConfig, setPublishedConfig] = useState<ChatbotDraftConfig | null>(null)
  const [draftConfig, setDraftConfig] = useState<ChatbotDraftConfig | null>(null)
  const [questions, setQuestions] = useState<SuggestedQuestion[]>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveState, setSaveState] = useState<'idle' | 'saved' | 'error' | 'conflict'>('idle')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const hasUnsavedChanges =
    Boolean(savedConfig && draftConfig) &&
    JSON.stringify(savedConfig) !== JSON.stringify(draftConfig)

  const workspaceId = workspace?.id

  const applyLoadedStudio = useCallback(
    (
      bot: Chatbot | null,
      settingsRow: ChatbotSettingsRow | null,
      questionRows: SuggestedQuestion[],
      err: string | null,
    ) => {
      if (!bot) {
        setChatbot(null)
        setSavedConfig(null)
        setDraftConfig(null)
        setErrorMsg(err ?? 'Chatbot not found in the active workspace.')
        setLoading(false)
        return
      }

      const merged = mergeDraftConfig(settingsRow?.draft_config, bot.name)
      setChatbot(bot)
      setSettingsVersion(settingsRow?.version ?? 1)
      setSavedConfig(merged)
      setPublishedConfig(
        settingsRow?.published_config
          ? mergeDraftConfig(settingsRow.published_config, bot.name)
          : null,
      )
      setDraftConfig(merged)
      setQuestions(questionRows)
      setErrorMsg(null)
      setSaveState('idle')
      setLoading(false)
    },
    [],
  )

  const fetchStudioBundle = useCallback(
    async (wsId: string, botId: string) => {
      if (!supabase) return
      const [botRes, settingsRes, questionsRes] = await Promise.all([
        supabase
          .from('chatbots')
          .select('*')
          .eq('id', botId)
          .eq('workspace_id', wsId)
          .maybeSingle(),
        supabase
          .from('chatbot_settings')
          .select('*')
          .eq('chatbot_id', botId)
          .eq('workspace_id', wsId)
          .maybeSingle(),
        supabase
          .from('chatbot_suggested_questions')
          .select('*')
          .eq('chatbot_id', botId)
          .eq('workspace_id', wsId)
          .order('sort_order', { ascending: true }),
      ])

      if (botRes.error || !botRes.data) {
        applyLoadedStudio(null, null, [], botRes.error?.message ?? null)
        return
      }

      const bot = botRes.data as Chatbot
      let settingsRow = settingsRes.data as ChatbotSettingsRow | null
      if (!settingsRow && !settingsRes.error) {
        const defaultCfg = mergeDraftConfig(null, bot.name)
        const { data: inserted } = await supabase
          .from('chatbot_settings')
          .insert({
            chatbot_id: bot.id,
            workspace_id: wsId,
            draft_config: defaultCfg,
          })
          .select('*')
          .single()
        settingsRow = inserted as ChatbotSettingsRow | null
      }

      applyLoadedStudio(
        bot,
        settingsRow,
        !questionsRes.error && questionsRes.data ? (questionsRes.data as SuggestedQuestion[]) : [],
        null,
      )
    },
    [applyLoadedStudio],
  )

  const loadStudioData = useCallback(async () => {
    if (!workspaceId || !chatbotId) return
    await fetchStudioBundle(workspaceId, chatbotId)
  }, [chatbotId, fetchStudioBundle, workspaceId])

  useEffect(() => {
    if (!supabase || !workspaceId || !chatbotId) return
    let active = true
    Promise.resolve()
      .then(() => fetchStudioBundle(workspaceId, chatbotId))
      .catch(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [chatbotId, fetchStudioBundle, workspaceId])

  // Prevent accidental browser close/refresh with unsaved changes
  useEffect(() => {
    if (!hasUnsavedChanges) return
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [hasUnsavedChanges])

  const handleSaveConfig = async () => {
    if (!supabase || !workspace || !chatbot || !draftConfig) return

    if (!draftConfig.behaviour.systemInstructions.trim()) {
      setSaveState('error')
      setErrorMsg('System instructions cannot be empty.')
      return
    }
    if (!draftConfig.appearance.headerTitle.trim()) {
      setSaveState('error')
      setErrorMsg('Chat header title cannot be empty.')
      return
    }

    setSaving(true)
    setErrorMsg(null)

    const { data, error } = await supabase
      .from('chatbot_settings')
      .update({
        draft_config: draftConfig,
        version: settingsVersion,
      })
      .eq('chatbot_id', chatbot.id)
      .eq('workspace_id', workspace.id)
      .eq('version', settingsVersion)
      .select('*')
      .maybeSingle()

    setSaving(false)

    if (error) {
      if (error.code === '40001' || error.message.includes('Version mismatch')) {
        setSaveState('conflict')
        setErrorMsg(
          'Configuration was updated elsewhere. Reload the latest version before saving to avoid overwriting newer edits.',
        )
      } else {
        setSaveState('error')
        setErrorMsg(error.message)
      }
      return
    }

    if (!data) {
      setSaveState('conflict')
      setErrorMsg(
        'A newer version exists on the server. Reload the latest configuration before saving.',
      )
      return
    }

    const updated = data as ChatbotSettingsRow
    const merged = mergeDraftConfig(updated.draft_config, chatbot.name)
    setSettingsVersion(updated.version)
    setSavedConfig(merged)
    setDraftConfig(merged)
    setSaveState('saved')
  }

  const handleDiscard = () => {
    if (!savedConfig) return
    setDraftConfig(savedConfig)
    setSaveState('idle')
    setErrorMsg(null)
  }

  const handleBack = () => {
    if (
      hasUnsavedChanges &&
      !window.confirm('You have unsaved configuration edits. Leave without saving?')
    ) {
      return
    }
    navigate('/dashboard/chatbots')
  }

  if (loading) {
    return <div className="py-16 text-center text-sm text-[#94A3B8]">Loading Chatbot Studio...</div>
  }

  if (!chatbot || !draftConfig || !workspace) {
    return (
      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle>Chatbot Unavailable</CardTitle>
          <CardDescription>
            {errorMsg || 'This chatbot does not exist in the active workspace.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link to="/dashboard/chatbots">
            <Button variant="secondary">
              <ArrowLeft className="h-4 w-4" /> Back to My Chatbots
            </Button>
          </Link>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Studio Header & Save Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#111827] px-5 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="ghost" size="icon" onClick={handleBack} aria-label="Back to chatbots">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#7C5CFC]/15 text-[#7C5CFC] shrink-0">
            <Bot className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-lg font-semibold">{chatbot.name}</h1>
              <Badge variant="muted" className="capitalize">
                {chatbot.status}
              </Badge>
            </div>
            <div className="truncate text-xs text-[#94A3B8]">
              Workspace: <span className="text-[#F8FAFC]">{workspace.name}</span> • Draft v
              {settingsVersion}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasUnsavedChanges && (
            <Badge variant="warning" className="gap-1">
              <AlertTriangle className="h-3 w-3" /> Unsaved changes
            </Badge>
          )}
          {!hasUnsavedChanges && saveState === 'saved' && (
            <Badge variant="success" className="gap-1">
              <Check className="h-3 w-3" /> Saved
            </Badge>
          )}

          {hasUnsavedChanges && (
            <Button variant="ghost" size="sm" onClick={handleDiscard} disabled={saving}>
              <RotateCcw className="h-3.5 w-3.5" /> Discard
            </Button>
          )}
          <Button
            size="sm"
            onClick={handleSaveConfig}
            disabled={saving || !hasUnsavedChanges}
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save Configuration'}
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          <span>{errorMsg}</span>
          {saveState === 'conflict' && (
            <Button size="sm" variant="secondary" onClick={loadStudioData}>
              Reload Latest
            </Button>
          )}
        </div>
      )}

      {/* Studio Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-white/[0.08] pb-3">
        {STUDIO_TABS.map((tab) => {
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[#7C5CFC] text-white'
                  : 'text-[#94A3B8] hover:bg-white/5 hover:text-[#F8FAFC]'
              }`}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* Active Studio Section */}
      {activeTab === 'overview' && (
        <StudioOverviewTab
          chatbot={chatbot}
          config={draftConfig}
          suggestedQuestions={questions}
          onNavigateTab={setActiveTab}
        />
      )}

      {activeTab === 'behaviour' && (
        <StudioBehaviourTab
          behaviour={draftConfig.behaviour}
          ai={draftConfig.ai}
          onChange={(behaviour) => {
            setSaveState('idle')
            setDraftConfig({ ...draftConfig, behaviour })
          }}
          onChangeAi={(ai) => {
            setSaveState('idle')
            setDraftConfig({ ...draftConfig, ai })
          }}
        />
      )}

      {activeTab === 'appearance' && (
        <StudioAppearanceTab
          workspaceId={workspace.id}
          chatbotId={chatbot.id}
          appearance={draftConfig.appearance}
          onChange={(appearance) => {
            setSaveState('idle')
            setDraftConfig({ ...draftConfig, appearance })
          }}
        />
      )}

      {activeTab === 'questions' && (
        <StudioSuggestedQuestionsTab
          workspaceId={workspace.id}
          chatbotId={chatbot.id}
          questions={questions}
          onRefresh={loadStudioData}
        />
      )}

      {activeTab === 'deploy' && (
        <StudioDeployTab
          workspaceId={workspace.id}
          chatbot={chatbot}
          draftConfig={draftConfig}
          publishedConfig={publishedConfig}
          hasUnsavedDraft={hasUnsavedChanges}
          onRefresh={loadStudioData}
        />
      )}

      {activeTab === 'settings' && (
        <StudioSettingsTab
          workspaceId={workspace.id}
          chatbot={chatbot}
          onUpdated={loadStudioData}
        />
      )}

      {activeTab === 'preview' && (
        <ChatbotPreviewWidget
          chatbotId={chatbot.id}
          appearance={draftConfig.appearance}
          behaviour={draftConfig.behaviour}
          suggestedQuestions={questions}
          hasUnsavedChanges={hasUnsavedChanges}
        />
      )}
    </div>
  )
}
