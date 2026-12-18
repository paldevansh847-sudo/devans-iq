import { useState, type FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { supabase } from '@/lib/supabase'
import type { Chatbot } from '@/types/database'

interface StudioSettingsTabProps {
  workspaceId: string
  chatbot: Chatbot
  onUpdated: () => Promise<void>
}

export function StudioSettingsTab({ workspaceId, chatbot, onUpdated }: StudioSettingsTabProps) {
  const navigate = useNavigate()
  const [name, setName] = useState(chatbot.name)
  const [description, setDescription] = useState(chatbot.description ?? '')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase) return
    const trimmed = name.trim()
    if (!trimmed) {
      setFeedback({ type: 'error', text: 'Chatbot name is required.' })
      return
    }
    setSaving(true)
    setFeedback(null)

    const { error } = await supabase
      .from('chatbots')
      .update({ name: trimmed, description: description.trim() || null })
      .eq('id', chatbot.id)
      .eq('workspace_id', workspaceId)

    setSaving(false)
    if (error) {
      setFeedback({ type: 'error', text: error.message })
      return
    }
    setFeedback({ type: 'success', text: 'Chatbot details updated.' })
    await onUpdated()
  }

  const handleDelete = async () => {
    if (!supabase) return
    if (!window.confirm(`Delete "${chatbot.name}" permanently? This removes all configuration.`)) {
      return
    }
    setDeleting(true)
    const { error } = await supabase
      .from('chatbots')
      .delete()
      .eq('id', chatbot.id)
      .eq('workspace_id', workspaceId)

    setDeleting(false)
    if (error) {
      setFeedback({ type: 'error', text: error.message })
      return
    }
    navigate('/dashboard/chatbots', { replace: true })
  }

  return (
    <div className="space-y-6 max-w-2xl">
      {feedback && (
        <div
          className={`rounded-lg border p-3 text-sm ${
            feedback.type === 'error'
              ? 'border-red-500/30 bg-red-500/10 text-red-300'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Chatbot Identity</CardTitle>
          <CardDescription>
            Update the chatbot&apos;s internal name and description. Widget publishing and domain
            allowlists arrive in Phase 6.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="studio-bot-name">Name</Label>
              <Input
                id="studio-bot-name"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="studio-bot-desc">Description</Label>
              <Textarea
                id="studio-bot-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Details'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-red-500/30">
        <CardHeader>
          <CardTitle className="text-red-400">Delete Chatbot</CardTitle>
          <CardDescription>
            Permanently remove this chatbot and its studio configuration.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
            <Trash2 className="h-4 w-4" />
            {deleting ? 'Deleting...' : 'Delete Chatbot'}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
