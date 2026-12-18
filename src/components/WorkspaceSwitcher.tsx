import { useState, type FormEvent } from 'react'
import { Check, ChevronsUpDown, Plus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'

export function WorkspaceSwitcher() {
  const { workspaces, workspace, currentRole, switchWorkspace, refreshWorkspace } = useAuth()
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase) return
    const trimmed = newName.trim()
    if (trimmed.length < 2) {
      setError('Workspace name must be at least 2 characters.')
      return
    }
    setError(null)
    setSubmitting(true)
    const { data, error: rpcError } = await supabase.rpc('create_workspace', {
      ws_name: trimmed,
    })
    setSubmitting(false)

    if (rpcError) {
      setError(rpcError.message)
      return
    }

    setNewName('')
    setCreating(false)
    setOpen(false)
    await refreshWorkspace()
    if (data && typeof data === 'object' && 'id' in data) {
      switchWorkspace((data as { id: string }).id)
    }
  }

  return (
    <div className="relative mt-5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between rounded-lg border border-white/[0.08] bg-[#080D18] px-3 py-2.5 text-left transition-colors hover:border-white/20 cursor-pointer"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#94A3B8]">
            <span>Workspace</span>
            {currentRole && (
              <Badge variant="muted" className="px-1.5 py-0 text-[10px] capitalize">
                {currentRole}
              </Badge>
            )}
          </div>
          <div className="mt-0.5 truncate text-sm font-medium text-[#F8FAFC]">
            {workspace?.name ?? 'Select Workspace'}
          </div>
        </div>
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-[#94A3B8]" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-30 mt-2 rounded-xl border border-white/10 bg-[#182235] p-2 shadow-xl">
          <div className="max-h-48 space-y-1 overflow-y-auto">
            {workspaces.map((ws) => {
              const active = ws.id === workspace?.id
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => {
                    switchWorkspace(ws.id)
                    setOpen(false)
                  }}
                  className={cn(
                    'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors cursor-pointer',
                    active
                      ? 'bg-[#7C5CFC]/20 text-[#F8FAFC]'
                      : 'text-[#94A3B8] hover:bg-white/5 hover:text-[#F8FAFC]',
                  )}
                >
                  <span className="truncate">{ws.name}</span>
                  {active && <Check className="h-4 w-4 shrink-0 text-[#22D3EE]" />}
                </button>
              )
            })}
          </div>

          <div className="mt-2 border-t border-white/10 pt-2">
            {!creating ? (
              <button
                type="button"
                onClick={() => {
                  setError(null)
                  setCreating(true)
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[#22D3EE] hover:bg-white/5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Workspace
              </button>
            ) : (
              <form onSubmit={handleCreate} className="space-y-2 p-1">
                <Input
                  placeholder="Workspace name..."
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  maxLength={80}
                  autoFocus
                />
                {error && <p className="text-[11px] text-red-400">{error}</p>}
                <div className="flex items-center gap-1.5">
                  <Button type="submit" size="sm" className="flex-1" disabled={submitting}>
                    {submitting ? 'Creating...' : 'Create'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setCreating(false)}
                    disabled={submitting}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
