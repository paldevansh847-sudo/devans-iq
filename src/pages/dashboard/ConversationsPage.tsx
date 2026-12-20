import { useCallback, useEffect, useState } from 'react'
import { Bot, MessageSquare, RefreshCw } from 'lucide-react'
import { FormattedChatText } from '@/components/FormattedChatText'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import type { Chatbot } from '@/types/database'

interface ConversationRow {
  id: string
  chatbot_id: string
  workspace_id: string
  visitor_id: string | null
  source: 'studio_preview' | 'widget'
  created_at: string
  updated_at: string
}

interface MessageRow {
  id: string
  conversation_id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  tokens_in: number
  tokens_out: number
  model: string | null
  citations: Array<{ title: string; similarity?: number }>
  created_at: string
}

export function ConversationsPage() {
  const { workspace } = useAuth()
  const workspaceId = workspace?.id

  const [chatbots, setChatbots] = useState<Chatbot[]>([])
  const [conversations, setConversations] = useState<ConversationRow[]>([])
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null)
  const [messages, setMessages] = useState<MessageRow[]>([])
  const [botFilter, setBotFilter] = useState<string>('all')
  const [loading, setLoading] = useState(true)
  const [loadingMsgs, setLoadingMsgs] = useState(false)

  const loadConversations = useCallback(async () => {
    if (!supabase || !workspaceId) {
      setLoading(false)
      return
    }
    setLoading(true)
    const [botsRes, convRes] = await Promise.all([
      supabase
        .from('chatbots')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('name', { ascending: true }),
      supabase
        .from('conversations')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('updated_at', { ascending: false })
        .limit(100),
    ])

    if (!botsRes.error && botsRes.data) {
      setChatbots(botsRes.data as Chatbot[])
    }
    if (!convRes.error && convRes.data) {
      const list = convRes.data as ConversationRow[]
      setConversations(list)
      setSelectedConvId((prev) =>
        prev && list.some((c) => c.id === prev) ? prev : (list[0]?.id ?? null),
      )
    }
    setLoading(false)
  }, [workspaceId])

  useEffect(() => {
    Promise.resolve().then(() => loadConversations())
  }, [loadConversations])

  useEffect(() => {
    if (!supabase || !selectedConvId || !workspaceId) {
      return
    }
    let active = true
    Promise.resolve().then(() => {
      if (active) setLoadingMsgs(true)
      return supabase!
        .from('messages')
        .select('*')
        .eq('conversation_id', selectedConvId)
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: true })
    }).then(({ data }) => {
      if (!active) return
      setMessages((data as MessageRow[]) ?? [])
      setLoadingMsgs(false)
    })
    return () => {
      active = false
    }
  }, [selectedConvId, workspaceId])

  const botNameById = Object.fromEntries(chatbots.map((b) => [b.id, b.name]))
  const visibleConversations =
    botFilter === 'all'
      ? conversations
      : conversations.filter((c) => c.chatbot_id === botFilter)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Conversations</h1>
          <p className="text-sm text-[#94A3B8]">
            Inspect studio test chats and visitor conversations in {workspace?.name ?? 'your workspace'}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Filter conversations by chatbot"
            value={botFilter}
            onChange={(e) => setBotFilter(e.target.value)}
            className="h-9 rounded-lg border border-white/10 bg-[#111827] px-3 text-sm text-[#F8FAFC]"
          >
            <option value="all">All Chatbots ({conversations.length})</option>
            {chatbots.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <Button size="sm" variant="secondary" onClick={loadConversations}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-[#94A3B8]">Loading conversations...</div>
      ) : visibleConversations.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <MessageSquare className="mx-auto h-10 w-10 text-[#94A3B8]/60" />
            <h3 className="mt-4 text-base font-semibold">No conversations recorded yet</h3>
            <p className="mt-1 text-sm text-[#94A3B8]">
              Open any chatbot in Studio → Preview (Live Groq AI) or embed your widget (Phase 6) to
              see conversation threads here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Conversation List */}
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle className="text-base">Threads ({visibleConversations.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[560px] overflow-y-auto">
              {visibleConversations.map((conv) => {
                const active = conv.id === selectedConvId
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setSelectedConvId(conv.id)}
                    className={`w-full rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#7C5CFC] bg-[#7C5CFC]/15'
                        : 'border-white/[0.06] bg-[#080D18] hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-[#F8FAFC]">
                        {botNameById[conv.chatbot_id] ?? 'Chatbot'}
                      </span>
                      <Badge variant="muted" className="text-[10px]">
                        {conv.source === 'studio_preview' ? 'Studio' : 'Widget'}
                      </Badge>
                    </div>
                    <div className="mt-1 text-[11px] text-[#94A3B8]">
                      {new Date(conv.updated_at).toLocaleString()}
                    </div>
                  </button>
                )
              })}
            </CardContent>
          </Card>

          {/* Thread Messages */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Bot className="h-4 w-4 text-[#22D3EE]" /> Message History
              </CardTitle>
              <CardDescription>
                {selectedConvId ? `Conversation ${selectedConvId.slice(0, 8)}...` : 'Select a thread'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 max-h-[560px] overflow-y-auto">
              {loadingMsgs ? (
                <p className="text-sm text-[#94A3B8]">Loading messages...</p>
              ) : messages.length === 0 ? (
                <p className="text-sm text-[#94A3B8]">No messages in this conversation.</p>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl border p-3.5 text-sm ${
                      msg.role === 'user'
                        ? 'border-[#7C5CFC]/30 bg-[#7C5CFC]/10 ml-6'
                        : 'border-white/[0.06] bg-[#080D18] mr-6'
                    }`}
                  >
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94A3B8]">
                      <span className="font-semibold uppercase text-[#F8FAFC]">{msg.role}</span>
                      <span>
                        {msg.model ? `${msg.model} • ` : ''}
                        {msg.tokens_in + msg.tokens_out > 0
                          ? `${msg.tokens_in + msg.tokens_out} tokens • `
                          : ''}
                        {new Date(msg.created_at).toLocaleTimeString()}
                      </span>
                    </div>
                    {msg.role === 'user' ? (
                      <p className="whitespace-pre-wrap leading-relaxed text-[#F8FAFC]">
                        {msg.content}
                      </p>
                    ) : (
                      <div className="text-[#F8FAFC]">
                        <FormattedChatText text={msg.content} />
                      </div>
                    )}
                    {Array.isArray(msg.citations) && msg.citations.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {msg.citations.map((c, idx) => (
                          <Badge key={`${c.title}-${idx}`} variant="secondary" className="text-[10px]">
                            Source: {c.title}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
