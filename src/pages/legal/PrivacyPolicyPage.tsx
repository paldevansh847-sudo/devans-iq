import { Link } from 'react-router-dom'
import { PublicLegalLayout } from '@/components/PublicLegalLayout'
import { usePageMeta } from '@/lib/seo'

export function PrivacyPolicyPage() {
  usePageMeta({
    title: 'Privacy Policy — DEVANS IQ',
    description:
      'Privacy Policy explaining what information DEVANS IQ collects, how it uses and protects workspace, knowledge base, and chatbot data, and your privacy rights.',
    canonicalPath: '/privacy',
  })

  return (
    <PublicLegalLayout
      title="DEVANS IQ — Privacy Policy"
      subtitle="How DEVANS IQ handles account, workspace, knowledge-base, and chatbot conversation information."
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
          <strong className="text-[#F8FAFC]">Data Protection and Privacy Contact:</strong>{' '}
          <a href="mailto:paldevansh847@gmail.com" className="text-[#22D3EE] hover:underline">
            paldevansh847@gmail.com
          </a>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">1. Introduction</h2>
        <p>
          Welcome to DEVANS IQ (&ldquo;DEVANS IQ&rdquo;, &ldquo;we&rdquo;, &ldquo;our&rdquo; or
          &ldquo;us&rdquo;).
        </p>
        <p>
          DEVANS IQ is an AI-powered chatbot platform operated by Devansh Pal, a sole proprietor
          based in India. The platform enables users and businesses to create, configure, manage and
          publish AI-powered chatbots for their websites and digital services.
        </p>
        <p>
          We respect your privacy and are committed to handling personal information responsibly.
          This Privacy Policy explains what information we collect, how we use it, when it may be
          shared, and the choices available to you when you use our website, platform, chatbot
          services and related features.
        </p>
        <p>By accessing or using DEVANS IQ, you acknowledge that you have read this Privacy Policy.</p>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">2. Information We Collect</h2>
        <p>
          Depending on how you use DEVANS IQ, we may collect the following categories of
          information.
        </p>

        <div className="space-y-2">
          <h3 className="text-base font-medium text-[#F8FAFC]">2.1 Account Information</h3>
          <p>When you register or use an account, we may collect:</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Name and account details.</li>
            <li>Email address.</li>
            <li>Authentication and account identifiers.</li>
            <li>Workspace membership and role information.</li>
            <li>Account preferences and settings.</li>
            <li>Information you provide when contacting support.</li>
          </ul>
        </div>

        <div className="space-y-2">
          <h3 className="text-base font-medium text-[#F8FAFC]">
            2.2 Workspace and Chatbot Information
          </h3>
          <p>When you use our platform, we may process:</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Workspace names and configurations.</li>
            <li>Chatbot names, instructions and settings.</li>
            <li>Chatbot appearance and publishing configurations.</li>
            <li>Website URLs submitted for knowledge collection.</li>
            <li>Information about chatbot installations and integrations.</li>
            <li>Workspace members, roles and permissions.</li>
          </ul>
        </div>

        <div className="space-y-2">
          <h3 className="text-base font-medium text-[#F8FAFC]">
            2.3 Uploaded Knowledge and Content
          </h3>
          <p>
            You may submit content to configure your chatbot&apos;s knowledge base. This may
            include:
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Text entered manually.</li>
            <li>PDF and TXT documents.</li>
            <li>Website URLs and publicly accessible website content.</li>
            <li>Other supported knowledge materials.</li>
          </ul>
          <p>
            We process this information to provide knowledge retrieval and chatbot response
            functionality.
          </p>
          <p>
            You are responsible for ensuring that you have the necessary rights and permissions to
            upload or submit the content.
          </p>
        </div>

        <div className="space-y-2">
          <h3 className="text-base font-medium text-[#F8FAFC]">2.4 Conversations and Messages</h3>
          <p>When someone interacts with a DEVANS IQ chatbot, we may process:</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Questions and messages submitted by visitors.</li>
            <li>AI-generated responses.</li>
            <li>Conversation history.</li>
            <li>Conversation timestamps and related identifiers.</li>
            <li>Technical information associated with a conversation.</li>
          </ul>
          <p>
            Chatbot visitors should avoid submitting passwords, payment-card information, government
            identification numbers, or other sensitive information unless the relevant chatbot
            specifically requires it and the customer has established an appropriate lawful process.
          </p>
        </div>

        <div className="space-y-2">
          <h3 className="text-base font-medium text-[#F8FAFC]">
            2.5 Technical and Security Information
          </h3>
          <p>
            We may collect technical information necessary to operate and protect the platform,
            including:
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>IP address, where made available to our infrastructure.</li>
            <li>Browser and device information.</li>
            <li>Operating system and approximate usage information.</li>
            <li>Authentication and security logs.</li>
            <li>Error reports and diagnostic information.</li>
            <li>Request timestamps and service activity.</li>
          </ul>
          <p>We do not claim to collect every item in this category in every interaction.</p>
        </div>

        <div className="space-y-2">
          <h3 className="text-base font-medium text-[#F8FAFC]">2.6 Payment Information</h3>
          <p>Paid subscriptions are planned but are not currently active.</p>
          <p>
            We do not currently offer active paid subscription billing through DEVANS IQ. If paid
            plans are introduced, relevant billing information and the identity of any payment
            service provider will be disclosed before payment is collected.
          </p>
          <p>
            We may retain records of future transactions where required for accounting, legal or
            operational purposes.
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">3. How We Use Information</h2>
        <p>We may use information to:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Create and manage user accounts.</li>
          <li>Provide access to workspaces and chatbot tools.</li>
          <li>Create, configure, test and publish chatbots.</li>
          <li>Process uploaded knowledge and retrieve relevant information.</li>
          <li>Generate AI-powered chatbot responses.</li>
          <li>Display and manage conversation history.</li>
          <li>Enforce usage limits and platform permissions.</li>
          <li>Maintain platform security and prevent misuse.</li>
          <li>Troubleshoot technical issues.</li>
          <li>Respond to support requests.</li>
          <li>Improve reliability and functionality.</li>
          <li>Comply with applicable legal obligations.</li>
        </ul>
        <p>
          We do not use personal information for purposes unrelated to operating, securing and
          improving the service without an appropriate lawful basis.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">
          4. AI Processing and Third-Party Infrastructure
        </h2>
        <p>DEVANS IQ uses third-party infrastructure to operate its services.</p>

        <div className="space-y-2">
          <h3 className="text-base font-medium text-[#F8FAFC]">4.1 Groq</h3>
          <p>
            We use Groq as an AI inference provider to process prompts and generate AI-powered
            responses.
          </p>
          <p>
            Depending on the feature being used, information such as chatbot instructions, relevant
            retrieved knowledge and user messages may be sent to Groq for processing.
          </p>
          <p>
            Groq&apos;s handling of submitted information is also subject to its own policies and
            terms. We encourage users to review the applicable Groq privacy documentation.
          </p>
        </div>

        <div className="space-y-2">
          <h3 className="text-base font-medium text-[#F8FAFC]">4.2 Supabase</h3>
          <p>
            We use Supabase infrastructure for services such as database operations, authentication,
            storage and related backend functionality.
          </p>
          <p>
            Account details, workspace information, chatbot configurations, knowledge data and
            conversation information may be processed or stored through Supabase, depending on the
            feature.
          </p>
        </div>

        <div className="space-y-2">
          <h3 className="text-base font-medium text-[#F8FAFC]">
            4.3 Hosting and Other Service Providers
          </h3>
          <p>
            Our website and platform may use hosting, deployment, security and infrastructure
            providers, including Netlify.
          </p>
          <p>
            We may engage additional providers where necessary to operate the service. We aim to
            share only information reasonably required for the relevant service.
          </p>
          <p>Third-party providers operate under their own applicable privacy and security terms.</p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">
          5. Customer Chatbots and Visitor Data
        </h2>
        <p>Businesses using DEVANS IQ may publish chatbots on their own websites.</p>
        <p>In these situations:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            The business deploying the chatbot determines the chatbot&apos;s purpose and the
            information it requests from visitors.
          </li>
          <li>
            The business is responsible for providing appropriate privacy notices to its visitors
            and obtaining any required permissions.
          </li>
          <li>
            DEVANS IQ processes chatbot information to provide the platform and its technical
            functionality.
          </li>
          <li>
            DEVANS IQ may separately process account, security and operational information for its
            own legitimate service purposes.
          </li>
          <li>
            Depending on the circumstances and applicable law, the business customer may act as the
            Data Fiduciary or equivalent controller for visitor information, while DEVANS IQ may act
            as its Data Processor or equivalent service provider.
          </li>
        </ul>
        <p>
          The actual legal roles depend on the purposes and means of processing, not merely on the
          labels used in this Policy.
        </p>
        <p>
          Businesses must not use DEVANS IQ to collect information unlawfully or mislead visitors
          about how their information is used.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">
          6. Sharing and Disclosure of Information
        </h2>
        <p>We do not sell personal information to third parties.</p>
        <p>We may share information in the following circumstances:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong className="text-[#F8FAFC]">Service providers:</strong> With infrastructure and
            technology providers needed to operate DEVANS IQ.
          </li>
          <li>
            <strong className="text-[#F8FAFC]">Workspace access:</strong> With authorised workspace
            owners, administrators and members according to their permissions.
          </li>
          <li>
            <strong className="text-[#F8FAFC]">Legal requirements:</strong> Where disclosure is
            required by applicable law, a valid legal process or a competent authority.
          </li>
          <li>
            <strong className="text-[#F8FAFC]">Security and protection:</strong> Where reasonably
            necessary to investigate abuse, fraud, security incidents or violations of our Terms.
          </li>
          <li>
            <strong className="text-[#F8FAFC]">Business changes:</strong> In connection with a
            lawful business transfer, restructuring or succession, subject to appropriate
            safeguards.
          </li>
        </ul>
        <p>
          We do not authorise service providers to use customer information for unrelated purposes
          merely because they process it on our behalf.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">7. Data Retention and Deletion</h2>
        <p>
          We retain information only for as long as reasonably necessary for the purposes described
          in this Policy, including providing the service, maintaining security, resolving disputes
          and meeting legal obligations.
        </p>
        <p>
          When an account is deleted, associated account information, uploaded knowledge and
          conversation data are intended to be deleted or made inaccessible through the platform,
          subject to:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Backup and disaster-recovery retention cycles.</li>
          <li>Technical limitations and secure deletion processes.</li>
          <li>Legal, regulatory and accounting requirements.</li>
          <li>Information that must be retained to resolve disputes or enforce agreements.</li>
        </ul>
        <p>
          Deletion from active systems may not immediately remove information from all backup
          copies.
        </p>
        <p>
          If you need assistance with account or data deletion, contact{' '}
          <a href="mailto:paldevansh847@gmail.com" className="text-[#22D3EE] hover:underline">
            paldevansh847@gmail.com
          </a>
          .
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">8. Data Security</h2>
        <p>
          We use reasonable technical and organisational safeguards designed to protect information
          against unauthorised access, alteration, disclosure, loss and misuse.
        </p>
        <p>
          These safeguards may include access controls, authentication, database permissions,
          infrastructure security and other protective measures.
        </p>
        <p>
          However, no online service, storage system or transmission method can be guaranteed to be
          completely secure. Users should protect their login credentials and avoid sharing
          sensitive information through chatbots unless necessary and appropriately protected.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">
          9. Your Privacy Rights and Choices
        </h2>
        <p>Subject to applicable law, you may have rights to:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Request information about personal data being processed.</li>
          <li>Request correction of inaccurate or incomplete information.</li>
          <li>Request deletion of personal information where legally available.</li>
          <li>Withdraw consent where processing relies on consent.</li>
          <li>Raise a grievance about the handling of your information.</li>
          <li>Exercise other rights available under applicable data protection laws.</li>
        </ul>
        <p>
          To submit a privacy request, email{' '}
          <a href="mailto:paldevansh847@gmail.com" className="text-[#22D3EE] hover:underline">
            paldevansh847@gmail.com
          </a>{' '}
          with the subject line &ldquo;Privacy Request&rdquo;.
        </p>
        <p>
          We may need to verify your identity or authority before responding. We will handle
          requests in accordance with applicable legal requirements.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">
          10. Cookies and Similar Technologies
        </h2>
        <p>
          DEVANS IQ may use essential cookies, session technologies and browser storage to support
          authentication, security, preferences and core platform functionality.
        </p>
        <p>
          We do not currently use third-party analytics services for website analytics.
        </p>
        <p>
          If our cookie practices change, this Policy and our Cookie Policy may be updated
          accordingly. Please refer to the separate{' '}
          <Link to="/cookie-policy" className="text-[#22D3EE] hover:underline">
            DEVANS IQ Cookie Policy
          </Link>{' '}
          for further information.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">11. International Data Processing</h2>
        <p>
          Some service providers may process or store information on infrastructure located outside
          India.
        </p>
        <p>
          Where information is processed internationally, we aim to use appropriate contractual,
          technical and organisational safeguards and comply with applicable Indian data protection
          requirements.
        </p>
        <p>
          The availability and location of particular infrastructure may depend on the services and
          configurations used.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">12. Third-Party Websites</h2>
        <p>
          DEVANS IQ may contain links to third-party websites, services or documentation.
        </p>
        <p>
          We do not control the privacy practices of third-party websites. Visiting them is subject
          to their respective privacy policies and terms.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">13. Children&apos;s Privacy</h2>
        <p>
          DEVANS IQ is designed primarily for business, professional and general platform use.
        </p>
        <p>
          Our services are not intentionally designed to collect personal information from children
          in violation of applicable law. Users must not knowingly use DEVANS IQ to collect
          children&apos;s personal information unlawfully.
        </p>
        <p>
          If you believe a child has submitted personal information inappropriately, contact us so
          that we can review the matter.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">
          14. Changes to This Privacy Policy
        </h2>
        <p>
          We may update this Privacy Policy to reflect changes in our services, technology, business
          operations or applicable law.
        </p>
        <p>
          The revised version will be published on our website with an updated &ldquo;Last
          Updated&rdquo; date. Where legally required, we will provide additional notice or seek
          consent.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">
          15. Contact and Grievance Information
        </h2>
        <p>For privacy questions, data requests or grievances, contact:</p>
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
          <p className="mt-2 text-[#94A3B8]">
            Please include sufficient information for us to understand and respond to your request.
          </p>
        </div>
      </section>
    </PublicLegalLayout>
  )
}
