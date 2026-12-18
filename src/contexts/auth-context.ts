import { createContext } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import type { Profile, Workspace, WorkspaceRole } from '@/types/database'

export interface AuthContextValue {
  user: User | null
  session: Session | null
  profile: Profile | null
  workspaces: Workspace[]
  workspace: Workspace | null
  currentRole: WorkspaceRole | null
  loading: boolean
  configured: boolean
  switchWorkspace: (workspaceId: string) => void
  signOut: () => Promise<void>
  refreshWorkspace: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)
