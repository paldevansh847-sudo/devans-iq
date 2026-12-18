export type WorkspaceRole = 'owner' | 'admin' | 'member'
export type ChatbotStatus = 'draft' | 'published' | 'archived'
export type InvitationStatus = 'pending' | 'accepted' | 'revoked' | 'expired'

export interface Profile {
  id: string
  full_name: string | null
  email: string | null
  avatar_url: string | null
  onboarding_completed: boolean
  created_at: string
  updated_at: string
}

export interface Workspace {
  id: string
  name: string
  slug: string
  owner_id: string
  created_at: string
  updated_at: string
}

export interface WorkspaceMember {
  id: string
  workspace_id: string
  user_id: string
  role: WorkspaceRole
  created_at: string
  profile?: Pick<Profile, 'id' | 'full_name' | 'email' | 'avatar_url'> | null
}

export interface WorkspaceInvitation {
  id: string
  workspace_id: string
  email: string
  role: WorkspaceRole
  status: InvitationStatus
  invited_by: string
  expires_at: string
  accepted_at: string | null
  revoked_at: string | null
  created_at: string
}

export interface Chatbot {
  id: string
  workspace_id: string
  public_id: string
  name: string
  description: string | null
  status: ChatbotStatus
  published_at: string | null
  created_at: string
  updated_at: string
}
