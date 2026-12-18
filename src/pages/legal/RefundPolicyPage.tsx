import { PublicLegalLayout } from '@/components/PublicLegalLayout'
import { usePageMeta } from '@/lib/seo'

export function RefundPolicyPage() {
  usePageMeta({
    title: 'Refund & Cancellation Policy (Draft) — DEVANS IQ',
    description:
      'Draft Refund and Cancellation Policy outlining subscription status changes, downgrades, data preservation, and pending commercial terms.',
    canonicalPath: '/refund-policy',
  })

  return (
    <PublicLegalLayout
      title="Refund & Cancellation Policy (Draft)"
      subtitle="Subscription cancellations, plan downgrades, and pre-launch billing disclosures."
      lastUpdated="December 2026"
    >
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">1. Current Billing Status</h2>
        <p>
          DEVANS IQ currently operates a configurable subscription architecture without live payment
          card processing enabled. Upgrade requests submitted through the dashboard create a draft
          invoice record in <code>pending_payment</code> status and do not charge any payment method.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">2. Cancellation & Downgrades</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Workspace owners may switch back to the Free tier at any time via Billing &amp; Plans.
          </li>
          <li>
            Downgrading or expiring a subscription preserves existing chatbots, knowledge sources, and
            conversation history while enforcing Free-plan limits on new resource creation and monthly
            quotas.
          </li>
          <li>
            Paid subscription cancellations prior to renewal stop future billing cycles at period end:{' '}
            <span className="text-amber-300">[OWNER CONFIRMATION REQUIRED: confirm end-of-cycle vs immediate proration policy]</span>.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">3. Refund Eligibility (To Be Finalized)</h2>
        <p>
          Before enabling Razorpay, Stripe, or another payment gateway, the owner must confirm:
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-[#94A3B8]">
          <li>
            Refund eligibility window (e.g., 7-day / 14-day / non-refundable SaaS fee policy):{' '}
            <span className="text-amber-300">[OWNER CONFIRMATION REQUIRED]</span>
          </li>
          <li>
            Duplicate-charge &amp; failed-transaction settlement timeline:{' '}
            <span className="text-amber-300">[OWNER CONFIRMATION REQUIRED]</span>
          </li>
          <li>
            Billing support email &amp; dispute contact:{' '}
            <span className="text-amber-300">[OWNER CONFIRMATION REQUIRED]</span>
          </li>
        </ul>
      </section>
    </PublicLegalLayout>
  )
}
