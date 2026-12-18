import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Bot, ExternalLink, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import type { Chatbot, ChatbotStatus } from '@/types/database'

export function ChatbotsPage() {
  const { workspace } = useAuth()
  const [chatbots, setChatbots] = useState<Chatbot[]>([])
  const [loading, setLoading] = useState(Boolean(supabase && workspace))
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ChatbotStatus>('all')

  // Create / Edit state
  const [showForm, setShowForm] = useState(false)
  const [editingBot, setEditingBot] = useState<Chatbot | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)

  const fetchChatbots = async (wsId: string) => {
    if (!supabase) return
    const { data, error: fetchError } = await supabase
      .from('chatbots')
      .select('*')
      .eq('workspace_id', wsId)
      .order('updated_at', { ascending: false })

    if (fetchError) {
      setError(fetchError.message)
    } else {
      setChatbots((data as Chatbot[]) ?? [])
    }
    setLoading(false)
  }

  useEffect(() => {
    if (!supabase || !workspace?.id) return
    let active = true
    supabase
      .from('chatbots')
      .select('*')
      .eq('workspace_id', workspace.id)
      .order('updated_at', { ascending: false })
      .then(({ data, error: fetchError }) => {
        if (!active) return
        if (fetchError) {
          setError(fetchError.message)
        } else {
          setChatbots((data as Chatbot[]) ?? [])
        }
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [workspace?.id])

  const openCreate = () => {
    setEditingBot(null)
    setName('')
    setDescription('')
    setError(null)
    setShowForm(true)
  }

  const openEdit = (bot: Chatbot) => {
    setEditingBot(bot)
    setName(bot.name)
    setDescription(bot.description ?? '')
    setError(null)
    setShowForm(true)
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase || !workspace) return
    setError(null)

    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Chatbot name is required.')
      return
    }

    setSaving(true)
    if (editingBot) {
      const { error: updateError } = await supabase
        .from('chatbots')
        .update({ name: trimmedName, description: description.trim() || null })
        .eq('id', editingBot.id)
        .eq('workspace_id', workspace.id)

      if (updateError) {
        setError(updateError.message)
        setSaving(false)
        return
      }
    } else {
      const { error: insertError } = await supabase.from('chatbots').insert({
        workspace_id: workspace.id,
        name: trimmedName,
        description: description.trim() || null,
      })

      if (insertError) {
        setError(insertError.message)
        setSaving(false)
        return
      }
    }

    setSaving(false)
    setShowForm(false)
    await fetchChatbots(workspace.id)
  }

  const handleDelete = async (bot: Chatbot) => {
    if (!supabase || !workspace) return
    if (!window.confirm(`Delete "${bot.name}"? This cannot be undone.`)) return

    const { error: deleteError } = await supabase
      .from('chatbots')
      .delete()
      .eq('id', bot.id)
      .eq('workspace_id', workspace.id)

    if (deleteError) {
      setError(deleteError.message)
      return
    }
    await fetchChatbots(workspace.id)
  }

  const filtered = chatbots.filter((bot) => {
    const matchesSearch =
      bot.name.toLowerCase().includes(search.toLowerCase()) ||
      (bot.description ?? '').toLowerCase().includes(search.toLowerCase())
    const matchesStatus = statusFilter === 'all' || bot.status === statusFilter
    return matchesSearch && matchesStatus
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My Chatbots</h1>
          <p className="text-sm text-[#94A3B8]">
            Create and manage independent AI chatbots in {workspace?.name ?? 'your workspace'}.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" /> Create Chatbot
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {showForm && (
        <Card className="border-[#7C5CFC]/40">
          <CardHeader>
            <CardTitle>{editingBot ? 'Edit Chatbot' : 'Create New Chatbot'}</CardTitle>
            <CardDescription>
              Each chatbot has its own isolated configuration and public identifier.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="bot-name">Name</Label>
                <Input
                  id="bot-name"
                  required
                  maxLength={100}
                  placeholder="e.g. Customer Support Assistant"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="bot-desc">Description (optional)</Label>
                <Textarea
                  id="bot-desc"
                  placeholder="Handles product, shipping, and refund questions."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-3">
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : editingBot ? 'Save Changes' : 'Create Chatbot'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setShowForm(false)}
                  disabled={saving}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <Input
            className="pl-9"
            placeholder="Search chatbots..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          {(['all', 'draft', 'published', 'archived'] as const).map((status) => (
            <Button
              key={status}
              size="sm"
              variant={statusFilter === status ? 'default' : 'secondary'}
              onClick={() => setStatusFilter(status)}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </Button>
          ))}
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="py-12 text-center text-sm text-[#94A3B8]">Loading chatbots...</div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Bot className="mx-auto h-10 w-10 text-[#94A3B8]/60" />
            <h3 className="mt-4 text-base font-semibold">
              {chatbots.length === 0 ? 'No chatbots yet' : 'No matching chatbots'}
            </h3>
            <p className="mt-1 text-sm text-[#94A3B8]">
              {chatbots.length === 0
                ? 'Create your first chatbot to get started.'
                : 'Try adjusting your search or status filter.'}
            </p>
            {chatbots.length === 0 && (
              <Button className="mt-5" onClick={openCreate}>
                <Plus className="h-4 w-4" /> Create Your First Chatbot
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((bot) => (
            <Card key={bot.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#7C5CFC]/15 text-[#7C5CFC]">
                      <Bot className="h-4 w-4" />
                    </div>
                    <div>
                      <CardTitle className="text-base">{bot.name}</CardTitle>
                      <div className="text-[11px] font-mono text-[#94A3B8]">{bot.public_id}</div>
                    </div>
                  </div>
                  <Badge variant={bot.status === 'published' ? 'success' : 'muted'}>
                    {bot.status}
                  </Badge>
                </div>
                <CardDescription className="pt-2">
                  {bot.description || 'No description provided.'}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex items-center justify-between border-t border-white/[0.06] pt-4">
                <Link to={`/dashboard/chatbots/${bot.id}`}>
                  <Button size="sm" variant="secondary">
                    Open Studio <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </Link>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => openEdit(bot)}
                    aria-label={`Edit ${bot.name}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="hover:text-red-400"
                    onClick={() => handleDelete(bot)}
                    aria-label={`Delete ${bot.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
