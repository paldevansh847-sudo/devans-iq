import { PublicLegalLayout } from '@/components/PublicLegalLayout'
import { usePageMeta } from '@/lib/seo'

export function CookiePolicyPage() {
  usePageMeta({
    title: 'Cookie Policy — DEVANS IQ',
    description:
      'Cookie Policy explaining how DEVANS IQ uses essential cookies and browser storage to support authentication, security, preferences, and embedded widgets.',
    canonicalPath: '/cookie-policy',
  })

  return (
    <PublicLegalLayout
      title="DEVANS IQ — Cookie Policy"
      subtitle="How DEVANS IQ uses cookies and similar browser storage technologies across our platform and embeddable widgets."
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
        <h2 className="text-lg font-semibold text-[#F8FAFC]">1. Introduction</h2>
        <p>
          This Cookie Policy explains how DEVANS IQ (&ldquo;we&rdquo;, &ldquo;our&rdquo; or
          &ldquo;us&rdquo;) uses cookies and similar technologies when you visit or use our website
          and platform.
        </p>
        <p>DEVANS IQ is operated by Devansh Pal, a sole proprietor based in India.</p>
        <p>
          We use cookies and similar technologies where necessary to support the functionality,
          security and performance of our services.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">2. What Are Cookies?</h2>
        <p>Cookies are small text files that websites may store on your browser or device.</p>
        <p>They can help websites:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Remember login sessions.</li>
          <li>Maintain user preferences.</li>
          <li>Support authentication.</li>
          <li>Improve security.</li>
          <li>Remember certain settings.</li>
          <li>Maintain website functionality.</li>
        </ul>
        <p>
          Similar technologies include local storage, session storage and other browser-based
          mechanisms that can store or access information on your device.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">3. How DEVANS IQ Uses Cookies</h2>
        <p>DEVANS IQ may use cookies and similar technologies for the following purposes.</p>

        <div className="space-y-2">
          <h3 className="text-base font-medium text-[#F8FAFC]">
            3.1 Essential and Strictly Necessary Technologies
          </h3>
          <p>These technologies support core platform functionality, including:</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>User authentication.</li>
            <li>Maintaining login sessions.</li>
            <li>Account security.</li>
            <li>Session management.</li>
            <li>Access control.</li>
            <li>Essential website and dashboard functionality.</li>
          </ul>
          <p>
            Without these technologies, certain features of DEVANS IQ may not function correctly.
          </p>
        </div>

        <div className="space-y-2">
          <h3 className="text-base font-medium text-[#F8FAFC]">3.2 Functional Technologies</h3>
          <p>
            We may use browser storage or similar technologies to remember certain preferences and
            settings, such as:
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Interface preferences.</li>
            <li>Previously selected settings.</li>
            <li>Workspace-related interface preferences.</li>
            <li>Other functionality required to provide a consistent experience.</li>
          </ul>
        </div>

        <div className="space-y-2">
          <h3 className="text-base font-medium text-[#F8FAFC]">3.3 Security Technologies</h3>
          <p>We may use technical mechanisms to help:</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Detect suspicious activity.</li>
            <li>Protect accounts.</li>
            <li>Prevent unauthorised access.</li>
            <li>Maintain the integrity of the Platform.</li>
            <li>Investigate technical and security issues.</li>
          </ul>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">
          4. Analytics and Advertising Cookies
        </h2>
        <p>
          DEVANS IQ does not currently use third-party analytics services for website analytics.
        </p>
        <p>
          We do not currently use advertising cookies to track users for targeted advertising.
        </p>
        <p>
          If we introduce analytics, advertising or other non-essential tracking technologies in the
          future, we will update this Policy and implement any consent or notice mechanisms required
          by applicable law before using them.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">5. Third-Party Services</h2>
        <p>DEVANS IQ uses third-party infrastructure and technology providers, which may include:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong className="text-[#F8FAFC]">Supabase:</strong> Authentication, database, storage
            and backend functionality.
          </li>
          <li>
            <strong className="text-[#F8FAFC]">Groq:</strong> AI inference and response generation.
          </li>
          <li>
            <strong className="text-[#F8FAFC]">Netlify:</strong> Website hosting and deployment.
          </li>
        </ul>
        <p>
          These providers may use their own technical mechanisms as part of delivering their
          services.
        </p>
        <p>
          The cookies or technologies used by a third-party provider may depend on its configuration
          and the particular service being accessed.
        </p>
        <p>
          Please refer to the respective providers&apos; privacy and cookie documentation for details
          about their practices.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">6. Cookies on Embedded Chatbots</h2>
        <p>Customers may publish DEVANS IQ chatbot widgets on their own websites.</p>
        <p>
          Depending on the widget configuration and technical implementation, the chatbot may use
          browser storage or similar technologies to support functionality such as:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Maintaining a conversation session.</li>
          <li>Remembering temporary interaction state.</li>
          <li>Supporting the chatbot interface.</li>
          <li>Maintaining security and service functionality.</li>
        </ul>
        <p>
          Businesses that embed DEVANS IQ chatbots are responsible for reviewing the technologies
          used on their websites and providing appropriate notices to their visitors.
        </p>
        <p>The customer website&apos;s own cookie and privacy policies may also apply.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">7. Managing Cookies</h2>
        <p>You can manage or delete cookies through your browser settings.</p>
        <p>Most modern browsers allow you to:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>View stored cookies.</li>
          <li>Delete existing cookies.</li>
          <li>Block cookies from particular websites.</li>
          <li>Block all cookies.</li>
          <li>Configure cookie permissions.</li>
        </ul>
        <p>
          Please note that blocking essential cookies or storage technologies may prevent you from
          logging in or using certain DEVANS IQ features.
        </p>
        <p>
          Where consent is legally required for non-essential technologies, we will provide an
          appropriate choice mechanism.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">8. Data Collected Through Cookies</h2>
        <p>
          Depending on the technology and configuration, cookies and similar technologies may
          process technical information such as:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Session identifiers.</li>
          <li>Authentication-related information.</li>
          <li>Security-related information.</li>
          <li>Browser and device information.</li>
          <li>User preferences.</li>
          <li>Technical timestamps.</li>
        </ul>
        <p>
          We do not intend to use essential cookies to collect information unrelated to providing
          and securing the service.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">9. Retention</h2>
        <p>Cookies may remain on your device for different periods.</p>
        <p>Session cookies generally expire when the browser session ends.</p>
        <p>
          Persistent cookies remain until their specified expiry or until they are deleted.
        </p>
        <p>
          Browser storage may remain until cleared by the browser, user or application.
        </p>
        <p>Actual retention depends on the specific technology and its configuration.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">10. Changes to This Cookie Policy</h2>
        <p>
          We may update this Cookie Policy when our technology, platform features or legal
          obligations change.
        </p>
        <p>
          Any updated version will be published on our website with a revised &ldquo;Last
          Updated&rdquo; date.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">11. Contact Information</h2>
        <p>
          For questions about this Cookie Policy or our use of cookies and similar technologies,
          contact:
        </p>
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
