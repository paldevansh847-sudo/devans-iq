import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, CreditCard, FileText, History, Layers } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/hooks/useAuth'
import { formatInrFromPaise, formatStorageAllowance, formatTokenAllowance } from '@/lib/pricing'
import { supabase } from '@/lib/supabase'
import type {
  InvoiceRecord,
  PlanDefinition,
  SubscriptionHistoryItem,
  WorkspaceSubscription,
} from '@/types/business'

export function BillingPage() {
  const { workspace, currentRole } = useAuth()
  const workspaceId = workspace?.id
  const isOwner = currentRole === 'owner'
  const isAdminOrOwner = currentRole === 'owner' || currentRole === 'admin'

  const [plans, setPlans] = useState<PlanDefinition[]>([])
  const [subscription, setSubscription] = useState<WorkspaceSubscription | null>(null)
  const [effectivePlan, setEffectivePlan] = useState<PlanDefinition | null>(null)
  const [history, setHistory] = useState<SubscriptionHistoryItem[]>([])
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([])
  const [usage, setUsage] = useState({
    chatbots: 0,
    members: 0,
    monthMessages: 0,
    monthTokens: 0,
    storageMb: 0,
  })
  const [loading, setLoading] = useState(true)
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly')
  const [busyTier, setBusyTier] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const loadBillingData = useCallback(async () => {
    if (!supabase || !workspaceId) {
      setLoading(false)
      return
    }
    setLoading(true)

    const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1))
      .toISOString()
      .slice(0, 10)

    const [
      plansRes,
      subRes,
      effRes,
      botsRes,
      memRes,
      usageRes,
      kbRes,
      histRes,
      invRes,
    ] = await Promise.all([
      supabase.from('plan_definitions').select('*').order('sort_order', { ascending: true }),
      supabase.from('subscriptions').select('*').eq('workspace_id', workspaceId).maybeSingle(),
      supabase.rpc('get_effective_workspace_plan', { p_workspace_id: workspaceId }),
      supabase.from('chatbots').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId),
      supabase.from('workspace_members').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId),
      supabase
        .from('chatbot_usage')
        .select('messages_count, tokens_used')
        .eq('workspace_id', workspaceId)
        .eq('period_start', monthStart),
      supabase
        .from('knowledge_sources')
        .select('metadata, raw_content')
        .eq('workspace_id', workspaceId),
      isAdminOrOwner
        ? supabase
            .from('subscription_history')
            .select('id, previous_tier, new_tier, previous_status, new_status, reason, created_at')
            .eq('workspace_id', workspaceId)
            .order('created_at', { ascending: false })
            .limit(20)
        : Promise.resolve({ data: [], error: null }),
      isAdminOrOwner
        ? supabase
            .from('invoices')
            .select('id, invoice_number, plan_tier, billing_cycle, status, amount_cents, currency, issued_at')
            .eq('workspace_id', workspaceId)
            .order('issued_at', { ascending: false })
            .limit(20)
        : Promise.resolve({ data: [], error: null }),
    ])

    if (!plansRes.error && plansRes.data) setPlans(plansRes.data as PlanDefinition[])
    if (!subRes.error && subRes.data) setSubscription(subRes.data as WorkspaceSubscription)
    if (!effRes.error && effRes.data) setEffectivePlan(effRes.data as PlanDefinition)
    if (!histRes.error && histRes.data) setHistory(histRes.data as SubscriptionHistoryItem[])
    if (!invRes.error && invRes.data) setInvoices(invRes.data as InvoiceRecord[])

    const uRows = (usageRes.data ?? []) as Array<{ messages_count: number; tokens_used: number }>
    const monthMessages = uRows.reduce((s, r) => s + (r.messages_count ?? 0), 0)
    const monthTokens = uRows.reduce((s, r) => s + Number(r.tokens_used ?? 0), 0)

    const kbRows = (kbRes.data ?? []) as Array<{ metadata?: { fileSize?: number }; raw_content?: string | null }>
    const totalBytes = kbRows.reduce(
      (s, r) => s + Number(r.metadata?.fileSize ?? 0) + (r.raw_content ? new TextEncoder().encode(r.raw_content).length : 0),
      0,
    )

    setUsage({
      chatbots: botsRes.count ?? 0,
      members: memRes.count ?? 0,
      monthMessages,
      monthTokens,
      storageMb: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    })

    setLoading(false)
  }, [isAdminOrOwner, workspaceId])

  useEffect(() => {
    Promise.resolve().then(() => loadBillingData())
  }, [loadBillingData])

  const handlePlanRequest = async (tier: string) => {
    if (!supabase || !workspaceId || !isOwner) return
    setBusyTier(tier)
    setFeedback(null)

    const { error } = await supabase.rpc('request_workspace_plan_change', {
      p_workspace_id: workspaceId,
      p_new_tier: tier,
      p_billing_cycle: billingCycle,
    })

    if (error) {
      setBusyTier(null)
      setFeedback({ type: 'error', text: error.message })
      return
    }

    if (tier !== 'free') {
      await supabase.functions.invoke('notify-plan-request', {
        body: { workspaceId },
      }).catch(() => undefined)
    }

    setBusyTier(null)
    setFeedback({
      type: 'success',
      text:
        tier === 'free'
          ? 'Workspace switched to the Free plan. All existing data has been preserved.'
          : `Upgrade request for "${tier}" (${billingCycle}) recorded with server-verified INR pricing (draft invoice created, pending payment gateway integration).`,
    })
    await loadBillingData()
  }

  const meters = effectivePlan
    ? [
        { label: 'Chatbots', used: usage.chatbots, limit: effectivePlan.max_chatbots },
        { label: 'Monthly Messages', used: usage.monthMessages, limit: effectivePlan.monthly_messages },
        { label: 'Monthly Tokens', used: usage.monthTokens, limit: effectivePlan.monthly_tokens },
        {
          label: 'Knowledge Storage (MB)',
          used: usage.storageMb,
          limit: effectivePlan.max_knowledge_storage_mb,
        },
        { label: 'Team Members', used: usage.members, limit: effectivePlan.max_members },
      ]
    : []

  const nearLimit = meters.some((m) => m.limit > 0 && m.used / m.limit >= 0.8)
  const hasActivePaidPlan = Boolean(
    effectivePlan &&
      effectivePlan.tier !== 'free' &&
      subscription &&
      (subscription.status === 'active' || subscription.status === 'trialing'),
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {hasActivePaidPlan ? 'Subscription & Usage' : 'Plans & Billing Architecture'}
        </h1>
        <p className="text-sm text-[#94A3B8]">
          {hasActivePaidPlan
            ? 'Active workspace subscription, real-time monthly quotas, and billing history.'
            : 'Configurable workspace entitlements, usage quotas, and subscription history. Payment gateway checkout is scheduled for a later authorization.'}
        </p>
      </div>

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

      {nearLimit && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          One or more workspace resources have reached 80% or more of your current plan allowance.
        </div>
      )}

      {/* Current Plan & Usage */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-[#7C5CFC]" />
                Current Plan: {effectivePlan?.name ?? 'Loading...'}
              </CardTitle>
              <CardDescription className="mt-1">
                {subscription
                  ? `Cycle: ${subscription.billing_cycle} • Period ends ${new Date(subscription.current_period_end).toLocaleDateString()}`
                  : 'Loading subscription metadata...'}
              </CardDescription>
            </div>
            {subscription && (
              <Badge
                variant={
                  subscription.status === 'active' || subscription.status === 'free_active'
                    ? 'success'
                    : subscription.status === 'pending_payment'
                      ? 'warning'
                      : 'muted'
                }
              >
                {subscription.status}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-[#94A3B8]">Loading usage...</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {meters.map((m) => {
                const pct = Math.min(100, Math.round((m.used / Math.max(m.limit, 1)) * 100))
                return (
                  <div
                    key={m.label}
                    className="rounded-lg border border-white/[0.06] bg-[#080D18] p-3.5 space-y-2"
                  >
                    <div className="text-xs text-[#94A3B8]">{m.label}</div>
                    <div className="text-sm font-semibold">
                      {m.used.toLocaleString()} / {m.limit.toLocaleString()}
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full ${pct >= 90 ? 'bg-amber-400' : 'bg-[#7C5CFC]'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Configurable Plans (hidden once a paid plan is active) */}
      {!loading && !hasActivePaidPlan && (
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Layers className="h-4 w-4 text-[#22D3EE]" /> Available Plan Tiers
          </h2>
          <div className="inline-flex items-center rounded-lg border border-white/10 bg-[#080D18] p-1 text-xs">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                billingCycle === 'monthly'
                  ? 'bg-[#7C5CFC] text-white'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('annual')}
              className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                billingCycle === 'annual'
                  ? 'bg-[#7C5CFC] text-white'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Annual <span className="text-[10px] text-[#22D3EE]">(2 mo free)</span>
            </button>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((p) => {
            const isCurrent = effectivePlan?.tier === p.tier
            const pricePaise =
              billingCycle === 'annual'
                ? (p.price_annual_paise ?? 0)
                : (p.price_monthly_paise ?? 0)
            const formattedPrice = formatInrFromPaise(pricePaise, p.currency || 'INR')
            return (
              <Card key={p.tier} className={isCurrent ? 'border-[#7C5CFC]' : ''}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>{p.name}</CardTitle>
                    {isCurrent && <Badge>Active</Badge>}
                  </div>
                  <CardDescription>{p.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-bold text-[#F8FAFC]">{formattedPrice}</span>
                      <span className="text-xs text-[#94A3B8]">
                        {p.tier === 'free'
                          ? 'forever'
                          : billingCycle === 'annual'
                            ? '/ year'
                            : '/ month'}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] font-medium text-[#22D3EE]">
                      {p.tier === 'free'
                        ? '1 Free owned workspace per account'
                        : 'Server-verified INR pricing (no live card billing)'}
                    </div>
                  </div>
                  <ul className="space-y-1.5 text-xs text-[#94A3B8]">
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-[#7C5CFC]" /> Up to {p.max_chatbots} chatbots
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-[#7C5CFC]" />{' '}
                      {p.monthly_messages.toLocaleString()} messages/mo
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-[#7C5CFC]" />{' '}
                      {formatTokenAllowance(p.monthly_tokens)} tokens/mo
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-[#7C5CFC]" />{' '}
                      {formatStorageAllowance(p.max_knowledge_storage_mb)} knowledge storage
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-[#7C5CFC]" /> Up to {p.max_members} team
                      members
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-[#7C5CFC]" />{' '}
                      {p.allowed_models.length} AI model(s)
                      {p.features?.customBranding ? ' + Custom branding' : ''}
                    </li>
                  </ul>
                  {isOwner && !isCurrent && (
                    <Button
                      size="sm"
                      variant={p.tier === 'free' ? 'secondary' : 'default'}
                      className="w-full"
                      disabled={busyTier === p.tier}
                      onClick={() => handlePlanRequest(p.tier)}
                    >
                      {busyTier === p.tier
                        ? 'Updating...'
                        : p.tier === 'free'
                          ? 'Switch to Free'
                          : 'Request Plan'}
                    </Button>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>
      )}

      {/* History & Invoices (Owner / Admin) */}
      {isAdminOrOwner && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <History className="h-4 w-4 text-[#7C5CFC]" /> Subscription History
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {history.length === 0 ? (
                <p className="text-sm text-[#94A3B8]">No plan changes recorded yet.</p>
              ) : (
                history.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-lg border border-white/[0.06] bg-[#080D18] px-3 py-2 text-xs"
                  >
                    <div className="font-medium text-[#F8FAFC]">
                      {h.previous_tier ?? 'none'} → {h.new_tier} ({h.new_status})
                    </div>
                    <div className="text-[#94A3B8]">
                      {h.reason} • {new Date(h.created_at).toLocaleString()}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileText className="h-4 w-4 text-[#22D3EE]" /> Invoice Records
              </CardTitle>
              <CardDescription>Invoice-ready records (no live billing active)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {invoices.length === 0 ? (
                <p className="text-sm text-[#94A3B8]">No invoice records yet.</p>
              ) : (
                invoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#080D18] px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-mono font-medium text-[#F8FAFC]">
                        {inv.invoice_number} • {formatInrFromPaise(inv.amount_cents, inv.currency)}
                      </div>
                      <div className="text-[#94A3B8]">
                        {inv.plan_tier} ({inv.billing_cycle}) •{' '}
                        {new Date(inv.issued_at).toLocaleDateString()}
                      </div>
                    </div>
                    <Badge variant="muted">{inv.status}</Badge>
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
