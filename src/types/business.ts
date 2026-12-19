export type PlanTier = 'free' | 'starter' | 'pro' | 'business'
export type SubscriptionStatus =
  | 'free_active'
  | 'trialing'
  | 'pending_payment'
  | 'active'
  | 'past_due'
  | 'canceled'
  | 'expired'

export interface PlanDefinition {
  tier: PlanTier
  name: string
  description: string
  currency: string
  price_monthly_paise: number
  price_annual_paise: number
  max_chatbots: number
  monthly_messages: number
  monthly_tokens: number
  max_knowledge_storage_mb: number
  max_members: number
  allowed_models: string[]
  features: {
    advancedAnalytics?: boolean
    customBranding?: boolean
    prioritySupport?: boolean
  }
  sort_order: number
}

export interface WorkspaceSubscription {
  id: string
  workspace_id: string
  plan_tier: PlanTier
  status: SubscriptionStatus
  billing_cycle: 'monthly' | 'annual' | 'custom'
  current_period_start: string
  current_period_end: string
  cancel_at_period_end: boolean
  provider: string | null
  created_at: string
  updated_at: string
}

export interface SubscriptionHistoryItem {
  id: string
  previous_tier: string | null
  new_tier: string
  previous_status: string | null
  new_status: string
  reason: string | null
  created_at: string
}

export interface InvoiceRecord {
  id: string
  invoice_number: string
  plan_tier: string
  billing_cycle: string
  status: 'draft' | 'open' | 'void' | 'uncollectible' | 'paid'
  amount_cents: number
  currency: string
  issued_at: string
}

export interface AuditLogRecord {
  id: string
  workspace_id: string
  actor_id: string | null
  actor_type: 'user' | 'system'
  action: string
  target_type: string | null
  target_id: string | null
  metadata: Record<string, unknown>
  created_at: string
}

export interface EmailLogRecord {
  id: string
  workspace_id: string | null
  recipient_email: string
  template_key: string
  provider: string
  status: 'queued' | 'sent' | 'failed' | 'skipped_unconfigured'
  error_message: string | null
  metadata: Record<string, unknown>
  created_at: string
}

export interface WorkspaceAnalyticsData {
  days: number
  summary: {
    total_chatbots: number
    published_chatbots: number
    unpublished_chatbots: number
    total_conversations: number
    total_messages: number
    total_tokens: number
    month_messages_quota_used: number
    month_tokens_quota_used: number
  }
  daily: Array<{
    day: string
    conversations: number
    messages: number
    tokens: number
  }>
  per_chatbot: Array<{
    chatbot_id: string
    name: string
    status: string
    conversations: number
    messages: number
    tokens: number
    widget_loads: number
  }>
  recent_activity: Array<{
    id: string
    action: string
    actor_type: 'user' | 'system'
    target_type: string | null
    created_at: string
  }>
}
