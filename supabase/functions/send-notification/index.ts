import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders, jsonResponse } from '../_shared/cors.ts'
import {
  createEmailProvider,
  renderEmailTemplate,
  type EmailTemplateKey,
} from '../_shared/emailProvider.ts'

interface NotificationRequest {
  workspaceId: string
  templateKey: EmailTemplateKey
  recipientEmail: string
  invitationId?: string
  idempotencyKey?: string
  variables?: Record<string, unknown>
}

const VALID_TEMPLATES = new Set<EmailTemplateKey>([
  'welcome',
  'workspace_invitation',
  'invitation_reminder',
  'usage_threshold',
  'subscription_notice',
  'security_notice',
])

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Missing Supabase server configuration.' }, 500)
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return jsonResponse({ error: 'Authentication required.' }, 401)
  }

  const bearerToken = authHeader.replace(/^Bearer\s+/i, '').trim()
  const isServiceRole = bearerToken === serviceRoleKey

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const rawBody = await req.text().catch(() => '')
  if (rawBody.length > 16 * 1024) {
    return jsonResponse({ error: 'Notification payload exceeds 16 KB limit.' }, 413)
  }

  let body: NotificationRequest | null = null
  try {
    body = JSON.parse(rawBody) as NotificationRequest
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400)
  }

  if (!body?.workspaceId || !body?.templateKey || !body?.recipientEmail) {
    return jsonResponse(
      { error: 'workspaceId, templateKey, and recipientEmail are required.' },
      400,
    )
  }
  if (!VALID_TEMPLATES.has(body.templateKey)) {
    return jsonResponse({ error: 'Unsupported email templateKey.' }, 400)
  }

  const recipientEmail = body.recipientEmail.trim().toLowerCase()
  if (recipientEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
    return jsonResponse({ error: 'Invalid recipientEmail format.' }, 400)
  }

  if (!isServiceRole) {
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    })

    const { data: userRes, error: userErr } = await userClient.auth.getUser()
    if (userErr || !userRes.user) {
      return jsonResponse({ error: 'Invalid session.' }, 401)
    }

    // Verify caller belongs to target workspace before checking template role rules
    const { data: isMember, error: memberErr } = await userClient.rpc('is_workspace_member', {
      ws_id: body.workspaceId,
    })
    if (memberErr || !isMember) {
      return jsonResponse({ error: 'Not authorized for this workspace.' }, 403)
    }

    // Verify caller authorization in workspace
    const { data: isAdmin } = await userClient.rpc('has_workspace_role', {
      ws_id: body.workspaceId,
      allowed_roles: ['owner', 'admin'],
    })

    if (body.templateKey === 'welcome') {
      if (userRes.user.email?.toLowerCase() !== recipientEmail) {
        return jsonResponse({ error: 'Cannot send welcome email to another email.' }, 403)
      }
    } else if (!isAdmin) {
      return jsonResponse({ error: 'Only workspace owners or admins can send notifications.' }, 403)
    }

    // Verify pending, non-expired invitation if sending invite/reminder
    if (
      (body.templateKey === 'workspace_invitation' || body.templateKey === 'invitation_reminder') &&
      body.invitationId
    ) {
      const { data: inv } = await admin
        .from('workspace_invitations')
        .select('id, email, status, expires_at')
        .eq('id', body.invitationId)
        .eq('workspace_id', body.workspaceId)
        .maybeSingle()

      if (!inv || inv.status !== 'pending' || new Date(inv.expires_at) <= new Date()) {
        return jsonResponse({ error: 'Invitation is not pending or has expired.' }, 400)
      }
      if (inv.email.toLowerCase() !== recipientEmail) {
        return jsonResponse({ error: 'Recipient email does not match invitation.' }, 400)
      }
    }
  }

  // Deduplication via idempotency_key
  const idempotencyKey = body.idempotencyKey?.trim() || null
  if (idempotencyKey) {
    const { data: existing } = await admin
      .from('email_logs')
      .select('id, status')
      .eq('idempotency_key', idempotencyKey)
      .maybeSingle()

    if (existing?.status === 'sent') {
      return jsonResponse({ deduplicated: true, emailLogId: existing.id, status: 'sent' }, 200)
    }
  }

  const { data: ws } = await admin
    .from('workspaces')
    .select('name')
    .eq('id', body.workspaceId)
    .maybeSingle()

  const rendered = renderEmailTemplate(body.templateKey, {
    ...(body.variables ?? {}),
    workspaceName: ws?.name ?? body.variables?.workspaceName ?? 'DEVANS IQ',
  })

  const emailProvider = createEmailProvider()
  const result = await emailProvider.sendEmail({
    to: recipientEmail,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  })

  const logPayload = {
    workspace_id: body.workspaceId,
    recipient_email: recipientEmail,
    template_key: body.templateKey,
    idempotency_key: idempotencyKey,
    provider: result.provider,
    provider_message_id: result.providerMessageId ?? null,
    status: result.status,
    error_message: result.error ?? null,
    metadata: { subject: rendered.subject },
  }

  const { data: logRow, error: logErr } = idempotencyKey
    ? await admin
        .from('email_logs')
        .upsert(logPayload, { onConflict: 'idempotency_key' })
        .select('*')
        .single()
    : await admin.from('email_logs').insert(logPayload).select('*').single()

  if (logErr) {
    return jsonResponse({ error: logErr.message }, 500)
  }

  const httpStatus = result.status === 'failed' ? 502 : 200
  return jsonResponse({ emailLog: logRow, result }, httpStatus)
})
