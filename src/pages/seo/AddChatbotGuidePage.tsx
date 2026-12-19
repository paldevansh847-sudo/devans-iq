import { SeoArticleLayout } from '@/components/marketing/SeoArticleLayout'
import { usePageMeta } from '@/lib/seo'

export function AddChatbotGuidePage() {
  usePageMeta({
    title: 'How to Add an AI Chatbot to Your Website in 2 Lines | DEVANS IQ',
    description:
      'Step-by-step guide to adding a grounded AI support chatbot to HTML, WordPress, Shopify, or React websites using DEVANS IQ with zero exposed API keys.',
    canonicalPath: '/guides/add-ai-chatbot-to-website',
  })

  return (
    <SeoArticleLayout
      category="Deployment Guide"
      title="How to Add an AI Chatbot to Any Website in Two Lines of Code"
      subtitle="Train an AI assistant on your PDFs, website URLs, and Q&A pairs, then embed an isolated Shadow DOM chat widget without exposing Groq or database credentials."
      readTime="4 min read"
    >
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-white">
          1. Why You Should Never Put AI API Keys in Website JavaScript
        </h2>
        <p>
          Any script embedded in a public webpage is visible in browser developer tools. Placing a Groq or OpenAI key inside frontend code lets anyone extract your key and exhaust your quota.
        </p>
        <p>
          DEVANS IQ solves this with a server-side proxy: your <code>&lt;script&gt;</code> tag only carries a non-secret <code>data-chatbot-id</code>. Every visitor message flows through domain allowlist validation, IP and chatbot rate limits, PostgreSQL monthly quota enforcement, and pgvector RAG retrieval before reaching Groq on the server.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-white">
          2. Copy Your Two-Line Embed Snippet
        </h2>
        <p>
          Inside <strong>Chatbot Studio → Deploy</strong>, add your live domain (for example <code>yourdomain.com</code>), click <strong>Publish</strong>, and paste this snippet right before the closing <code>&lt;/body&gt;</code> tag:
        </p>
        <pre className="overflow-x-auto rounded-xl border border-white/10 bg-[#0B101B] p-4 font-mono text-xs text-[#22D3EE]">
{`<script
  src="https://devans-iq.netlify.app/widget.js"
  data-chatbot-id="YOUR_PUBLIC_CHATBOT_ID"
  defer>
</script>`}
        </pre>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-white">
          3. Platform-Specific Installation Notes
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-[#CBD5E1]">
          <li>
            <strong>WordPress:</strong> Paste the snippet in your footer template or a header/footer script plugin and allowlist your WordPress hostname.
          </li>
          <li>
            <strong>Shopify:</strong> Open <em>Online Store → Themes → Edit code → theme.liquid</em> and paste before <code>&lt;/body&gt;</code>.
          </li>
          <li>
            <strong>React, Vite, or Next.js:</strong> Include the script in your root HTML document or append it cleanly in a client effect—DEVANS IQ renders inside an isolated Shadow DOM so Tailwind or theme CSS never collides.
          </li>
        </ul>
      </section>
    </SeoArticleLayout>
  )
}
