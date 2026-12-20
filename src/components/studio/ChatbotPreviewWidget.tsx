import { useState, type FormEvent } from 'react'
import {
  Bot,
  Compass,
  Headphones,
  MessageSquare,
  Monitor,
  Send,
  Shield,
  Smartphone,
  Sparkles,
  X,
  Zap,
} from 'lucide-react'
import { FormattedChatText } from '@/components/FormattedChatText'
import { useAuth } from '@/hooks/useAuth'
import type {
  ChatbotAppearanceConfig,
  ChatbotBehaviourConfig,
  PresetAvatarId,
  SuggestedQuestion,
} from '@/types/studio'

interface Citation {
  title: string
  type: string
  url: string | null
  similarity: number
}

interface PreviewMessage {
  id: string
  role: 'user' | 'assistant' | 'notice'
  text: string
  citations?: Citation[]
}

interface ChatbotPreviewWidgetProps {
  chatbotId: string
  appearance: ChatbotAppearanceConfig
  behaviour: ChatbotBehaviourConfig
  suggestedQuestions: SuggestedQuestion[]
  hasUnsavedChanges: boolean
}

export function AvatarIcon({
  avatarType,
  avatarId,
  customAvatarUrl,
  primaryColor,
  size = 'md',
}: {
  avatarType: 'preset' | 'custom'
  avatarId: PresetAvatarId
  customAvatarUrl: string | null
  primaryColor: string
  size?: 'sm' | 'md'
}) {
  const dim = size === 'sm' ? 'h-7 w-7' : 'h-9 w-9'
  const iconDim = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'

  if (avatarType === 'custom' && customAvatarUrl) {
    return (
      <img
        src={customAvatarUrl}
        alt="Chatbot avatar"
        className={`${dim} rounded-full object-cover border border-white/20 shrink-0`}
      />
    )
  }

  const Icon =
    avatarId === 'bot'
      ? Bot
      : avatarId === 'shield'
        ? Shield
        : avatarId === 'compass'
          ? Compass
          : avatarId === 'headphones'
            ? Headphones
            : avatarId === 'zap'
              ? Zap
              : Sparkles

  return (
    <div
      className={`${dim} flex items-center justify-center rounded-full text-white shrink-0`}
      style={{ backgroundColor: primaryColor }}
    >
      <Icon className={iconDim} />
    </div>
  )
}

export function ChatbotPreviewWidget({
  chatbotId,
  appearance,
  behaviour,
  suggestedQuestions,
  hasUnsavedChanges,
}: ChatbotPreviewWidgetProps) {
  const { session } = useAuth()
  const [mode, setMode] = useState<'simulation' | 'live_ai'>('live_ai')
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop')
  const [widgetOpen, setWidgetOpen] = useState(true)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<PreviewMessage[]>([])
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [streaming, setStreaming] = useState(false)

  const enabledSuggestions = suggestedQuestions.filter((q) => q.enabled)
  const activeWelcome = appearance.welcomeMessage.trim() || behaviour.welcomeMessage.trim()

  const radiusClass =
    appearance.borderRadius === 'sharp'
      ? 'rounded-md'
      : appearance.borderRadius === 'pill'
        ? 'rounded-3xl'
        : 'rounded-2xl'

  const fontStyle =
    appearance.fontFamily === 'Georgia'
      ? 'Georgia, serif'
      : appearance.fontFamily === 'JetBrains Mono'
        ? 'ui-monospace, SFMono-Regular, Menlo, monospace'
        : appearance.fontFamily === 'System UI'
          ? 'system-ui, -apple-system, sans-serif'
          : 'Inter, system-ui, sans-serif'

  const widgetWidthClass =
    viewport === 'mobile'
      ? 'w-full'
      : appearance.widgetSize === 'compact'
        ? 'w-[320px]'
        : appearance.widgetSize === 'large'
          ? 'w-[410px]'
          : 'w-[360px]'

  const pushSimulatedTurn = (text: string) => {
    const nowId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    setMessages((prev) => [
      ...prev,
      { id: `${nowId}-u`, role: 'user', text },
      {
        id: `${nowId}-n`,
        role: 'notice',
        text: `Design simulation only. Switch to "Live Groq AI" above to stream real inference. Configured tone: ${behaviour.tone}, language: ${behaviour.language}.`,
      },
    ])
  }

  const streamLiveGroqTurn = async (text: string) => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
    const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
    if (!supabaseUrl || !supabaseAnonKey || !session?.access_token) {
      setMessages((prev) => [
        ...prev,
        { id: `${Date.now()}-u`, role: 'user', text },
        {
          id: `${Date.now()}-err`,
          role: 'notice',
          text: 'Authentication session or Supabase URL is missing.',
        },
      ])
      return
    }

    const userMsgId = `${Date.now()}-u`
    const botMsgId = `${Date.now()}-a`

    const history = messages
      .filter((m): m is PreviewMessage & { role: 'user' | 'assistant' } => m.role === 'user' || m.role === 'assistant')
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.text }))

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', text },
      { id: botMsgId, role: 'assistant', text: '' },
    ])
    setStreaming(true)

    try {
      const response = await fetch(`${supabaseUrl}/functions/v1/studio-chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          chatbotId,
          message: text,
          conversationId,
          history,
        }),
      })

      if (!response.ok || !response.body) {
        const errText = await response.text().catch(() => `HTTP ${response.status}`)
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botMsgId
              ? { ...m, role: 'notice', text: `Studio chat error (${response.status}): ${errText}` }
              : m,
          ),
        )
        setStreaming(false)
        return
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let pendingCitations: Citation[] = []

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''

        for (const rawLine of lines) {
          const line = rawLine.trim()
          if (!line.startsWith('data:')) continue
          try {
            const evt = JSON.parse(line.slice(5).trim()) as {
              type: string
              text?: string
              citations?: Citation[]
              conversationId?: string
              error?: string
            }

            if (evt.type === 'citations' && evt.citations) {
              pendingCitations = evt.citations
            } else if (evt.type === 'delta' && evt.text) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === botMsgId
                    ? { ...m, text: m.text + evt.text, citations: pendingCitations }
                    : m,
                ),
              )
            } else if (evt.type === 'done' && evt.conversationId) {
              setConversationId(evt.conversationId)
            } else if (evt.type === 'error') {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === botMsgId
                    ? { ...m, role: 'notice', text: evt.error || 'Groq inference failed.' }
                    : m,
                ),
              )
            }
          } catch {
            // Ignore malformed SSE chunks
          }
        }
      }
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === botMsgId
            ? {
                ...m,
                role: 'notice',
                text: err instanceof Error ? err.message : 'Failed to connect to studio-chat.',
              }
            : m,
        ),
      )
    } finally {
      setStreaming(false)
    }
  }

  const sendMessage = async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || streaming) return
    setInput('')
    if (mode === 'simulation') {
      pushSimulatedTurn(trimmed)
    } else {
      await streamLiveGroqTurn(trimmed)
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    await sendMessage(input)
  }

  const isLightSurface =
    appearance.surfaceColor.toLowerCase() === '#ffffff' ||
    appearance.surfaceColor.toLowerCase() === '#fff'
  const borderCol = isLightSurface ? 'rgba(15, 23, 42, 0.12)' : 'rgba(248, 250, 252, 0.12)'
  const mutedTextCol = isLightSurface ? '#475569' : '#94A3B8'

  return (
    <div className="space-y-4">
      {/* Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#111827] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex rounded-lg border border-white/10 bg-[#080D18] p-0.5">
            <button
              type="button"
              onClick={() => setMode('live_ai')}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                mode === 'live_ai'
                  ? 'bg-[#7C5CFC] text-white'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <Zap className="h-3.5 w-3.5" /> Live Groq AI
            </button>
            <button
              type="button"
              onClick={() => setMode('simulation')}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                mode === 'simulation'
                  ? 'bg-[#7C5CFC] text-white'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Design Simulation
            </button>
          </div>

          {hasUnsavedChanges && (
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-300">
              {mode === 'live_ai'
                ? 'Save configuration to test edited Behaviour on server'
                : 'Showing unsaved appearance edits'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-white/10 bg-[#080D18] p-0.5">
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                viewport === 'desktop'
                  ? 'bg-[#182235] text-white'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" /> Desktop
            </button>
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                viewport === 'mobile'
                  ? 'bg-[#182235] text-white'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" /> Mobile
            </button>
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([])
                setConversationId(null)
              }}
              className="text-xs text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            >
              New chat
            </button>
          )}
        </div>
      </div>

      {/* Simulated Website Canvas */}
      <div
        className={`relative mx-auto flex min-h-[540px] flex-col justify-end overflow-hidden rounded-2xl border border-white/[0.08] bg-[#060A13] p-5 transition-all ${
          viewport === 'mobile' ? 'max-w-[390px]' : 'w-full'
        }`}
        style={{ fontFamily: fontStyle }}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 border-b border-white/[0.06] bg-[#0B1220]/70 px-4 py-2 text-[11px] text-[#94A3B8]">
          {mode === 'live_ai' ? 'Live Groq AI + RAG Preview' : 'Design Simulation'} (
          {viewport === 'mobile' ? 'Mobile' : 'Desktop'}) • Position:{' '}
          <span className="capitalize text-[#F8FAFC]">{appearance.position}</span>
        </div>

        <div
          className={`mt-8 flex flex-col gap-3 ${
            appearance.position === 'left' ? 'items-start' : 'items-end'
          }`}
        >
          {widgetOpen && (
            <div
              className={`${widgetWidthClass} ${radiusClass} flex flex-col overflow-hidden shadow-2xl transition-all`}
              style={{
                backgroundColor: appearance.surfaceColor,
                color: appearance.textColor,
                border: `1px solid ${borderCol}`,
              }}
            >
              {/* Header */}
              <div
                className="flex items-center justify-between px-4 py-3 text-white"
                style={{
                  background: `linear-gradient(135deg, ${appearance.primaryColor}, ${appearance.secondaryColor})`,
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <AvatarIcon
                    avatarType={appearance.avatarType}
                    avatarId={appearance.avatarId}
                    customAvatarUrl={appearance.customAvatarUrl}
                    primaryColor="rgba(0,0,0,0.25)"
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">
                      {appearance.headerTitle || 'AI Assistant'}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] opacity-90">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      <span>
                        {mode === 'live_ai' ? 'Online • Groq + RAG' : 'Online • Design Simulation'}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setWidgetOpen(false)}
                  aria-label="Minimize preview widget"
                  className="rounded-md p-1 hover:bg-black/15 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Message Feed */}
              <div className="flex max-h-[300px] min-h-[240px] flex-col gap-3 overflow-y-auto p-4 text-sm">
                <div className="flex items-start gap-2">
                  <AvatarIcon
                    avatarType={appearance.avatarType}
                    avatarId={appearance.avatarId}
                    customAvatarUrl={appearance.customAvatarUrl}
                    primaryColor={appearance.primaryColor}
                    size="sm"
                  />
                  <div
                    className="max-w-[82%] rounded-xl px-3 py-2 text-xs leading-relaxed"
                    style={{
                      backgroundColor: isLightSurface
                        ? 'rgba(15, 23, 42, 0.06)'
                        : 'rgba(255, 255, 255, 0.07)',
                    }}
                  >
                    {activeWelcome || 'Hi there! How can I help you today?'}
                  </div>
                </div>

                {messages.map((m) =>
                  m.role === 'user' ? (
                    <div key={m.id} className="flex justify-end">
                      <div
                        className="max-w-[82%] rounded-xl px-3 py-2 text-xs text-white"
                        style={{ backgroundColor: appearance.primaryColor }}
                      >
                        {m.text}
                      </div>
                    </div>
                  ) : m.role === 'assistant' ? (
                    <div key={m.id} className="flex items-start gap-2">
                      <AvatarIcon
                        avatarType={appearance.avatarType}
                        avatarId={appearance.avatarId}
                        customAvatarUrl={appearance.customAvatarUrl}
                        primaryColor={appearance.primaryColor}
                        size="sm"
                      />
                      <div className="max-w-[84%] space-y-1.5">
                        <div
                          className="rounded-xl px-3 py-2 text-xs leading-relaxed"
                          style={{
                            backgroundColor: isLightSurface
                              ? 'rgba(15, 23, 42, 0.06)'
                              : 'rgba(255, 255, 255, 0.07)',
                          }}
                        >
                          {m.text ? <FormattedChatText text={m.text} /> : '...'}
                        </div>
                        {m.citations && m.citations.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {m.citations.map((c, idx) => (
                              <span
                                key={`${c.title}-${idx}`}
                                className="rounded px-1.5 py-0.5 text-[10px]"
                                style={{
                                  border: `1px solid ${borderCol}`,
                                  color: mutedTextCol,
                                }}
                              >
                                {c.title} ({Math.round(c.similarity * 100)}%)
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div
                      key={m.id}
                      className="rounded-lg border px-3 py-2 text-[11px] italic"
                      style={{
                        borderColor: borderCol,
                        color: mutedTextCol,
                      }}
                    >
                      {m.text}
                    </div>
                  ),
                )}

                {appearance.showSuggestedQuestions && enabledSuggestions.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1.5 pt-1">
                    {enabledSuggestions.map((sq) => (
                      <button
                        key={sq.id}
                        type="button"
                        disabled={streaming}
                        onClick={() => sendMessage(sq.question)}
                        className="rounded-full border px-2.5 py-1 text-left text-[11px] transition-opacity hover:opacity-85 cursor-pointer disabled:opacity-50"
                        style={{
                          borderColor: appearance.secondaryColor,
                          color: isLightSurface ? appearance.primaryColor : appearance.secondaryColor,
                        }}
                      >
                        {sq.question}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Input */}
              <form
                onSubmit={handleSubmit}
                className="flex items-center gap-2 px-3 py-2.5"
                style={{
                  borderTop: `1px solid ${borderCol}`,
                  backgroundColor: isLightSurface ? 'rgba(15, 23, 42, 0.02)' : 'rgba(255, 255, 255, 0.02)',
                }}
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={streaming}
                  placeholder={appearance.inputPlaceholder || 'Type your message...'}
                  className="flex-1 bg-transparent text-xs outline-none disabled:opacity-50"
                  style={{ color: appearance.textColor }}
                />
                <button
                  type="submit"
                  disabled={streaming}
                  aria-label="Send preview message"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-white transition-transform hover:-translate-y-0.5 cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: appearance.primaryColor }}
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>

              {appearance.showBranding !== false && (
                <div
                  className="px-3 py-1.5 text-center text-[11px]"
                  style={{
                    borderTop: `1px solid ${borderCol}`,
                    backgroundColor: isLightSurface ? 'rgba(15, 23, 42, 0.03)' : 'rgba(0, 0, 0, 0.24)',
                    color: mutedTextCol,
                  }}
                >
                  Powered by{' '}
                  <a
                    href="https://devans-iq.netlify.app/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold hover:underline"
                    style={{
                      color: isLightSurface ? appearance.primaryColor : appearance.secondaryColor,
                    }}
                  >
                    DEVANS IQ
                  </a>
                </div>
              )}
            </div>
          )}

          {/* Launcher Button */}
          <button
            type="button"
            onClick={() => setWidgetOpen((v) => !v)}
            className="flex items-center gap-2 rounded-full border border-white/20 px-4 py-2.5 text-xs font-semibold text-white shadow-xl transition-transform hover:-translate-y-0.5 hover:scale-[1.02] cursor-pointer"
            style={{
              background: `linear-gradient(135deg, ${appearance.primaryColor}, ${appearance.secondaryColor})`,
            }}
          >
            <MessageSquare className="h-4 w-4" />
            {appearance.launcherStyle === 'pill' && (
              <span>{appearance.launcherLabel || 'Chat with us'}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
