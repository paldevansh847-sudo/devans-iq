import { SeoArticleLayout } from '@/components/marketing/SeoArticleLayout'
import { usePageMeta } from '@/lib/seo'

export function EcommerceChatbotPage() {
  usePageMeta({
    title: 'AI Customer Support Chatbot for E-Commerce Stores | DEVANS IQ',
    description:
      'Automate shipping, refund policy, sizing, and catalog answers on your online store with grounded source citations and predictable INR pricing.',
    canonicalPath: '/use-cases/ecommerce-chatbot',
  })

  return (
    <SeoArticleLayout
      category="E-Commerce Use Case"
      title="AI Support Chatbot for E-Commerce & D2C Storefronts"
      subtitle="Answer customer questions about returns, delivery timelines, GST invoicing, and product care automatically using your own policy PDFs and help pages."
      readTime="3 min read"
    >
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-white">
          Stop Losing Carts to Unanswered Policy Questions
        </h2>
        <p>
          Shoppers frequently abandon checkout over simple questions—return windows, COD eligibility, exchange steps, or warranty terms. Generic scripted bots frustrate buyers, while unconstrained LLMs risk inventing discounts or policy promises.
        </p>
        <p>
          DEVANS IQ pairs Groq streaming with grounded vector retrieval so answers are drawn directly from your uploaded <code>return-policy.pdf</code>, CSV product specs, or store help URLs—with clickable source citations inside the chat window.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-white">
          Built-In Guardrails for Store Owners
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-[#CBD5E1]">
          <li>
            <strong>Configured fallback response:</strong> When a question has no matching knowledge chunk, the bot responds with your exact fallback rule (such as sharing your support email or WhatsApp desk) instead of guessing.
          </li>
          <li>
            <strong>Draft snapshot safety:</strong> Update seasonal sale instructions or holiday shipping cutoffs in Studio Preview and publish only when verified.
          </li>
          <li>
            <strong>Predictable INR plans:</strong> Start free (₹0), move to Starter (₹499/month for 2,500 messages), or scale to Pro (₹1,999/month) and Business (₹5,999/month).
          </li>
        </ul>
      </section>
    </SeoArticleLayout>
  )
}
