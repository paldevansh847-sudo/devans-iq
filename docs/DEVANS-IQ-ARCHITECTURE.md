# DEVANS IQ — System Architecture

> **Status:** Phase 0 Revised (Pending Approval)  
> **Stack:** React + TypeScript + Vite (Vercel) | Supabase (PostgreSQL, Auth, Storage, Edge Functions, pgvector) | Groq API (Server-Side)

---

## 1. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Client Layer"]
        MW["Marketing Website\n(React + R3F 3D Hero)"]
        APP["SaaS Dashboard & Studio\n(React + TS + shadcn/ui)"]
        WDG["Embeddable Widget\n(widget.js + Shadow DOM)"]
    end

    subgraph Edge["Supabase Edge / API Layer"]
        AUTH["Supabase Auth\n(JWT + OAuth-ready)"]
        PUB_API["Public Widget API\n(Config + Streaming Chat)"]
        PRV_API["Private App API\n(Studio, KB, Billing)"]
        WORKER["Async Ingestion Worker\n(Queue + Retry/Lease)"]
    end

    subgraph Data["Supabase Data & Storage"]
        PG["PostgreSQL + RLS\n(Multi-Tenant Data)"]
        VEC["pgvector\n(Knowledge Embeddings)"]
        STR["Supabase Storage\n(Private Buckets)"]
    end

    subgraph External["External AI & Services (Server-Side Only)"]
        GROQ["Groq API\n(Primary Chat LLM)"]
        EMB["Embedding Provider\n(Deferred to Phase 4)"]
        RESEND["Resend\n(Transactional Email)"]
        OBS["PostHog & Sentry\n(Analytics & Errors)"]
    end

    MW --> AUTH
    APP --> AUTH
    APP --> PRV_API
    WDG --> PUB_API

    AUTH --> PG
    PRV_API --> PG
    PRV_API --> STR
    PRV_API --> WORKER

    PUB_API --> PG
    PUB_API --> VEC
    PUB_API --> GROQ

    WORKER --> STR
    WORKER --> EMB
    WORKER --> VEC
    WORKER --> PG

    PRV_API --> RESEND
    APP --> OBS
```

---

## 2. AI Provider Abstraction (Chat vs. Embeddings)
- **Chat Generation (`ChatProvider`):** Provider-independent interface (`complete`, `stream`, `countTokens`). **Groq** is the initial and primary chat inference adapter (`GROQ_API_KEY` stored exclusively in server/Supabase secrets). Future adapters (Gemini, OpenAI, Anthropic) implement the same interface.
- **Embedding Generation (`EmbeddingProvider`):** Strictly separated into an independent interface (`embedText`, `embedBatch`, `dimensions`). **Do not select, purchase, or configure an embedding provider during Phase 1.** The final provider and model will be decided before Phase 4.
- **Explicit Failure Handling:** Never silently switch providers on failure. Timeouts and upstream errors return explicit, user-safe errors or the chatbot's configured fallback message.

---

## 3. Background Ingestion Worker Architecture (Phase 4)

Long-running website crawling and document parsing **must never** run inside synchronous frontend HTTP requests. Supabase Edge Functions have strict wall-clock and CPU burst limits; therefore, ingestion uses a **queued job pattern**:

### 3.1 Queue & Worker Design
- **Queue Backing:** `ingestion_jobs` table (or Supabase Queues / `pgmq`) polled using `SELECT ... FOR UPDATE SKIP LOCKED` with a lease timestamp (`locked_until`).
- **Execution:** Triggered via Supabase Edge Function (for bounded single-file/single-page jobs within Edge limits) or a dedicated lightweight worker process for multi-page website crawls. Large crawls fan out into bounded per-page/per-batch jobs so no single invocation exceeds execution limits.

### 3.2 Reliability Controls
- **Idempotency & Duplicate Prevention:**
  - `knowledge_sources.content_hash` detects identical re-uploads.
  - Partial unique index on `ingestion_jobs(source_id) WHERE status IN ('queued', 'running')` prevents duplicate concurrent jobs for the same source.
  - Chunk updates run inside a single DB transaction (`DELETE` existing chunks for `source_id` → `INSERT` new chunks).
- **Timeouts & Leases:**
  - Each HTTP fetch has a strict 10s timeout, max 3 redirects, max response size limit, and SSRF IP validation (blocking loopback, link-local `169.254.0.0/16`, and RFC1918 private ranges).
  - Jobs claim a lease (`locked_until = now() + interval '3 minutes'`). If a worker crashes, expired leases are reclaimed by the next poll.
- **Retries & Failed-Job Recovery:**
  - Transient failures increment `attempts` and schedule `next_run_at` with exponential backoff up to `max_attempts = 3`.
  - Permanent failures (e.g., SSRF block, corrupt PDF, or exhausted retries) mark `ingestion_jobs.status = 'failed'` and `knowledge_sources.status = 'failed'` with a clear `error_message`. Users can trigger a manual retry from the Studio UI, which resets `attempts = 0` and re-queues the job.

---

## 4. Embeddable Widget & Public API Security (Phase 6)

- **Snippet Contract:** `<script src="https://YOUR-DOMAIN/widget.js" data-chatbot-id="PUBLIC_CHATBOT_ID" defer></script>`
- **CSS Isolation:** Mounted inside a **Shadow DOM** root.
- **Origin & Referer Clarification:** `Origin` and `Referer` headers are **not authentication** (they can be spoofed by non-browser clients like `curl`). They are used solely as a **browser-enforced domain allowlist** check against `chatbot_domains`.
- **Missing Origin / Referer Handling:** Public widget endpoints **reject requests missing both `Origin` and `Referer` with `403 Forbidden`** by default, preventing trivial direct API scraping from scripts.
- **Rate Limiting & Abuse Controls:**
  - IP-based and `chatbot_id`-level sliding-window rate limits enforced server-side before any DB vector search or Groq call.
  - Strict request-size limits: max JSON body `16 KB`, max user message length `2,000` characters, max conversation history window passed to LLM.
  - Workspace monthly message/token limits (`subscriptions` + `chatbot_usage`) enforced **server-side** before inference.

---

## 5. External Services & Credentials (Phased)
| Service | Purpose | Env Variable(s) | Phase |
|---|---|---|---|
| **Supabase** | DB, Auth, Storage, Edge Functions | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Phase 1 |
| **Embedding Provider** | Vector embeddings (TBD before Phase 4) | `EMBEDDING_API_KEY`, `EMBEDDING_MODEL` | Phase 4 |
| **Groq** | Primary Chat LLM inference | `GROQ_API_KEY` | Phase 5 |
| **Resend** | Transactional emails (approval required) | `RESEND_API_KEY` | Phase 7 |
| **PostHog / Sentry** | Analytics & error monitoring | `VITE_POSTHOG_KEY`, `VITE_SENTRY_DSN` | Phase 7–8 |
| **Stripe / Razorpay** | Subscription billing (approval required) | `STRIPE_SECRET_KEY` / `RAZORPAY_KEY_SECRET` | Phase 7+ |
