import { SeoArticleLayout } from '@/components/marketing/SeoArticleLayout'
import { usePageMeta } from '@/lib/seo'

export function AgencyChatbotPage() {
  usePageMeta({
    title: 'Multi-Tenant AI Chatbot Platform for Digital Agencies | DEVANS IQ',
    description:
      'Manage multiple client chatbots in isolated workspaces with RBAC team roles, per-domain allowlisting, and custom widget branding on Pro and Business plans.',
    canonicalPath: '/use-cases/agency-multi-tenant',
  })

  return (
    <SeoArticleLayout
      category="Agencies & SaaS Teams"
      title="Multi-Tenant AI Chatbot Control Plane for Agencies"
      subtitle="Keep every client's documents, conversations, usage quotas, and allowed domains isolated inside dedicated workspaces managed from one login."
      readTime="4 min read"
    >
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-white">
          True Database-Level Client Isolation
        </h2>
        <p>
          Digital marketing agencies and implementation partners often juggle multiple clients across Shopify, WordPress, and custom web apps. Mixing client knowledge bases or conversation logs inside a single table risks costly data leaks.
        </p>
        <p>
          DEVANS IQ binds every chatbot, knowledge source, vector chunk, conversation, and audit event to its workspace through PostgreSQL Row Level Security (RLS) and composite foreign keys.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-white">
          Agency-Ready Controls
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-[#CBD5E1]">
          <li>
            <strong>Role-based access (Owner, Admin, Member):</strong> Invite client stakeholders with expiring email invitations without exposing your whole agency account.
          </li>
          <li>
            <strong>Per-bot Origin allowlists:</strong> Restrict each client&apos;s embed script strictly to that client&apos;s authorized domains.
          </li>
          <li>
            <strong>Custom branding (Pro &amp; Business):</strong> Hide the &ldquo;Powered by DEVANS IQ&rdquo; footer badge server-side for white-labeled client deployments.
          </li>
        </ul>
      </section>
    </SeoArticleLayout>
  )
}
