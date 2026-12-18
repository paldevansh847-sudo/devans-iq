import { PublicLegalLayout } from '@/components/PublicLegalLayout'
import { usePageMeta } from '@/lib/seo'

export function TermsOfServicePage() {
  usePageMeta({
    title: 'Terms of Service (Draft) — DEVANS IQ',
    description:
      'Draft Terms of Service governing customer access, multi-tenant workspaces, AI outputs, acceptable use, and subscriptions on DEVANS IQ.',
    canonicalPath: '/terms',
  })

  return (
    <PublicLegalLayout
      title="Terms of Service (Draft)"
      subtitle="Platform rules, acceptable use, AI output disclaimers, and commercial terms."
      lastUpdated="December 2026"
    >
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">1. Contracting Entity</h2>
        <p>
          These draft Terms of Service govern access to DEVANS IQ, operated by{' '}
          <span className="text-amber-300">[OWNER CONFIRMATION REQUIRED: Legal Entity Name]</span>,
          located at{' '}
          <span className="text-amber-300">[OWNER CONFIRMATION REQUIRED: Registered Address]</span>.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">2. Accounts, Workspaces & Roles</h2>
        <p>
          Customers are responsible for maintaining the confidentiality of their authentication
          credentials, reviewing authorized website domains added to published chatbots, and managing
          workspace members assigned Owner, Admin, or Member roles.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">3. Customer Knowledge & Acceptable Use</h2>
        <p>You retain responsibility for all documents, URLs, and text uploaded to your workspaces.</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Do not ingest content you lack authorization to process or distribute.</li>
          <li>
            Do not attempt to probe internal networks, private IP ranges, bypass domain allowlists,
            circumvent monthly message/token quotas, or abuse public widget endpoints.
          </li>
          <li>
            Do not deploy chatbots for unlawful, deceptive, abusive, or regulated medical/legal/financial
            advice without appropriate human oversight.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">4. AI Inference & Availability</h2>
        <p>
          Chatbot responses are generated via third-party LLM inference (Groq) grounded in your
          indexed knowledge chunks. AI outputs may occasionally contain inaccuracies or reflect gaps in
          provided knowledge sources; you are responsible for reviewing assistant behaviour,
          fallback messages, and published configurations before customer deployment.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">5. Subscriptions, Quotas & Payment Status</h2>
        <p>
          Workspaces enforce plan entitlements (chatbots, members, knowledge storage, monthly
          messages, tokens, and model access) server-side. During pre-launch, paid tier upgrade
          requests remain in <code>pending_payment</code> status until a payment gateway integration
          or verified administrative assignment confirms activation. Final commercial fees, tax
          handling (e.g., GST), and billing intervals:{' '}
          <span className="text-amber-300">[OWNER CONFIRMATION REQUIRED]</span>.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">6. Governing Law & Jurisdiction</h2>
        <p>
          These Terms are intended to be governed by the laws of India, with jurisdiction in{' '}
          <span className="text-amber-300">[OWNER CONFIRMATION REQUIRED: City / State Courts, India]</span>,
          subject to final review by Indian legal counsel.
        </p>
      </section>
    </PublicLegalLayout>
  )
}
