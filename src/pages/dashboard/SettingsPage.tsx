import { useEffect, useState, type FormEvent } from 'react'
import {
  Check,
  Copy,
  Crown,
  Mail,
  Shield,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react'
import { AuditLogsPanel } from '@/components/settings/AuditLogsPanel'
import { EmailLogsPanel } from '@/components/settings/EmailLogsPanel'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import type { WorkspaceInvitation, WorkspaceMember, WorkspaceRole } from '@/types/database'

interface MemberRow extends WorkspaceMember {
  profiles?: {
    id: string
    full_name: string | null
    email: string | null
    avatar_url: string | null
  } | null
}

export function SettingsPage() {
  const { user, workspace, workspaces, currentRole, refreshWorkspace, switchWorkspace } = useAuth()

  const [wsNameDraft, setWsNameDraft] = useState<string | null>(null)
  const wsName = wsNameDraft ?? workspace?.name ?? ''
  const [renaming, setRenaming] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [deleting, setDeleting] = useState(false)

  const [members, setMembers] = useState<MemberRow[]>([])
  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([])
  const [loadingTeam, setLoadingTeam] = useState(true)

  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<'member' | 'admin'>('member')
  const [inviting, setInviting] = useState(false)
  const [generatedInviteUrl, setGeneratedInviteUrl] = useState<string | null>(null)
  const [copiedInvite, setCopiedInvite] = useState(false)

  const [transferTargetId, setTransferTargetId] = useState('')
  const [transferring, setTransferring] = useState(false)
  const [activeSection, setActiveSection] = useState<'team' | 'audit' | 'email'>('team')

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const isOwner = currentRole === 'owner'
  const isAdminOrOwner = currentRole === 'owner' || currentRole === 'admin'

  const loadTeamData = async (wsId: string, canViewInvites: boolean) => {
    if (!supabase) return

    const membersPromise = supabase
      .from('workspace_members')
      .select('id, workspace_id, user_id, role, created_at, profiles(id, full_name, email, avatar_url)')
      .eq('workspace_id', wsId)
      .order('created_at', { ascending: true })

    const invitesPromise = canViewInvites
      ? supabase
          .from('workspace_invitations')
          .select('*')
          .eq('workspace_id', wsId)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [], error: null })

    const [mRes, iRes] = await Promise.all([membersPromise, invitesPromise])

    if (!mRes.error && mRes.data) {
      setMembers(mRes.data as unknown as MemberRow[])
    }
    if (!iRes.error && iRes.data) {
      setInvitations(iRes.data as WorkspaceInvitation[])
    } else {
      setInvitations([])
    }
    setLoadingTeam(false)
  }

  useEffect(() => {
    if (!workspace?.id || !supabase) return
    let active = true
    const membersPromise = supabase
      .from('workspace_members')
      .select('id, workspace_id, user_id, role, created_at, profiles(id, full_name, email, avatar_url)')
      .eq('workspace_id', workspace.id)
      .order('created_at', { ascending: true })

    const invitesPromise = isAdminOrOwner
      ? supabase
          .from('workspace_invitations')
          .select('*')
          .eq('workspace_id', workspace.id)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [], error: null })

    Promise.all([membersPromise, invitesPromise]).then(([mRes, iRes]) => {
      if (!active) return
      if (!mRes.error && mRes.data) {
        setMembers(mRes.data as unknown as MemberRow[])
      }
      if (!iRes.error && iRes.data) {
        setInvitations(iRes.data as WorkspaceInvitation[])
      } else {
        setInvitations([])
      }
      setLoadingTeam(false)
    })

    return () => {
      active = false
    }
  }, [workspace?.id, isAdminOrOwner])

  const handleRenameWorkspace = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase || !workspace || !isAdminOrOwner) return
    const trimmed = wsName.trim()
    if (trimmed.length < 2) {
      setFeedback({ type: 'error', text: 'Workspace name must be at least 2 characters.' })
      return
    }
    setRenaming(true)
    setFeedback(null)
    const { error } = await supabase
      .from('workspaces')
      .update({ name: trimmed })
      .eq('id', workspace.id)
    setRenaming(false)

    if (error) {
      setFeedback({ type: 'error', text: error.message })
      return
    }
    await refreshWorkspace()
    setWsNameDraft(null)
    setFeedback({ type: 'success', text: 'Workspace renamed successfully.' })
  }

  const handleDeleteWorkspace = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase || !workspace || !isOwner) return
    if (deleteConfirm.trim() !== workspace.name) {
      setFeedback({ type: 'error', text: 'Type the exact workspace name to confirm deletion.' })
      return
    }
    setDeleting(true)
    setFeedback(null)
    const fallbackWs = workspaces.find((w) => w.id !== workspace.id)
    const { error } = await supabase.from('workspaces').delete().eq('id', workspace.id)
    setDeleting(false)

    if (error) {
      setFeedback({ type: 'error', text: error.message })
      return
    }
    await refreshWorkspace()
    if (fallbackWs) {
      switchWorkspace(fallbackWs.id)
    }
    setFeedback({ type: 'success', text: `Deleted workspace "${workspace.name}".` })
  }

  const handleInviteMember = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase || !workspace || !isAdminOrOwner) return
    setInviting(true)
    setFeedback(null)
    setGeneratedInviteUrl(null)

    const { data, error } = await supabase.rpc('create_workspace_invitation', {
      ws_id: workspace.id,
      invite_email: inviteEmail.trim(),
      invite_role: inviteRole,
    })

    setInviting(false)
    if (error) {
      setFeedback({ type: 'error', text: error.message })
      return
    }

    const row = Array.isArray(data) ? data[0] : data
    if (row?.token) {
      setGeneratedInviteUrl(`${window.location.origin}/accept-invite?token=${row.token}`)
    }
    setInviteEmail('')
    setFeedback({
      type: 'success',
      text: 'Invitation created. Share the secure one-time link below with your teammate.',
    })
    await loadTeamData(workspace.id, isAdminOrOwner)
  }

  const handleRevokeInvite = async (invId: string) => {
    if (!supabase || !workspace) return
    const { error } = await supabase.rpc('revoke_workspace_invitation', { inv_id: invId })
    if (error) {
      setFeedback({ type: 'error', text: error.message })
      return
    }
    setFeedback({ type: 'success', text: 'Invitation revoked.' })
    await loadTeamData(workspace.id, isAdminOrOwner)
  }

  const handleSendInviteEmail = async (inv: WorkspaceInvitation) => {
    if (!supabase || !workspace) return
    setFeedback(null)
    const { data, error } = await supabase.functions.invoke('send-notification', {
      body: {
        workspaceId: workspace.id,
        templateKey: 'invitation_reminder',
        recipientEmail: inv.email,
        invitationId: inv.id,
        variables: {
          workspaceName: workspace.name,
          role: inv.role,
          inviteUrl: `${window.location.origin}/accept-invite`,
        },
      },
    })
    if (error) {
      setFeedback({ type: 'error', text: error.message })
      return
    }
    const status = (data as { result?: { status?: string; error?: string } })?.result?.status
    const errMsg = (data as { result?: { error?: string } })?.result?.error
    setFeedback({
      type: status === 'sent' ? 'success' : 'error',
      text:
        status === 'sent'
          ? `Invitation email sent to ${inv.email}.`
          : `Email status "${status ?? 'unknown'}": ${errMsg ?? 'check Email Logs tab.'}`,
    })
  }

  const handleRoleChange = async (member: MemberRow, nextRole: WorkspaceRole) => {
    if (!supabase || !workspace || !isOwner) return
    const { error } = await supabase
      .from('workspace_members')
      .update({ role: nextRole })
      .eq('id', member.id)
      .eq('workspace_id', workspace.id)

    if (error) {
      setFeedback({ type: 'error', text: error.message })
      return
    }
    setFeedback({ type: 'success', text: 'Member role updated.' })
    await loadTeamData(workspace.id, isAdminOrOwner)
  }

  const handleRemoveMember = async (member: MemberRow) => {
    if (!supabase || !workspace) return
    const isSelf = member.user_id === user?.id
    const msg = isSelf
      ? `Leave workspace "${workspace.name}"?`
      : `Remove ${member.profiles?.email || 'this member'} from "${workspace.name}"?`
    if (!window.confirm(msg)) return

    const { error } = await supabase
      .from('workspace_members')
      .delete()
      .eq('id', member.id)
      .eq('workspace_id', workspace.id)

    if (error) {
      setFeedback({ type: 'error', text: error.message })
      return
    }

    if (isSelf) {
      await refreshWorkspace()
      return
    }
    setFeedback({ type: 'success', text: 'Member removed from workspace.' })
    await loadTeamData(workspace.id, isAdminOrOwner)
  }

  const handleTransferOwnership = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase || !workspace || !isOwner || !transferTargetId) return
    const target = members.find((m) => m.user_id === transferTargetId)
    if (
      !window.confirm(
        `Transfer ownership of "${workspace.name}" to ${target?.profiles?.email || transferTargetId}? You will become an admin.`,
      )
    ) {
      return
    }
    setTransferring(true)
    setFeedback(null)
    const { error } = await supabase.rpc('transfer_workspace_ownership', {
      ws_id: workspace.id,
      new_owner_id: transferTargetId,
    })
    setTransferring(false)
    if (error) {
      setFeedback({ type: 'error', text: error.message })
      return
    }
    setTransferTargetId('')
    await refreshWorkspace()
    await loadTeamData(workspace.id, true)
    setFeedback({ type: 'success', text: 'Workspace ownership transferred.' })
  }

  const copyInviteLink = async () => {
    if (!generatedInviteUrl) return
    await navigator.clipboard.writeText(generatedInviteUrl)
    setCopiedInvite(true)
    setTimeout(() => setCopiedInvite(false), 2000)
  }

  if (!workspace) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No Active Workspace</CardTitle>
          <CardDescription>Create a workspace from the sidebar switcher to continue.</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const transferableMembers = members.filter((m) => m.user_id !== user?.id)

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Workspace Settings</h1>
        <p className="text-sm text-[#94A3B8]">
          Manage workspace identity, team members, audit logs, and email notifications.
        </p>
      </div>

      {isAdminOrOwner && (
        <div className="flex flex-wrap gap-2 border-b border-white/[0.08] pb-3">
          {[
            { id: 'team' as const, label: 'Workspace & Team' },
            { id: 'audit' as const, label: 'Audit Logs' },
            { id: 'email' as const, label: 'Email Notifications' },
          ].map((tab) => (
            <Button
              key={tab.id}
              type="button"
              size="sm"
              variant={activeSection === tab.id ? 'default' : 'ghost'}
              onClick={() => setActiveSection(tab.id)}
            >
              {tab.label}
            </Button>
          ))}
        </div>
      )}

      {activeSection === 'audit' && isAdminOrOwner ? (
        <AuditLogsPanel workspaceId={workspace.id} />
      ) : activeSection === 'email' && isAdminOrOwner ? (
        <EmailLogsPanel workspaceId={workspace.id} />
      ) : (
        <>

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

      {/* General Settings */}
      <Card>
        <CardHeader>
          <CardTitle>General</CardTitle>
          <CardDescription>
            Slug: <code className="text-[#22D3EE]">{workspace.slug}</code> • Your role:{' '}
            <span className="capitalize font-medium text-[#F8FAFC]">{currentRole}</span>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRenameWorkspace} className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[240px] space-y-2">
              <Label htmlFor="ws-name">Workspace Name</Label>
              <Input
                id="ws-name"
                value={wsName}
                onChange={(e) => setWsNameDraft(e.target.value)}
                disabled={!isAdminOrOwner}
                maxLength={80}
              />
            </div>
            {isAdminOrOwner && (
              <Button type="submit" disabled={renaming}>
                {renaming ? 'Saving...' : 'Rename Workspace'}
              </Button>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Team Members */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#7C5CFC]" /> Team Members ({members.length})
              </CardTitle>
              <CardDescription>
                Roles are enforced server-side via PostgreSQL RLS and database triggers.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {loadingTeam ? (
            <p className="text-sm text-[#94A3B8]">Loading members...</p>
          ) : (
            members.map((m) => {
              const isSelf = m.user_id === user?.id
              const canRemove =
                m.role !== 'owner' &&
                (isSelf || isOwner || (currentRole === 'admin' && m.role === 'member'))

              return (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-[#080D18] px-4 py-3"
                >
                  <div>
                    <div className="flex items-center gap-2 text-sm font-medium">
                      {m.profiles?.full_name || m.profiles?.email || m.user_id}
                      {isSelf && <Badge variant="muted">You</Badge>}
                    </div>
                    <div className="text-xs text-[#94A3B8]">{m.profiles?.email}</div>
                  </div>

                  <div className="flex items-center gap-2">
                    {isOwner && m.role !== 'owner' ? (
                      <select
                        aria-label={`Role for ${m.profiles?.email || m.user_id}`}
                        value={m.role}
                        onChange={(e) => handleRoleChange(m, e.target.value as WorkspaceRole)}
                        className="rounded-md border border-white/10 bg-[#111827] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
                      >
                        <option value="member">Member</option>
                        <option value="admin">Admin</option>
                      </select>
                    ) : (
                      <Badge
                        variant={m.role === 'owner' ? 'default' : m.role === 'admin' ? 'secondary' : 'muted'}
                        className="capitalize"
                      >
                        {m.role === 'owner' && <Crown className="mr-1 h-3 w-3" />}
                        {m.role === 'admin' && <Shield className="mr-1 h-3 w-3" />}
                        {m.role}
                      </Badge>
                    )}

                    {canRemove && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-red-400 hover:text-red-300"
                        onClick={() => handleRemoveMember(m)}
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                        {isSelf ? 'Leave' : 'Remove'}
                      </Button>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </CardContent>
      </Card>

      {/* Invitations (Owner & Admin) */}
      {isAdminOrOwner && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#22D3EE]" /> Invite Team Members
            </CardTitle>
            <CardDescription>
              Invitations generate a SHA-256 hashed single-use token valid for 7 days and locked to
              the invited email.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <form onSubmit={handleInviteMember} className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[220px] space-y-2">
                <Label htmlFor="invite-email">Teammate Email</Label>
                <Input
                  id="invite-email"
                  type="email"
                  required
                  placeholder="teammate@company.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="invite-role">Role</Label>
                <select
                  id="invite-role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'member' | 'admin')}
                  className="flex h-10 rounded-lg border border-white/10 bg-[#080D18] px-3 text-sm text-[#F8FAFC]"
                >
                  <option value="member">Member</option>
                  {isOwner && <option value="admin">Admin</option>}
                </select>
              </div>
              <Button type="submit" disabled={inviting}>
                <Mail className="h-4 w-4" />
                {inviting ? 'Creating...' : 'Create Invite Link'}
              </Button>
            </form>

            {generatedInviteUrl && (
              <div className="rounded-lg border border-[#22D3EE]/30 bg-[#22D3EE]/10 p-3 space-y-2">
                <div className="text-xs font-medium text-[#22D3EE]">
                  One-Time Invite Link (Email delivery activates in Phase 7 via Resend):
                </div>
                <div className="flex items-center gap-2">
                  <Input readOnly value={generatedInviteUrl} className="font-mono text-xs" />
                  <Button type="button" size="sm" variant="secondary" onClick={copyInviteLink}>
                    {copiedInvite ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copiedInvite ? 'Copied' : 'Copy'}
                  </Button>
                </div>
              </div>
            )}

            {invitations.length > 0 && (
              <div className="space-y-2 pt-2">
                <div className="text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
                  Recent Invitations
                </div>
                {invitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#080D18] px-3 py-2 text-sm"
                  >
                    <div>
                      <span className="font-medium">{inv.email}</span>{' '}
                      <span className="text-xs text-[#94A3B8]">({inv.role})</span>
                      <div className="text-[11px] text-[#94A3B8]">
                        Expires {new Date(inv.expires_at).toLocaleString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          inv.status === 'accepted'
                            ? 'success'
                            : inv.status === 'pending'
                              ? 'secondary'
                              : 'muted'
                        }
                      >
                        {inv.status}
                      </Badge>
                      {inv.status === 'pending' && (
                        <>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleSendInviteEmail(inv)}
                          >
                            Send Reminder
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-red-400 hover:text-red-300"
                            onClick={() => handleRevokeInvite(inv.id)}
                          >
                            Revoke
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Ownership Transfer & Danger Zone (Owner Only) */}
      {isOwner && (
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Transfer Ownership</CardTitle>
              <CardDescription>
                Hand over owner privileges to an existing member before leaving.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {transferableMembers.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">
                  Invite and add at least one member to transfer ownership.
                </p>
              ) : (
                <form onSubmit={handleTransferOwnership} className="space-y-3">
                  <select
                    value={transferTargetId}
                    onChange={(e) => setTransferTargetId(e.target.value)}
                    required
                    className="flex h-10 w-full rounded-lg border border-white/10 bg-[#080D18] px-3 text-sm text-[#F8FAFC]"
                  >
                    <option value="">Select new owner...</option>
                    {transferableMembers.map((m) => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.profiles?.email || m.profiles?.full_name || m.user_id} ({m.role})
                      </option>
                    ))}
                  </select>
                  <Button type="submit" variant="secondary" disabled={transferring || !transferTargetId}>
                    {transferring ? 'Transferring...' : 'Transfer Ownership'}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>

          <Card className="border-red-500/30">
            <CardHeader>
              <CardTitle className="text-red-400">Delete Workspace</CardTitle>
              <CardDescription>
                Permanently deletes this workspace and all chatbots inside it.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleDeleteWorkspace} className="space-y-3">
                <Label htmlFor="delete-confirm" className="text-xs text-[#94A3B8]">
                  Type <strong className="text-[#F8FAFC]">{workspace.name}</strong> to confirm:
                </Label>
                <Input
                  id="delete-confirm"
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  placeholder={workspace.name}
                />
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={deleting || deleteConfirm.trim() !== workspace.name}
                >
                  <Trash2 className="h-4 w-4" />
                  {deleting ? 'Deleting...' : 'Delete Workspace'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
        </>
      )}
    </div>
  )
}
