import { Link } from 'react-router-dom'
import { PublicLegalLayout } from '@/components/PublicLegalLayout'
import { usePageMeta } from '@/lib/seo'

export function TermsOfServicePage() {
  usePageMeta({
    title: 'Terms and Conditions — DEVANS IQ',
    description:
      'Terms and Conditions governing access to and use of the DEVANS IQ website, multi-tenant workspaces, AI chatbots, embedded widgets, and platform services.',
    canonicalPath: '/terms',
  })

  return (
    <PublicLegalLayout
      title="DEVANS IQ — Terms and Conditions"
      subtitle="Terms governing access to and use of the DEVANS IQ website, application, chatbot platform, and embedded widgets."
      effectiveDate="19 December 2026"
      lastUpdated="19 December 2026"
      isDraft={false}
    >
      <section className="space-y-2 rounded-xl border border-white/[0.08] bg-[#111827] p-4 text-xs text-[#CBD5E1]">
        <div>
          <strong className="text-[#F8FAFC]">Website:</strong>{' '}
          <a
            href="https://devans-iq.netlify.app"
            className="text-[#22D3EE] hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            https://devans-iq.netlify.app
          </a>
        </div>
        <div>
          <strong className="text-[#F8FAFC]">Contact:</strong>{' '}
          <a href="mailto:paldevansh847@gmail.com" className="text-[#22D3EE] hover:underline">
            paldevansh847@gmail.com
          </a>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">1. Introduction and Acceptance</h2>
        <p>Welcome to DEVANS IQ.</p>
        <p>
          These Terms and Conditions (&ldquo;Terms&rdquo;) govern your access to and use of the
          DEVANS IQ website, application, chatbot creation platform, embedded chatbot widgets and
          related services.
        </p>
        <p>DEVANS IQ is operated by Devansh Pal, a sole proprietor based in India.</p>
        <p>
          By accessing, registering for or using DEVANS IQ, you agree to these Terms. If you do not
          agree, you must not use the platform.
        </p>
        <p>
          If you use DEVANS IQ on behalf of a business or organisation, you confirm that you have
          authority to accept these Terms on its behalf.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">2. Definitions</h2>
        <p>For these Terms:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong className="text-[#F8FAFC]">Platform:</strong> The DEVANS IQ website, dashboard,
            chatbot tools, infrastructure and related services.
          </li>
          <li>
            <strong className="text-[#F8FAFC]">User:</strong> Any individual who accesses or uses
            DEVANS IQ.
          </li>
          <li>
            <strong className="text-[#F8FAFC]">Customer:</strong> A user or organisation using
            DEVANS IQ to create or operate chatbots.
          </li>
          <li>
            <strong className="text-[#F8FAFC]">Workspace:</strong> A shared environment within
            DEVANS IQ where authorised members manage resources.
          </li>
          <li>
            <strong className="text-[#F8FAFC]">Chatbot:</strong> An AI-powered conversational
            assistant created or configured through the Platform.
          </li>
          <li>
            <strong className="text-[#F8FAFC]">Customer Content:</strong> Text, documents, website
            information, instructions, chatbot configurations and other material submitted by a user.
          </li>
          <li>
            <strong className="text-[#F8FAFC]">End User:</strong> A person who interacts with a
            chatbot published by a DEVANS IQ customer.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">
          3. Eligibility and Account Registration
        </h2>
        <p>
          You must provide accurate and reasonably up-to-date information when registering for an
          account.
        </p>
        <p>You are responsible for:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Maintaining the confidentiality of your login credentials.</li>
          <li>Protecting access to your account.</li>
          <li>Ensuring that people using your account are authorised.</li>
          <li>Informing us if you suspect unauthorised access.</li>
          <li>Keeping your account information accurate.</li>
        </ul>
        <p>
          You must not impersonate another person, provide deliberately misleading registration
          information or create accounts for unlawful purposes.
        </p>
        <p>
          We may restrict or suspend accounts where we reasonably believe that these Terms have been
          violated or that an account presents a security risk.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">4. Workspaces and User Permissions</h2>
        <p>DEVANS IQ may provide workspace features that allow multiple users to collaborate.</p>
        <p>Workspace owners and administrators may be able to:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Manage workspace settings.</li>
          <li>Invite or remove members.</li>
          <li>Assign roles and permissions.</li>
          <li>Create and manage chatbots.</li>
          <li>Access workspace resources and conversations where permitted by the platform.</li>
        </ul>
        <p>
          You are responsible for assigning appropriate permissions and managing the people you
          invite to your workspace.
        </p>
        <p>
          Access to information within a workspace may depend on the role assigned to each member
          and the features available in the Platform.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">5. Platform Services</h2>
        <p>DEVANS IQ provides tools that may include:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>AI chatbot creation and configuration.</li>
          <li>Chatbot instructions and customisation.</li>
          <li>Knowledge-base creation using supported content sources.</li>
          <li>Website-based knowledge collection.</li>
          <li>PDF, TXT and text-based knowledge uploads.</li>
          <li>Retrieval-augmented generation (RAG).</li>
          <li>Chatbot testing and publishing.</li>
          <li>Website chatbot widgets.</li>
          <li>Conversation management and history.</li>
          <li>Workspace and usage management.</li>
        </ul>
        <p>
          Features may change, improve, become temporarily unavailable or be discontinued as the
          Platform develops.
        </p>
        <p>
          We do not guarantee that every feature will always be available or compatible with every
          third-party website, browser or system.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">
          6. AI-Generated Content Disclaimer
        </h2>
        <p>DEVANS IQ uses artificial intelligence technology to generate chatbot responses.</p>
        <p>
          AI-generated content may be inaccurate, incomplete, outdated, misleading or inappropriate
          in certain circumstances.
        </p>
        <p>You acknowledge that:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>AI responses are generated automatically and may contain errors.</li>
          <li>A chatbot may misunderstand a question or provide an incorrect answer.</li>
          <li>Retrieval from a knowledge base does not guarantee accuracy.</li>
          <li>
            AI output should not be treated as professional legal, medical, financial or other
            regulated advice.
          </li>
          <li>
            Human review may be necessary before relying on or publishing AI-generated information.
          </li>
        </ul>
        <p>
          Customers are responsible for reviewing chatbot instructions, uploaded knowledge and
          responses where accuracy is important.
        </p>
        <p>
          DEVANS IQ does not guarantee that AI-generated responses will be correct, suitable for a
          particular purpose or free from bias.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">7. Customer Content and Licence</h2>
        <p>
          You retain ownership of the Customer Content that you lawfully submit to DEVANS IQ,
          subject to the rights of any third party.
        </p>
        <p>
          By submitting Customer Content, you grant DEVANS IQ a limited, non-exclusive licence to
          host, store, reproduce, process, retrieve, transmit and otherwise use that content as
          reasonably necessary to:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Provide and operate your chatbot.</li>
          <li>Process knowledge-base information.</li>
          <li>Generate AI responses.</li>
          <li>Display conversations and platform features.</li>
          <li>Maintain security and troubleshoot technical issues.</li>
          <li>Provide support and comply with legal obligations.</li>
        </ul>
        <p>
          This licence exists for the duration and purposes of the relevant service and does not
          transfer ownership of your content to DEVANS IQ.
        </p>
        <p>
          You represent that you have the necessary rights and permissions to submit the content.
        </p>
        <p>
          You must not upload content that infringes intellectual property rights, violates privacy
          rights or breaches applicable law.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">8. Acceptable Use</h2>
        <p>You must not use DEVANS IQ to:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Violate applicable laws or regulations.</li>
          <li>Commit fraud or facilitate unlawful activity.</li>
          <li>Harass, threaten, exploit or deceive individuals.</li>
          <li>Distribute malware, malicious code or harmful content.</li>
          <li>Attempt unauthorised access to accounts, systems or data.</li>
          <li>Interfere with the Platform&apos;s infrastructure or security.</li>
          <li>Reverse engineer or exploit the Platform except where permitted by law.</li>
          <li>Circumvent usage limits, access controls or security measures.</li>
          <li>Collect personal information unlawfully.</li>
          <li>Publish chatbots that impersonate others or materially mislead visitors.</li>
          <li>Generate or distribute content that infringes third-party rights.</li>
          <li>Use the Platform to facilitate spam, phishing or abusive automated messaging.</li>
        </ul>
        <p>
          We may investigate suspected violations and take appropriate action, including restricting
          access or suspending accounts.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">
          9. Customer Responsibilities for Published Chatbots
        </h2>
        <p>Customers are responsible for how they configure, publish and use their chatbots.</p>
        <p>If you publish a chatbot on your website or another platform, you must:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Provide appropriate privacy information to visitors.</li>
          <li>Obtain consent or other lawful authority where required.</li>
          <li>Avoid requesting unnecessary or sensitive personal information.</li>
          <li>Ensure your uploaded knowledge is lawful and accurate to the extent reasonably possible.</li>
          <li>Review chatbot instructions and outputs.</li>
          <li>Inform visitors when they are interacting with an AI chatbot where required.</li>
          <li>Maintain appropriate safeguards for any personal information collected.</li>
          <li>
            Comply with applicable consumer protection, privacy, intellectual property and other
            laws.
          </li>
        </ul>
        <p>
          DEVANS IQ provides chatbot technology; it does not automatically make your chatbot or
          business legally compliant.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">10. Third-Party Services</h2>
        <p>DEVANS IQ relies on third-party infrastructure and services, which may include:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Groq for AI inference.</li>
          <li>Supabase for database, authentication, storage and backend functionality.</li>
          <li>Netlify for website hosting and deployment.</li>
        </ul>
        <p>Your use of DEVANS IQ may involve processing through these providers.</p>
        <p>
          Third-party services may have separate terms, policies, technical limitations and
          availability conditions. DEVANS IQ is not responsible for independent acts or omissions of
          third-party providers, except to the extent required by applicable law.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">
          11. Free Access, Usage Limits and Paid Plans
        </h2>
        <p>
          DEVANS IQ currently provides access to its available free features and applicable usage
          limits.
        </p>
        <p>Paid subscription plans are planned for the future but are not currently active.</p>
        <p>If paid plans are introduced:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Pricing and billing cycles will be disclosed before purchase.</li>
          <li>Plan features, limits and restrictions will be displayed.</li>
          <li>Any applicable taxes will be disclosed as required.</li>
          <li>Users will be required to explicitly subscribe before being charged.</li>
          <li>Cancellation, renewal, refund and billing conditions will be provided before subscription.</li>
        </ul>
        <p>
          No user will be charged for a paid DEVANS IQ subscription merely because paid plans are
          planned.
        </p>
        <p>
          We may modify free-plan limits or introduce additional plans with reasonable notice where
          appropriate.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">
          12. Billing, Cancellation and Refunds
        </h2>
        <p>
          As paid subscriptions are not currently active, no active DEVANS IQ paid subscription
          billing is offered under these Terms.
        </p>
        <p>
          When paid billing is introduced, separate billing and subscription conditions will be made
          available.
        </p>
        <p>
          Any future cancellation, refund, renewal and payment obligations will be governed by the
          terms disclosed at the time of purchase and applicable law.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">13. Intellectual Property</h2>
        <p>
          DEVANS IQ and its original platform components, including its branding, software, design,
          interface, documentation and related materials, are owned by or lawfully licensed to
          DEVANS IQ.
        </p>
        <p>
          These Terms do not grant you ownership of the Platform or its underlying technology.
        </p>
        <p>
          You may use the Platform only as permitted by these Terms and any applicable plan
          conditions.
        </p>
        <p>
          You must not copy, distribute, sell, commercially exploit or create unauthorised
          derivative versions of DEVANS IQ&apos;s proprietary materials, except where permitted by
          law or expressly authorised in writing.
        </p>
        <p>
          Third-party software, services and open-source components remain subject to their
          respective licences.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">
          14. Availability, Maintenance and Changes
        </h2>
        <p>
          We aim to maintain a reliable service but do not guarantee uninterrupted or error-free
          operation.
        </p>
        <p>The Platform may occasionally be unavailable because of:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Scheduled maintenance.</li>
          <li>Infrastructure failures.</li>
          <li>Third-party service interruptions.</li>
          <li>Security incidents.</li>
          <li>Network or connectivity problems.</li>
          <li>Circumstances outside our reasonable control.</li>
        </ul>
        <p>
          We may modify, update or discontinue features where reasonably necessary for security,
          performance, legal compliance or business reasons.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">15. Suspension and Termination</h2>
        <p>We may suspend, restrict or terminate access where:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>You materially violate these Terms.</li>
          <li>Your use creates a security or legal risk.</li>
          <li>You engage in fraudulent or abusive activity.</li>
          <li>We are required to do so by law or a competent authority.</li>
          <li>Your activity threatens the stability or integrity of the Platform.</li>
        </ul>
        <p>
          Where reasonably possible, we may provide notice and an opportunity to resolve the issue
          before taking action.
        </p>
        <p>
          You may stop using DEVANS IQ and request account deletion through the available account
          functionality or by contacting us.
        </p>
        <p>
          Account deletion and information retention are governed by our{' '}
          <Link to="/privacy" className="text-[#22D3EE] hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">16. Disclaimer of Warranties</h2>
        <p>
          To the maximum extent permitted by applicable law, DEVANS IQ is provided on an &ldquo;as
          is&rdquo; and &ldquo;as available&rdquo; basis.
        </p>
        <p>We do not warrant that:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>The Platform will always be available or uninterrupted.</li>
          <li>AI-generated responses will always be accurate.</li>
          <li>Every chatbot will operate without errors.</li>
          <li>Uploaded knowledge will always produce the expected response.</li>
          <li>The Platform will meet every user&apos;s particular business requirements.</li>
          <li>Third-party services will remain available or unchanged.</li>
        </ul>
        <p>
          Nothing in these Terms excludes any warranty or right that cannot lawfully be excluded
          under applicable law.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">17. Limitation of Liability</h2>
        <p>
          To the maximum extent permitted by applicable law, DEVANS IQ and its proprietor will not
          be liable for indirect, incidental, special, punitive or consequential losses, including
          loss of profits, business opportunities, goodwill or data, arising from the use of or
          inability to use the Platform.
        </p>
        <p>
          Where liability cannot legally be excluded, our liability will be limited to the extent
          permitted by applicable law.
        </p>
        <p>
          For claims relating to a paid subscription, any contractual liability cap will be
          specified in the applicable paid-plan terms. For free access, no monetary liability cap is
          intended to exclude liability that cannot legally be excluded.
        </p>
        <p>
          Nothing in this section limits liability for fraud, wilful misconduct or any other
          liability that cannot lawfully be limited.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">18. Indemnification</h2>
        <p>
          You agree to be responsible for losses, claims, liabilities and reasonable expenses
          arising from:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Your unlawful use of DEVANS IQ.</li>
          <li>Your violation of these Terms.</li>
          <li>Your infringement of third-party rights.</li>
          <li>Your Customer Content or chatbot deployment.</li>
          <li>Your failure to obtain necessary permissions or provide required privacy notices.</li>
        </ul>
        <p>
          This obligation applies only to the extent that the relevant claim results from your acts,
          omissions or breach of these Terms and is subject to applicable law.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">19. Privacy and Data Processing</h2>
        <p>
          Your use of DEVANS IQ is also governed by our{' '}
          <Link to="/privacy" className="text-[#22D3EE] hover:underline">
            Privacy Policy
          </Link>{' '}
          and{' '}
          <Link to="/cookie-policy" className="text-[#22D3EE] hover:underline">
            Cookie Policy
          </Link>
          .
        </p>
        <p>
          Where DEVANS IQ processes personal information on behalf of a business customer,
          additional data-processing terms may apply.
        </p>
        <p>
          Business customers may be required to enter into a separate Data Processing Agreement
          where appropriate.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">20. Changes to These Terms</h2>
        <p>
          We may update these Terms to reflect changes in the Platform, business operations or
          applicable law.
        </p>
        <p>
          Updated Terms will be published on our website with a revised &ldquo;Last Updated&rdquo;
          date.
        </p>
        <p>Where required by law, we will provide additional notice or obtain consent.</p>
        <p>
          Continued use of DEVANS IQ after an update takes effect constitutes acceptance only to the
          extent permitted by applicable law.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">21. Governing Law and Jurisdiction</h2>
        <p>These Terms are governed by the laws of India.</p>
        <p>
          Subject to applicable law, courts having competent jurisdiction in Gautam Buddha Nagar,
          Uttar Pradesh, India, will have jurisdiction over disputes arising from these Terms.
        </p>
        <p>
          Nothing in this section removes any mandatory rights or remedies available under applicable
          law.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">22. Contact Information</h2>
        <p>For questions about these Terms, contact:</p>
        <div className="rounded-xl border border-white/[0.08] bg-[#111827] p-4 text-xs leading-relaxed text-[#CBD5E1]">
          <p className="font-semibold text-[#F8FAFC]">DEVANS IQ</p>
          <p>Operated by: Devansh Pal (Sole Proprietor)</p>
          <p>
            Email:{' '}
            <a href="mailto:paldevansh847@gmail.com" className="text-[#22D3EE] hover:underline">
              paldevansh847@gmail.com
            </a>
          </p>
          <p>
            Website:{' '}
            <a
              href="https://devans-iq.netlify.app"
              className="text-[#22D3EE] hover:underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              https://devans-iq.netlify.app
            </a>
          </p>
          <p className="mt-2 font-semibold text-[#F8FAFC]">Business Address:</p>
          <p>
            Rose Apartment, Street No. 4, Flat No. 4, Second Floor, Sector 73, Noida, Gautam
            Buddha Nagar, Uttar Pradesh, India.
          </p>
        </div>
      </section>
    </PublicLegalLayout>
  )
}
