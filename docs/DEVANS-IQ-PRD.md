# DEVANS IQ — Product Requirements Document (PRD)

> **Status:** Phase 0 Draft (Pending Approval)  
> **Product:** DEVANS IQ — *"Intelligence Behind Every Conversation."*  
> **Category:** B2B SaaS — AI Chatbot Creation, Training & Deployment Platform

---

## 1. Executive Summary & Problem Statement

### 1.1 Problem Statement
Businesses across industries need a reliable, 24/7 way to answer customer questions, surface accurate product/service information, and automate repetitive support inquiries. Traditional customer support requires dedicated staff, scales linearly with headcount cost, and struggles with off-hours coverage. Off-the-shelf generic chatbots either require engineering resources to integrate or hallucinate answers because they are not grounded in business-specific knowledge.

### 1.2 Proposed Solution
**DEVANS IQ** is a self-service B2B SaaS platform that enables businesses, startups, agencies, and enterprises to create, train, customize, test, and deploy intelligent AI chatbots without writing code.

A customer can:
1. Register and verify their account.
2. Create an isolated workspace.
3. Create and manage multiple independent chatbots.
4. Train each chatbot using website URLs, documents (PDF, DOCX, TXT, MD, CSV), plain text, and Q&A pairs.
5. Configure AI behaviour, system instructions, tone, language, and fallback rules.
6. Customize the widget appearance, branding, and avatar.
7. Test the chatbot in a live interactive preview before publishing.
8. Publish the chatbot and copy a lightweight JavaScript embed snippet.
9. Install the widget on any external website with domain restrictions.
10. Monitor conversations, message volume, and usage analytics.

---

## 2. Target Audience & User Personas

| Persona | Profile | Core Pain Points | Goals with DEVANS IQ |
|---|---|---|---|
| **Small Business Owner** | Local service business, clinic, or consultancy (1–20 staff) | Misses leads after hours; answers the same FAQ calls/emails daily | 24/7 automated FAQ & lead capture in <15 minutes with zero coding |
| **E-Commerce Store Owner** | Online D2C brand (Shopify/WooCommerce/custom) | High cart abandonment; repetitive shipping, return, and sizing questions | Instant order/policy answers trained on store pages & catalog docs |
| **Digital Marketing Agency** | Manages 5–50 client websites | Clients ask for AI chat; building custom bots per client is expensive | Multi-chatbot management from one dashboard; fast client deployment |
| **Startup Founder** | Early-stage SaaS or tech product | Lean team; docs/onboarding questions distract engineers | Self-serve docs-trained assistant embedded in app & marketing site |
| **Customer Support Manager** | Mid-size support team (10–100+ agents) | High ticket volume for Tier-1 repetitive queries | Deflect Tier-1 tickets via RAG-grounded answers; review chat logs |
| **Enterprise Administrator** | Larger organization with strict security needs | Data isolation, domain control, auditability, predictable usage | Strict workspace isolation, RLS, domain allowlists, usage tracking |

---

## 3. User Journeys

### 3.1 Core Happy Path (New Customer)
1. **Registration:** User signs up with email & password (or Google OAuth when enabled) → receives verification email.
2. **Email Verification:** User clicks verification link → session established.
3. **Onboarding & Workspace Creation:** User creates their first workspace (name, optional industry/size).
4. **Dashboard:** User lands on Overview showing empty-state guidance and "Create Chatbot" CTA.
5. **Chatbot Creation:** User creates a chatbot (name, description).
6. **Knowledge Training:** User adds website URLs, uploads PDFs/DOCX/TXT, or enters Q&A pairs → sees real-time ingestion status (`Pending` → `Processing` → `Indexed`).
7. **Behaviour & Appearance:** User configures system prompt, tone, welcome message, colors, position, and avatar.
8. **Live Testing:** User tests the chatbot in Studio Preview (unpublished draft state).
9. **Publishing:** User clicks Publish → configures allowed domains → copies `<script>` embed snippet.
10. **Website Deployment:** User pastes snippet into their website `<head>` or `<body>` → widget loads and answers visitors.
11. **Analytics:** User monitors conversations, messages, and usage in Dashboard.

### 3.2 Returning User Journey
1. User logs in → redirected to last active workspace Dashboard.
2. Reviews recent conversations, checks usage against plan limits, updates knowledge sources, or creates additional chatbots.

### 3.3 Edge Cases & Error Journeys
- **Failed Registration:** Invalid email, weak password, or already-registered email → clear inline validation/auth error; no fake success.
- **Failed Knowledge Ingestion:** Unreachable URL, SSRF-blocked URL, unsupported MIME type, oversized file, or empty text → source marked `Failed` with actionable error message and retry/remove options.
- **Chatbot Publishing Errors:** Missing required configuration or domain validation error → publishing blocked with specific field-level feedback; draft remains intact.
- **Usage Limit Reached:** Server rejects new message/source creation with `429` / `403` limit error → dashboard displays clear upgrade prompt; widget shows graceful fallback message to end-users.
- **Subscription Upgrade:** User selects higher tier → redirected to payment checkout (later phase) → webhook updates `subscriptions` table → limits unlocked server-side.
- **Account Deletion:** User initiates account/workspace deletion → confirmation step → cascading deletion/anonymization per data retention policy.

---

## 4. Feature Prioritization Matrix

### 4.1 MVP — Must Have (Phases 1–7)
| Category | Feature | Notes |
|---|---|---|
| **Auth & Tenancy** | Email/password auth, email verification, password reset, session persistence | Supabase Auth; Google OAuth-ready |
| **Auth & Tenancy** | Multi-tenant workspaces, roles (`owner`, `admin`, `member`), RLS | Strict server-side isolation |
| **Chatbots** | Create, edit, duplicate, delete, search, filter, publish/unpublish | Independent config & KB per bot |
| **Chatbot Studio** | Overview, Train, Behaviour, Appearance, Live Preview, Deploy tabs | Draft vs. Published state separation |
| **Knowledge Base** | Website URL ingestion, PDF/DOCX/TXT/MD/CSV upload, plain text, Q&A pairs | Async background processing + status |
| **RAG & AI** | Chunking, independent embedding interface, `pgvector` similarity search | Groq primary chat provider + streaming |
| **Widget** | Lightweight `<script>` embed, Shadow DOM isolation, floating launcher | Domain allowlist + rate limiting |
| **Observability** | Conversation history, message logs, basic analytics, usage tracking | Realistic empty states |
| **Security** | Server-side API validation, SSRF protection, audit logs, rate limits | Zero exposed secrets |

### 4.2 V2 — Nice to Have (Post-MVP)
- Multiple AI providers (Google Gemini, OpenAI, Anthropic) selectable per chatbot.
- Team collaboration (invites, granular permissions, comments).
- Advanced analytics (CSAT, resolution rate, topic clustering).
- Human handoff / live agent escalation.
- Agency management (client sub-accounts, white-label).
- Custom chatbot domains & advanced branding removal.
- Webhook / Zapier / CRM integrations.

### 4.3 Initially Out of Scope
- Native Android & iOS mobile apps.
- Voice calling / telephony.
- WhatsApp / SMS automation.
- Public chatbot marketplace.
- Complex autonomous multi-step agents.
- Self-hosted enterprise on-premise deployment.

---

## 5. Success Metrics (KPIs)
- **Activation:** % of registered users who create a workspace, index ≥1 knowledge source, and publish 1 chatbot within 24 hours.
- **Engagement:** Weekly active workspaces; average messages per published chatbot.
- **Reliability:** Knowledge ingestion success rate (>95% for valid sources); widget p95 response latency; zero cross-tenant data leaks.
- **Conversion:** Free-to-paid subscription conversion rate (once billing is active).
