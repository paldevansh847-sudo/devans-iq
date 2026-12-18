import { PublicLegalLayout } from '@/components/PublicLegalLayout'
import { usePageMeta } from '@/lib/seo'

export function PrivacyPolicyPage() {
  usePageMeta({
    title: 'Privacy Policy (Draft) — DEVANS IQ',
    description:
      'Draft Privacy Policy detailing how DEVANS IQ collects, processes, isolates, and stores workspace, knowledge base, and chatbot conversation data.',
    canonicalPath: '/privacy',
  })

  return (
    <PublicLegalLayout
      title="Privacy Policy (Draft)"
      subtitle="How DEVANS IQ handles account, workspace, knowledge-base, and chatbot conversation data."
      lastUpdated="December 2026"
    >
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">1. Operator & Contact Information</h2>
        <p>
          DEVANS IQ (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;the Platform&rdquo;) is a B2B AI
          chatbot SaaS platform. Before public commercial launch, the operating entity details must be
          confirmed below:
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-[#94A3B8]">
          <li>
            Legal Entity Name: <span className="text-amber-300">[OWNER CONFIRMATION REQUIRED]</span>
          </li>
          <li>
            Registered Office Address (India):{' '}
            <span className="text-amber-300">[OWNER CONFIRMATION REQUIRED]</span>
          </li>
          <li>
            Privacy & Grievance Contact Email:{' '}
            <span className="text-amber-300">[OWNER CONFIRMATION REQUIRED]</span>
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">2. Information We Collect</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="text-[#F8FAFC]">Account & Workspace Data:</strong> Email address,
            optional full name, authentication metadata, workspace memberships, role assignments
            (Owner, Admin, Member), and invitation records.
          </li>
          <li>
            <strong className="text-[#F8FAFC]">Knowledge-Base Sources:</strong> Documents (PDF,
            DOCX, TXT, Markdown, CSV), website URLs submitted for crawling, plain text entries,
            Q&amp;A pairs, extracted text chunks, and 384-dimensional vector embeddings.
          </li>
          <li>
            <strong className="text-[#F8FAFC]">Chatbot Conversations & Usage Telemetry:</strong>{' '}
            Messages submitted in Chatbot Studio preview and through the embeddable website widget,
            generated assistant replies, token counts, non-sensitive widget lifecycle events (load,
            open, completion, error), and a session-scoped pseudonymous visitor identifier stored in
            visitor <code>sessionStorage</code>.
          </li>
          <li>
            <strong className="text-[#F8FAFC]">Rate-Limiting & Security Signals:</strong> When
            public widget endpoints receive requests, the client IP is hashed with SHA-256 on the
            server solely for bounded rate-limit enforcement; raw visitor IPs are not persisted in
            rate-limit tables. Workspace audit logs record administrative events without storing
            passwords, API keys, or session secrets.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">3. Infrastructure & Third-Party Processors</h2>
        <p>DEVANS IQ relies on the following core technical subprocessors implemented in the platform:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="text-[#F8FAFC]">Supabase (PostgreSQL, Auth, Storage, Edge Functions):</strong>{' '}
            Hosts database records (with multi-tenant Row Level Security), user authentication,
            uploaded knowledge files/avatars, serverless API endpoints, and native{' '}
            <code>gte-small</code> embedding inference.
          </li>
          <li>
            <strong className="text-[#F8FAFC]">Groq API:</strong> Server-side chat completion
            inference receives only the configured system instructions, retrieved knowledge chunks,
            recent conversation history, and current user query necessary to stream an answer. Customer
            websites embedding the widget never hold or transmit a Groq API key.
          </li>
          <li>
            <strong className="text-[#F8FAFC]">Transactional Email Provider (Resend — optional):</strong>{' '}
            If configured by the platform operator with server-side credentials, used to deliver
            workspace invitations, usage alerts, and security/account notifications.
          </li>
          <li>
            <strong className="text-[#F8FAFC]">Frontend Hosting (Vercel):</strong> Serves the web
            application and static <code>widget.js</code> script.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">4. Tenant Isolation & Access Controls</h2>
        <p>
          Customer workspaces are isolated at the PostgreSQL database layer using Row Level Security
          (RLS), membership checks, and composite tenant foreign keys. We do not claim third-party
          certifications (such as ISO 27001, SOC 2, or formal GDPR/DPDP compliance attestation)
          until independently audited and verified.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">5. Your Rights & Account Deletion</h2>
        <p>
          Workspace owners can delete chatbots, knowledge sources, and entire workspaces directly
          from the dashboard, which cascades deletion to associated settings, chunks, conversations,
          and messages. Full account deletion and data export procedures prior to launch:{' '}
          <span className="text-amber-300">[OWNER CONFIRMATION REQUIRED — verify support process]</span>.
        </p>
      </section>
    </PublicLegalLayout>
  )
}
