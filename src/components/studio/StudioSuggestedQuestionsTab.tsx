import { useState, type FormEvent } from 'react'
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { supabase } from '@/lib/supabase'
import type { SuggestedQuestion } from '@/types/studio'

const MAX_SUGGESTED_QUESTIONS = 10

interface StudioSuggestedQuestionsTabProps {
  workspaceId: string
  chatbotId: string
  questions: SuggestedQuestion[]
  onRefresh: () => Promise<void>
}

export function StudioSuggestedQuestionsTab({
  workspaceId,
  chatbotId,
  questions,
  onRefresh,
}: StudioSuggestedQuestionsTabProps) {
  const [newQuestion, setNewQuestion] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase) return
    const trimmed = newQuestion.trim()
    if (!trimmed) {
      setError('Please enter a question.')
      return
    }
    if (trimmed.length > 200) {
      setError('Question must be 200 characters or fewer.')
      return
    }
    if (questions.length >= MAX_SUGGESTED_QUESTIONS) {
      setError(`Maximum of ${MAX_SUGGESTED_QUESTIONS} suggested questions allowed.`)
      return
    }

    setError(null)
    setBusy(true)
    const nextOrder =
      questions.length > 0 ? Math.max(...questions.map((q) => q.sort_order)) + 1 : 0

    const { error: insertErr } = await supabase.from('chatbot_suggested_questions').insert({
      chatbot_id: chatbotId,
      workspace_id: workspaceId,
      question: trimmed,
      sort_order: nextOrder,
      enabled: true,
    })

    setBusy(false)
    if (insertErr) {
      setError(insertErr.message)
      return
    }
    setNewQuestion('')
    await onRefresh()
  }

  const handleToggle = async (item: SuggestedQuestion) => {
    if (!supabase) return
    setError(null)
    const { error: updErr } = await supabase
      .from('chatbot_suggested_questions')
      .update({ enabled: !item.enabled })
      .eq('id', item.id)
      .eq('workspace_id', workspaceId)

    if (updErr) {
      setError(updErr.message)
      return
    }
    await onRefresh()
  }

  const handleSaveEdit = async (item: SuggestedQuestion) => {
    if (!supabase) return
    const trimmed = editText.trim()
    if (!trimmed || trimmed.length > 200) {
      setError('Question must be between 1 and 200 characters.')
      return
    }
    setBusy(true)
    const { error: updErr } = await supabase
      .from('chatbot_suggested_questions')
      .update({ question: trimmed })
      .eq('id', item.id)
      .eq('workspace_id', workspaceId)
    setBusy(false)
    if (updErr) {
      setError(updErr.message)
      return
    }
    setEditingId(null)
    await onRefresh()
  }

  const handleDelete = async (item: SuggestedQuestion) => {
    if (!supabase) return
    setError(null)
    const { error: delErr } = await supabase
      .from('chatbot_suggested_questions')
      .delete()
      .eq('id', item.id)
      .eq('workspace_id', workspaceId)

    if (delErr) {
      setError(delErr.message)
      return
    }
    await onRefresh()
  }

  const handleMove = async (index: number, direction: -1 | 1) => {
    if (!supabase) return
    const targetIdx = index + direction
    if (targetIdx < 0 || targetIdx >= questions.length) return

    const current = questions[index]
    const swapWith = questions[targetIdx]
    setBusy(true)

    const [r1, r2] = await Promise.all([
      supabase
        .from('chatbot_suggested_questions')
        .update({ sort_order: swapWith.sort_order })
        .eq('id', current.id)
        .eq('workspace_id', workspaceId),
      supabase
        .from('chatbot_suggested_questions')
        .update({ sort_order: current.sort_order })
        .eq('id', swapWith.id)
        .eq('workspace_id', workspaceId),
    ])

    setBusy(false)
    if (r1.error || r2.error) {
      setError((r1.error || r2.error)?.message ?? 'Reorder failed.')
      return
    }
    await onRefresh()
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Suggested Questions</CardTitle>
            <CardDescription>
              Quick-start prompts displayed to visitors inside the chat widget (max{' '}
              {MAX_SUGGESTED_QUESTIONS}).
            </CardDescription>
          </div>
          <Badge variant="muted">
            {questions.length}/{MAX_SUGGESTED_QUESTIONS}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleAdd} className="flex flex-wrap gap-3">
          <Input
            className="flex-1 min-w-[220px]"
            maxLength={200}
            placeholder="e.g. What are your shipping times?"
            value={newQuestion}
            onChange={(e) => setNewQuestion(e.target.value)}
            disabled={busy || questions.length >= MAX_SUGGESTED_QUESTIONS}
          />
          <Button type="submit" disabled={busy || questions.length >= MAX_SUGGESTED_QUESTIONS}>
            <Plus className="h-4 w-4" /> Add Question
          </Button>
        </form>

        {questions.length === 0 ? (
          <div className="rounded-lg border border-dashed border-white/10 p-8 text-center text-sm text-[#94A3B8]">
            No suggested questions yet. Add up to {MAX_SUGGESTED_QUESTIONS} quick prompts above.
          </div>
        ) : (
          <div className="space-y-2.5">
            {questions.map((item, idx) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#080D18] px-3.5 py-2.5"
              >
                <div className="flex flex-1 items-center gap-3 min-w-[200px]">
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    onChange={() => handleToggle(item)}
                    aria-label={`Enable "${item.question}"`}
                    className="h-4 w-4 accent-[#7C5CFC] cursor-pointer"
                  />

                  {editingId === item.id ? (
                    <div className="flex flex-1 items-center gap-2">
                      <Input
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        maxLength={200}
                        autoFocus
                      />
                      <Button
                        size="icon"
                        variant="secondary"
                        onClick={() => handleSaveEdit(item)}
                        disabled={busy}
                        aria-label="Save question"
                      >
                        <Check className="h-4 w-4 text-emerald-400" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => setEditingId(null)}
                        aria-label="Cancel edit"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <span
                      className={`text-sm ${
                        item.enabled ? 'text-[#F8FAFC]' : 'text-[#94A3B8] line-through'
                      }`}
                    >
                      {item.question}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled={busy || idx === 0}
                    onClick={() => handleMove(idx, -1)}
                    aria-label="Move up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled={busy || idx === questions.length - 1}
                    onClick={() => handleMove(idx, 1)}
                    aria-label="Move down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => {
                      setEditingId(item.id)
                      setEditText(item.question)
                    }}
                    aria-label="Edit question"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="hover:text-red-400"
                    onClick={() => handleDelete(item)}
                    aria-label="Delete question"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
