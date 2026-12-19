import fs from 'node:fs'
import path from 'node:path'

const ORIGIN = 'https://devans-iq.netlify.app'
const distDir = path.resolve(process.cwd(), 'dist')
const baseHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8')

function escapeHtml(str) {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

const ROUTES = [
  {
    route: '/',
    title: 'DEVANS IQ — Intelligence Behind Every Conversation',
    description:
      'Build, train, customize, and deploy production-ready AI chatbots grounded in your business knowledge with zero exposed API keys.',
    h1: 'DEVANS IQ — Intelligence Behind Every Conversation.',
    summary:
      'Multi-tenant B2B AI chatbot SaaS platform powered by Groq streaming, pgvector RAG citations, PostgreSQL RLS isolation, and a 2-line Shadow DOM website embed.',
    links: [
      { href: '/guides/add-ai-chatbot-to-website', label: 'How to Add an AI Chatbot to Your Website' },
      { href: '/use-cases/ecommerce-chatbot', label: 'E-Commerce Support Chatbot' },
      { href: '/use-cases/agency-multi-tenant', label: 'Agency Multi-Tenant Platform' },
      { href: '/signup', label: 'Create Free Workspace' },
    ],
  },
  {
    route: '/guides/add-ai-chatbot-to-website',
    title: 'How to Add an AI Chatbot to Your Website in 2 Lines | DEVANS IQ',
    description:
      'Step-by-step guide to adding a grounded AI support chatbot to HTML, WordPress, Shopify, or React websites using DEVANS IQ with zero exposed API keys.',
    h1: 'How to Add an AI Chatbot to Any Website in Two Lines of Code',
    summary:
      'Embed an isolated Shadow DOM chat widget trained on PDFs, DOCX, CSV, and website URLs without exposing Groq API keys in browser scripts.',
  },
  {
    route: '/use-cases/ecommerce-chatbot',
    title: 'AI Customer Support Chatbot for E-Commerce Stores | DEVANS IQ',
    description:
      'Automate shipping, refund policy, sizing, and catalog answers on your online store with grounded source citations and predictable INR pricing.',
    h1: 'AI Support Chatbot for E-Commerce & D2C Storefronts',
    summary:
      'Answer buyer questions on returns, delivery, and specs from your uploaded PDFs and catalog pages with INR plans starting at ₹0.',
  },
  {
    route: '/use-cases/agency-multi-tenant',
    title: 'Multi-Tenant AI Chatbot Platform for Digital Agencies | DEVANS IQ',
    description:
      'Manage multiple client chatbots in isolated workspaces with RBAC team roles, per-domain allowlisting, and custom widget branding on Pro and Business plans.',
    h1: 'Multi-Tenant AI Chatbot Control Plane for Agencies',
    summary:
      'Strict PostgreSQL Row Level Security workspace isolation, role-based invitations, domain allowlists, and custom branding.',
  },
  {
    route: '/signup',
    title: 'Create Account — DEVANS IQ Control Plane',
    description:
      'Create your DEVANS IQ workspace to train, customize, and deploy AI chatbots on your website.',
    h1: 'Create your DEVANS IQ account',
    summary: 'Start free on DEVANS IQ to build, train, and embed AI chatbots.',
  },
  {
    route: '/login',
    title: 'Sign In — DEVANS IQ Control Plane',
    description:
      'Sign in to your DEVANS IQ workspace to manage chatbots, knowledge bases, and deployment widgets.',
    h1: 'Sign in to your DEVANS IQ workspace',
    summary: 'Access your multi-tenant AI chatbot studio, knowledge base, and analytics.',
  },
  {
    route: '/privacy',
    title: 'Privacy Policy — DEVANS IQ',
    description: 'Privacy Policy describing workspace, knowledge-base, and chatbot conversation handling on DEVANS IQ.',
    h1: 'Privacy Policy (Draft)',
    summary: 'Information collected, server-side AI processing, Supabase storage, and user rights.',
  },
  {
    route: '/terms',
    title: 'Terms of Service — DEVANS IQ',
    description: 'Terms of Service governing access to the DEVANS IQ multi-tenant AI chatbot SaaS platform.',
    h1: 'Terms of Service (Draft)',
    summary: 'Acceptable use, workspace ownership, quotas, and service terms.',
  },
  {
    route: '/refund-policy',
    title: 'Refund & Cancellation Policy — DEVANS IQ',
    description: 'Subscription cancellation and refund terms for DEVANS IQ workspaces.',
    h1: 'Refund & Cancellation Policy (Draft)',
    summary: 'Subscription cycles, cancellations, and plan changes.',
  },
  {
    route: '/data-retention',
    title: 'Data Retention Policy — DEVANS IQ',
    description: 'Data retention and deletion practices for DEVANS IQ workspaces, knowledge sources, and logs.',
    h1: 'Data Retention Policy (Draft)',
    summary: 'Retention of conversations, indexed chunks, audit logs, and workspace deletion.',
  },
  {
    route: '/accept-invite',
    title: 'Accept Invitation — DEVANS IQ',
    description: 'Accept a workspace invitation on DEVANS IQ.',
    h1: 'Workspace Invitation',
    summary: 'Sign in with your invited email address to accept your workspace invitation.',
    noindex: true,
  },
  {
    route: '/forgot-password',
    title: 'Forgot Password — DEVANS IQ',
    description: 'Request a password reset link for your DEVANS IQ account.',
    h1: 'Forgot Password',
    summary: 'Request a password reset email.',
    noindex: true,
  },
  {
    route: '/reset-password',
    title: 'Reset Password — DEVANS IQ',
    description: 'Set a new password for your DEVANS IQ account.',
    h1: 'Reset Password',
    summary: 'Complete your password reset securely.',
    noindex: true,
  },
]

function buildPageHtml(entry) {
  const canonicalUrl = `${ORIGIN}${entry.route === '/' ? '/' : entry.route}`
  let html = baseHtml
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(entry.title)}</title>`)
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
    `<meta name="description" content="${escapeHtml(entry.description)}" />`,
  )
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
  )
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
  )
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:title" content="${escapeHtml(entry.title)}" />`,
  )
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:description" content="${escapeHtml(entry.description)}" />`,
  )
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:title" content="${escapeHtml(entry.title)}" />`,
  )
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:description" content="${escapeHtml(entry.description)}" />`,
  )
  if (entry.noindex) {
    html = html.replace('</head>', '    <meta name="robots" content="noindex, nofollow" />\n  </head>')
  }

  const linksHtml = entry.links
    ? `<ul>${entry.links.map((l) => `<li><a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a></li>`).join('')}</ul>`
    : `<p><a href="/">DEVANS IQ Home</a> | <a href="/signup">Start Free</a></p>`

  // Pre-hydration semantic shell inside #root (replaced by React on mount; readable by crawlers)
  const fallbackMarkup = `<div id="root"><main style="max-width:760px;margin:48px auto;padding:0 20px;font-family:Inter,sans-serif;color:#F8FAFC"><h1>${escapeHtml(entry.h1)}</h1><p>${escapeHtml(entry.summary)}</p>${linksHtml}</main></div>`
  html = html.replace('<div id="root"></div>', fallbackMarkup)
  return html
}

for (const entry of ROUTES) {
  const html = buildPageHtml(entry)
  if (entry.route === '/') {
    fs.writeFileSync(path.join(distDir, 'index.html'), html)
  } else {
    const outDir = path.join(distDir, entry.route.replace(/^\/+/, ''))
    fs.mkdirSync(outDir, { recursive: true })
    fs.writeFileSync(path.join(outDir, 'index.html'), html)
  }
}

console.log(`Prerendered SEO metadata & semantic HTML for ${ROUTES.length} routes.`)
