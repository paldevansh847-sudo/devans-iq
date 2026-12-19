import type { PlanDefinition } from '@/types/business'

export function formatInrFromPaise(paise: number, currency = 'INR'): string {
  const amount = (Number.isFinite(paise) ? paise : 0) / 100
  const hasFraction = Math.abs(paise % 100) > 0
  if (currency.toUpperCase() === 'INR') {
    return `₹${amount.toLocaleString('en-IN', {
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: hasFraction ? 2 : 0,
    })}`
  }
  return `${currency.toUpperCase()} ${amount.toLocaleString('en-US', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  })}`
}

export function formatStorageAllowance(mb: number): string {
  if (mb >= 1024) {
    const gb = mb / 1024
    return `${gb.toFixed(mb % 1024 === 0 ? 0 : 1)} GB`
  }
  return `${mb} MB`
}

export function formatTokenAllowance(tokens: number): string {
  if (tokens >= 1_000_000) {
    const millions = tokens / 1_000_000
    return `${millions.toFixed(tokens % 1_000_000 === 0 ? 0 : 1)}M`
  }
  if (tokens >= 1_000) {
    return `${Math.round(tokens / 1_000)}K`
  }
  return String(tokens)
}

/**
 * Lightweight public read of active plans directly from PostgREST without
 * pulling `@supabase/supabase-js` into the public landing bundle.
 */
export async function fetchPublicPlanDefinitions(): Promise<PlanDefinition[]> {
  const baseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  if (!baseUrl || !anonKey) {
    throw new Error('Supabase public environment variables are not configured.')
  }

  const endpoint = `${baseUrl.replace(/\/+$/, '')}/rest/v1/plan_definitions?select=tier,name,description,currency,price_monthly_paise,price_annual_paise,max_chatbots,monthly_messages,monthly_tokens,max_knowledge_storage_mb,max_members,allowed_models,features,sort_order&is_active=eq.true&order=sort_order.asc`

  const res = await fetch(endpoint, {
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
      Accept: 'application/json',
    },
  })

  if (!res.ok) {
    throw new Error(`Failed to load plans (${res.status})`)
  }

  const data = (await res.json()) as PlanDefinition[]
  return Array.isArray(data) ? data : []
}
