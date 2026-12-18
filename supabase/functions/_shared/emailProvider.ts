export type EmailTemplateKey =
  | 'welcome'
  | 'workspace_invitation'
  | 'invitation_reminder'
  | 'usage_threshold'
  | 'subscription_notice'
  | 'security_notice'

export interface SendEmailInput {
  to: string
  subject: string
  html: string
  text: string
}

export interface SendEmailResult {
  status: 'sent' | 'failed' | 'skipped_unconfigured'
  provider: string
  providerMessageId?: string
  error?: string
}

export interface EmailProvider {
  readonly providerName: string
  sendEmail(input: SendEmailInput): Promise<SendEmailResult>
}

export class ResendEmailProvider implements EmailProvider {
  readonly providerName = 'resend'
  private readonly apiKey: string | undefined
  private readonly fromAddress: string

  constructor(apiKey?: string, fromAddress?: string) {
    this.apiKey = apiKey ?? (typeof Deno !== 'undefined' ? Deno.env.get('RESEND_API_KEY') : undefined)
    this.fromAddress =
      fromAddress ??
      (typeof Deno !== 'undefined' ? Deno.env.get('EMAIL_FROM') : undefined) ??
      'DEVANS IQ <no-reply@devansiq.com>'
  }

  async sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
    if (!this.apiKey) {
      return {
        status: 'skipped_unconfigured',
        provider: this.providerName,
        error: 'RESEND_API_KEY is not configured in server secrets.',
      }
    }

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          from: this.fromAddress,
          to: [input.to],
          subject: input.subject,
          html: input.html,
          text: input.text,
        }),
        signal: AbortSignal.timeout(15_000),
      })

      if (!response.ok) {
        const errText = await response.text().catch(() => `HTTP ${response.status}`)
        return {
          status: 'failed',
          provider: this.providerName,
          error: `Resend rejected email (${response.status}): ${errText.slice(0, 300)}`,
        }
      }

      const data = (await response.json().catch(() => ({}))) as { id?: string }
      return {
        status: 'sent',
        provider: this.providerName,
        providerMessageId: data.id,
      }
    } catch (err) {
      return {
        status: 'failed',
        provider: this.providerName,
        error: err instanceof Error ? err.message : 'Email provider request failed.',
      }
    }
  }
}

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function wrapLayout(title: string, bodyHtml: string): string {
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#080D18;color:#F8FAFC;font-family:Inter,Arial,sans-serif;">
  <div style="max-width:560px;margin:0 auto;background:#111827;border:1px solid rgba(248,250,252,0.08);border-radius:12px;padding:28px;">
    <div style="font-size:14px;font-weight:700;letter-spacing:0.06em;color:#22D3EE;margin-bottom:16px;">DEVANS IQ</div>
    <h2 style="margin:0 0 12px;font-size:20px;color:#F8FAFC;">${escapeHtml(title)}</h2>
    <div style="font-size:14px;line-height:1.6;color:#94A3B8;">${bodyHtml}</div>
    <hr style="border:none;border-top:1px solid rgba(248,250,252,0.08);margin:24px 0 12px;" />
    <div style="font-size:11px;color:#94A3B8;">Intelligence Behind Every Conversation.</div>
  </div></body></html>`
}

export function renderEmailTemplate(
  templateKey: EmailTemplateKey,
  vars: Record<string, unknown>,
): { subject: string; html: string; text: string } {
  const wsName = escapeHtml(vars.workspaceName || 'your workspace')

  switch (templateKey) {
    case 'welcome':
      return {
        subject: 'Welcome to DEVANS IQ',
        html: wrapLayout(
          'Welcome to DEVANS IQ',
          `<p>Your workspace <strong style="color:#F8FAFC;">${wsName}</strong> is ready.</p>
           <p>You can now create AI chatbots, train them on your knowledge base, customize the widget, and embed it on your site.</p>`,
        ),
        text: `Welcome to DEVANS IQ! Your workspace ${vars.workspaceName || ''} is ready.`,
      }
    case 'workspace_invitation':
    case 'invitation_reminder': {
      const role = escapeHtml(vars.role || 'member')
      const inviteUrl = escapeHtml(vars.inviteUrl || '')
      const prefix = templateKey === 'invitation_reminder' ? 'Reminder: ' : ''
      return {
        subject: `${prefix}You are invited to join ${String(vars.workspaceName || 'a DEVANS IQ workspace')}`,
        html: wrapLayout(
          `${prefix}Workspace Invitation`,
          `<p>You have been invited to join <strong style="color:#F8FAFC;">${wsName}</strong> as a <strong style="color:#22D3EE;">${role}</strong>.</p>
           ${inviteUrl ? `<p style="margin:20px 0;"><a href="${inviteUrl}" style="display:inline-block;background:#7C5CFC;color:#FFFFFF;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;">Accept Invitation</a></p>` : ''}
           <p>This invitation expires automatically and is restricted to your invited email address.</p>`,
        ),
        text: `${prefix}You are invited to join ${vars.workspaceName || 'DEVANS IQ'} as ${vars.role || 'member'}. Link: ${vars.inviteUrl || ''}`,
      }
    }
    case 'usage_threshold': {
      const pct = escapeHtml(vars.percentUsed || 80)
      const plan = escapeHtml(vars.planName || 'Free')
      return {
        subject: `DEVANS IQ Usage Alert: ${String(vars.percentUsed || 80)}% of monthly quota reached`,
        html: wrapLayout(
          'Monthly Usage Threshold Reached',
          `<p>Workspace <strong style="color:#F8FAFC;">${wsName}</strong> has reached <strong style="color:#22D3EE;">${pct}%</strong> of its monthly message allowance on the <strong>${plan}</strong> plan.</p>
           <p>Review usage in Billing & Plans to avoid service interruption.</p>`,
        ),
        text: `Usage alert: ${vars.workspaceName || ''} reached ${vars.percentUsed || 80}% of monthly quota on ${vars.planName || 'Free'}.`,
      }
    }
    case 'subscription_notice':
      return {
        subject: `DEVANS IQ Subscription Update — ${String(vars.planName || 'Plan')}`,
        html: wrapLayout(
          'Subscription Updated',
          `<p>Your subscription for <strong style="color:#F8FAFC;">${wsName}</strong> was updated to <strong style="color:#22D3EE;">${escapeHtml(vars.planName || '')}</strong> (Status: ${escapeHtml(vars.status || '')}).</p>`,
        ),
        text: `Subscription update for ${vars.workspaceName || ''}: ${vars.planName || ''} (${vars.status || ''}).`,
      }
    case 'security_notice':
      return {
        subject: 'DEVANS IQ Security Notification',
        html: wrapLayout(
          'Account & Workspace Security Notice',
          `<p>${escapeHtml(vars.message || 'A security-relevant action occurred in your workspace.')}</p>`,
        ),
        text: String(vars.message || 'A security-relevant action occurred in your workspace.'),
      }
  }
}

export function createEmailProvider(): EmailProvider {
  return new ResendEmailProvider()
}
