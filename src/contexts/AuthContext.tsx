import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { AuthContext } from '@/contexts/auth-context'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'
import type { Profile, Workspace, WorkspaceRole } from '@/types/database'

function activeWsStorageKey(userId: string) {
  return `devans_iq_active_ws_${userId}`
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null)
  const [rolesByWorkspace, setRolesByWorkspace] = useState<Record<string, WorkspaceRole>>({})
  const [loading, setLoading] = useState(isSupabaseConfigured)

  const loadTenantState = async (userId: string) => {
    if (!supabase) return

    const [profileRes, wsRes, memberRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase
        .from('workspaces')
        .select('id, name, slug, owner_id, created_at, updated_at')
        .order('created_at', { ascending: true }),
      supabase
        .from('workspace_members')
        .select('workspace_id, role')
        .eq('user_id', userId),
    ])

    if (!profileRes.error && profileRes.data) {
      setProfile(profileRes.data as Profile)
    } else {
      setProfile(null)
    }

    const roleMap: Record<string, WorkspaceRole> = {}
    if (!memberRes.error && memberRes.data) {
      for (const row of memberRes.data as Array<{ workspace_id: string; role: WorkspaceRole }>) {
        roleMap[row.workspace_id] = row.role
      }
    }
    setRolesByWorkspace(roleMap)

    if (!wsRes.error && wsRes.data) {
      const list = wsRes.data as Workspace[]
      setWorkspaces(list)

      const savedId = window.localStorage.getItem(activeWsStorageKey(userId))
      const validSaved = savedId && list.some((w) => w.id === savedId)
      const nextId = validSaved ? savedId : (list[0]?.id ?? null)
      setActiveWorkspaceId(nextId)
      if (nextId) {
        window.localStorage.setItem(activeWsStorageKey(userId), nextId)
      }
    } else {
      if (wsRes.error) {
        console.error('Failed to load workspaces for user', userId, wsRes.error.message)
      }
      setWorkspaces([])
      setActiveWorkspaceId(null)
    }
  }

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return
    }

    let mounted = true

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return
      setSession(data.session)
      setUser(data.session?.user ?? null)
      if (data.session?.user) {
        await loadTenantState(data.session.user.id)
      }
      if (mounted) setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return
      setSession(nextSession)
      setUser(nextSession?.user ?? null)
      if (nextSession?.user) {
        await loadTenantState(nextSession.user.id)
      } else {
        setProfile(null)
        setWorkspaces([])
        setActiveWorkspaceId(null)
        setRolesByWorkspace({})
      }
      setLoading(false)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const switchWorkspace = useCallback(
    (workspaceId: string) => {
      if (!user) return
      if (!workspaces.some((w) => w.id === workspaceId)) return
      setActiveWorkspaceId(workspaceId)
      window.localStorage.setItem(activeWsStorageKey(user.id), workspaceId)
    },
    [user, workspaces],
  )

  const signOut = useCallback(async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setUser(null)
    setSession(null)
    setProfile(null)
    setWorkspaces([])
    setActiveWorkspaceId(null)
    setRolesByWorkspace({})
  }, [])

  const refreshWorkspace = useCallback(async () => {
    if (user) {
      await loadTenantState(user.id)
    }
  }, [user])

  const workspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0] ?? null
  const currentRole = workspace ? (rolesByWorkspace[workspace.id] ?? null) : null

  const contextValue = useMemo(
    () => ({
      user,
      session,
      profile,
      workspaces,
      workspace,
      currentRole,
      loading,
      configured: isSupabaseConfigured,
      switchWorkspace,
      signOut,
      refreshWorkspace,
    }),
    [user, session, profile, workspaces, workspace, currentRole, loading, switchWorkspace, signOut, refreshWorkspace],
  )

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
}
