import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders, jsonResponse } from '../_shared/cors.ts'
import { createEmailProvider } from '../_shared/emailProvider.ts'

interface NotifyRequestBody {
  workspaceId?: string
  invoiceId?: string
  // Supabase Database Webhook shape (optional server-side trigger on invoices INSERT)
  type?: string
  table?: string
  record?: {
    id?: string
    workspace_id?: string
    status?: string
  }
}

interface InvoiceRow {
  id: string
  workspace_id: string
  invoice_number: string
  plan_tier: string
  billing_cycle: string
  status: string
  amount_cents: number
  currency: string
  issued_at: string
}

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function formatAmount(amountCents: number, currency: string): string {
  const value = (Number.isFinite(amountCents) ? amountCents : 0) / 100
  const hasFraction = Math.abs(amountCents % 100) > 0
  if ((currency || 'INR').toUpperCase() === 'INR') {
    return `₹${value.toLocaleString('en-IN', {
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: hasFraction ? 2 : 0,
    })}`
  }
  return `${currency.toUpperCase()} ${value.toLocaleString('en-US', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  })}`
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Missing Supabase server configuration.' }, 500)
  }

  const rawBody = await req.text().catch(() => '')
  if (rawBody.length > 16 * 1024) {
    return jsonResponse({ error: 'Request payload exceeds 16 KB limit.' }, 413)
  }

  let body: NotifyRequestBody = {}
  if (rawBody.trim()) {
    try {
      body = JSON.parse(rawBody) as NotifyRequestBody
    } catch {
      return jsonResponse({ error: 'Invalid JSON body.' }, 400)
    }
  }

  const authHeader = req.headers.get('Authorization')
  const bearerToken = authHeader?.replace(/^Bearer\s+/i, '').trim() ?? ''
  const webhookSecret = Deno.env.get('PLAN_WEBHOOK_SECRET')
  const providedWebhookSecret = req.headers.get('x-webhook-secret')?.trim() ?? ''

  const isServiceCall =
    (serviceRoleKey.length > 0 && bearerToken === serviceRoleKey) ||
    (Boolean(webhookSecret) && providedWebhookSecret === webhookSecret)

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  let targetWorkspaceId: string | undefined
  let targetInvoiceId: string | undefined

  if (isServiceCall) {
    targetInvoiceId = body.invoiceId ?? body.record?.id
    targetWorkspaceId = body.workspaceId ?? body.record?.workspace_id
    if (!targetInvoiceId && !targetWorkspaceId) {
      return jsonResponse({ error: 'workspaceId or invoiceId is required.' }, 400)
    }
  } else {
    if (!authHeader) {
      return jsonResponse({ error: 'Authentication required.' }, 401)
    }
    if (!body.workspaceId) {
      return jsonResponse({ error: 'workspaceId is required.' }, 400)
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    })

    const { data: userRes, error: userErr } = await userClient.auth.getUser()
    if (userErr || !userRes.user) {
      return jsonResponse({ error: 'Invalid session.' }, 401)
    }

    const { data: isOwner, error: roleErr } = await userClient.rpc('has_workspace_role', {
      ws_id: body.workspaceId,
      allowed_roles: ['owner'],
    })
    if (roleErr || !isOwner) {
      return jsonResponse({ error: 'Only workspace owners can trigger plan request alerts.' }, 403)
    }

    targetWorkspaceId = body.workspaceId
  }

  // Always read authoritative invoice data from PostgreSQL (never trust client prices/tiers)
  let invoiceQuery = admin
    .from('invoices')
    .select('id, workspace_id, invoice_number, plan_tier, billing_cycle, status, amount_cents, currency, issued_at')
    .eq('status', 'draft')

  if (targetInvoiceId) {
    invoiceQuery = invoiceQuery.eq('id', targetInvoiceId)
  } else if (targetWorkspaceId) {
    const recentCutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString()
    invoiceQuery = invoiceQuery
      .eq('workspace_id', targetWorkspaceId)
      .gte('issued_at', recentCutoff)
      .order('issued_at', { ascending: false })
  }

  const { data: invoice, error: invErr } = await invoiceQuery.limit(1).maybeSingle<InvoiceRow>()
  if (invErr) {
    return jsonResponse({ error: invErr.message }, 500)
  }
  if (!invoice) {
    return jsonResponse({ skipped: true, reason: 'No recent draft invoice found.' }, 200)
  }

  const idempotencyKey = `admin-plan-req:${invoice.id}`
  const { data: existingLog } = await admin
    .from('email_logs')
    .select('id, status')
    .eq('idempotency_key', idempotencyKey)
    .maybeSingle()

  if (existingLog?.status === 'sent') {
    return jsonResponse({ deduplicated: true, emailLogId: existingLog.id, status: 'sent' }, 200)
  }

  const adminAlertEmail = Deno.env.get('ADMIN_ALERT_EMAIL')?.trim().toLowerCase()
  if (!adminAlertEmail) {
    await admin.from('email_logs').upsert(
      {
        workspace_id: null,
        recipient_email: '[platform-admin]',
        template_key: 'subscription_notice',
        idempotency_key: idempotencyKey,
        provider: 'resend',
        status: 'skipped_unconfigured',
        error_message: 'ADMIN_ALERT_EMAIL is not configured in server secrets.',
        metadata: {
          alertType: 'admin_plan_request',
          workspace_id: invoice.workspace_id,
          invoice_id: invoice.id,
          invoice_number: invoice.invoice_number,
        },
      },
      { onConflict: 'idempotency_key' },
    )
    return jsonResponse({ status: 'skipped_unconfigured', reason: 'ADMIN_ALERT_EMAIL is not set.' }, 200)
  }

  const { data: ws } = await admin
    .from('workspaces')
    .select('id, name, owner_id')
    .eq('id', invoice.workspace_id)
    .maybeSingle()

  let ownerEmail = 'Unknown'
  if (ws?.owner_id) {
    const { data: ownerData } = await admin.auth.admin.getUserById(ws.owner_id)
    if (ownerData?.user?.email) {
      ownerEmail = ownerData.user.email
    }
  }

  const amountFormatted = formatAmount(invoice.amount_cents, invoice.currency)
  const tierLabel = invoice.plan_tier.charAt(0).toUpperCase() + invoice.plan_tier.slice(1)
  const intervalSql = invoice.billing_cycle === 'annual' ? '1 year' : '1 month'
  const approveSql = `SELECT public.admin_assign_workspace_plan('${invoice.workspace_id}'::uuid, '${invoice.plan_tier}', 'active', '${invoice.billing_cycle}', now() + interval '${intervalSql}', 'Verified invoice ${invoice.invoice_number}');`

  const subject = `[DEVANS IQ] Plan Request: ${tierLabel} (${invoice.billing_cycle}) — ${amountFormatted}`
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#080D18;color:#F8FAFC;font-family:Inter,Arial,sans-serif;">
  <div style="max-width:600px;margin:0 auto;background:#111827;border:1px solid rgba(248,250,252,0.08);border-radius:12px;padding:28px;">
    <div style="font-size:13px;font-weight:700;letter-spacing:0.06em;color:#22D3EE;margin-bottom:14px;">DEVANS IQ • ADMIN BILLING ALERT</div>
    <h2 style="margin:0 0 12px;font-size:20px;color:#F8FAFC;">New Plan Upgrade Request</h2>
    <p style="font-size:14px;color:#94A3B8;line-height:1.6;">A workspace owner requested a plan change. A server-verified draft invoice has been generated.</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:13px;">
      <tr><td style="padding:8px 0;color:#94A3B8;">Workspace</td><td style="padding:8px 0;color:#F8FAFC;font-weight:600;">${escapeHtml(ws?.name ?? invoice.workspace_id)}</td></tr>
      <tr><td style="padding:8px 0;color:#94A3B8;">Workspace ID</td><td style="padding:8px 0;color:#CBD5E1;font-family:monospace;">${escapeHtml(invoice.workspace_id)}</td></tr>
      <tr><td style="padding:8px 0;color:#94A3B8;">Customer Email</td><td style="padding:8px 0;color:#F8FAFC;">${escapeHtml(ownerEmail)}</td></tr>
      <tr><td style="padding:8px 0;color:#94A3B8;">Requested Plan</td><td style="padding:8px 0;color:#22D3EE;font-weight:600;">${escapeHtml(tierLabel)} (${escapeHtml(invoice.billing_cycle)})</td></tr>
      <tr><td style="padding:8px 0;color:#94A3B8;">Server Amount</td><td style="padding:8px 0;color:#F8FAFC;font-weight:700;">${escapeHtml(amountFormatted)} (${escapeHtml(invoice.currency)})</td></tr>
      <tr><td style="padding:8px 0;color:#94A3B8;">Draft Invoice</td><td style="padding:8px 0;color:#CBD5E1;font-family:monospace;">${escapeHtml(invoice.invoice_number)}</td></tr>
    </table>
    <div style="margin-top:16px;padding:12px;background:#080D18;border:1px solid rgba(255,255,255,0.08);border-radius:8px;">
      <div style="font-size:11px;color:#94A3B8;margin-bottom:6px;">SQL to activate after payment confirmation:</div>
      <code style="font-size:11px;color:#22D3EE;word-break:break-all;">${escapeHtml(approveSql)}</code>
    </div>
  </div></body></html>`

  const text = [
    `DEVANS IQ — New Plan Upgrade Request`,
    `Workspace: ${ws?.name ?? invoice.workspace_id} (${invoice.workspace_id})`,
    `Customer Email: ${ownerEmail}`,
    `Requested Plan: ${tierLabel} (${invoice.billing_cycle})`,
    `Server Amount: ${amountFormatted} (${invoice.currency})`,
    `Draft Invoice: ${invoice.invoice_number}`,
    `Activate SQL: ${approveSql}`,
  ].join('\n')

  const emailProvider = createEmailProvider()
  const result = await emailProvider.sendEmail({
    to: adminAlertEmail,
    subject,
    html,
    text,
  })

  await admin.from('email_logs').upsert(
    {
      workspace_id: null,
      recipient_email: '[platform-admin]',
      template_key: 'subscription_notice',
      idempotency_key: idempotencyKey,
      provider: result.provider,
      provider_message_id: result.providerMessageId ?? null,
      status: result.status,
      error_message: result.error ?? null,
      metadata: {
        alertType: 'admin_plan_request',
        workspace_id: invoice.workspace_id,
        invoice_id: invoice.id,
        invoice_number: invoice.invoice_number,
        subject,
      },
    },
    { onConflict: 'idempotency_key' },
  )

  return jsonResponse({ status: result.status, invoiceNumber: invoice.invoice_number }, result.status === 'failed' ? 502 : 200)
})
