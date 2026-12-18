# DEVANS IQ — Development Roadmap & Acceptance Criteria

> **Status:** Phase 0 Revised (Pending Approval)  
> **Rule:** Build incrementally. Each phase ends with a completion report and requires explicit user approval before starting the next phase.

---

## Phase Overview

| Phase | Name | Primary Focus |
|---|---|---|
| **Phase 0** | Planning & Documentation | PRD, Architecture, Database, Design System, Roadmap (Current) |
| **Phase 1** | Project Foundation | Vite + React + TS + Tailwind + shadcn/ui, Supabase CLI & local/hosted setup, Auth, minimum secure default-workspace + chatbot CRUD with RLS, Marketing foundation |
| **Phase 2** | Multi-Tenant Infrastructure | Full workspace management (create/switch/rename/delete), member invitations, role-based permissions (`owner`/`admin`/`member`), onboarding, direct API cross-workspace security tests |
| **Phase 3** | Chatbot Studio | Behaviour, Appearance, Avatars, Themes, Live Preview (Draft vs. Published) |
| **Phase 4** | Knowledge Engine | Embedding provider selection, file uploads, URL crawling (SSRF-safe), queued worker, chunking, `pgvector` RAG |
| **Phase 5** | AI Engine | Groq integration, streaming SSE, model config, usage tracking, `ChatProvider` abstraction |
| **Phase 6** | Widget & Deployment | Embeddable Shadow DOM widget, publishing, domain allowlist, rate limiting, external site testing |
| **Phase 7** | Business Features | Analytics, Billing/Subscriptions architecture, Resend emails, Audit logs |
| **Phase 8** | Production Preparation | 3D marketing hero, performance optimization, security/E2E testing, SEO, Vercel deploy |

---

## Detailed Phase Plan & Acceptance Criteria

### Phase 1 — Project Foundation
**Scope:**
- Initialize Vite + React + TypeScript + Tailwind CSS + `shadcn/ui` + Lucide + Framer Motion + React Router.
- Configure design system tokens (`#080D18`, `#111827`, `#7C5CFC`, `#22D3EE`, Inter/Geist).
- **Supabase Setup & Workflow:**
  - Document and configure Supabase CLI (`supabase init`), local development (`supabase start`), and migration workflow (`supabase migration new`, `supabase db reset`, `supabase db push`).
  - Provide `.env.example` and `.env.local` templates (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) with instructions for connecting either local Supabase, an existing hosted Supabase project, or a new free-tier project (no paid services created).
- **Minimum Secure Default-Workspace Foundation (No Temporary Insecure CRUD):**
  - Initial SQL migration creating `profiles`, `workspaces`, `workspace_members`, and `chatbots` with composite FKs, `is_workspace_member()` (`SECURITY DEFINER`, `SET search_path = pg_catalog, public`), and full RLS enabled from day one.
  - Database trigger/function automatically creates a `profile` and a default `workspace` + `owner` membership on user signup.
- Build Marketing Website foundation (Navbar, Hero, Features, How it Works, Pricing placeholder, FAQ, Footer).
- Implement Authentication (Sign up, Login, Logout, Email verification, Forgot/Reset password, Protected routes).
- Create Dashboard shell (8-module sidebar, realistic empty states) and My Chatbots listing/creation/editing/deletion scoped to the user's workspace via RLS.
- *Note:* Do not select, purchase, or configure an embedding provider in Phase 1.

**Acceptance Criteria:**
- [ ] `npm run build` and TypeScript type-check pass with zero errors.
- [ ] `supabase db reset` (or migration push) applies cleanly with RLS enabled on all tables.
- [ ] User can register, verify email, log in, log out, and reset password via real Supabase Auth.
- [ ] Unauthenticated users cannot access `/dashboard/*` routes.
- [ ] Authenticated users automatically receive a default workspace and can create/list/delete chatbots protected by RLS.
- [ ] Zero secrets or `service_role` keys in frontend bundle.

---

### Phase 2 — Multi-Tenant Infrastructure
**Scope:**
- Full workspace management: create additional workspaces, workspace switcher in top bar, rename/delete workspace.
- Team membership & invitations: `workspace_members` management UI and server-side role enforcement (`owner`, `admin`, `member`).
- Guided onboarding flow for new users.
- Direct API-level cross-workspace security test suite (verifying User B cannot read/write/delete User A's workspace or chatbots via Supabase REST/JWT).

**Acceptance Criteria:**
- [ ] Users can create and switch between multiple workspaces.
- [ ] Role-based permissions enforced server-side (`member` cannot delete workspace or manage members; `admin` cannot remove `owner`).
- [ ] Direct API cross-workspace security tests pass 100%.

---

### Phase 3 — Chatbot Studio
**Scope:**
- Studio tabs: Overview, Train (UI shell), Behaviour, Appearance, Preview, Deploy (UI shell).
- `chatbot_settings` table with `draft_config` vs. `published_config` separation.
- Prebuilt themes, color/font/position/size/avatar customization, live interactive preview.

**Acceptance Criteria:**
- [ ] Appearance and behaviour changes reflect immediately in Live Preview.
- [ ] Unpublished changes do not affect `published_config`.

---

### Phase 4 — Knowledge Engine
**Scope:**
- Finalize `EmbeddingProvider` selection and lock `vector(N)` dimension in `knowledge_chunks` migration.
- File upload to private Supabase Storage (PDF, DOCX, TXT, MD, CSV) with MIME & size validation.
- Website URL ingestion with SSRF protection (private/link-local IP blocking, redirect validation, page/size limits).
- Queued background worker (`ingestion_jobs` with `FOR UPDATE SKIP LOCKED`, leases, retries, idempotency, and dead-letter recovery) respecting Edge Function limits.
- Chunking, embedding generation, and `pgvector` similarity search.

**Acceptance Criteria:**
- [ ] Uploading a valid PDF/TXT/URL indexes chunks into `knowledge_chunks` with embeddings.
- [ ] SSRF test URLs (`127.0.0.1`, `169.254.169.254`, RFC1918) are blocked.
- [ ] Failed jobs persist clear errors, respect `max_attempts`, and support manual retry.

---

### Phase 5 — AI Engine
**Scope:**
- Provider-independent `ChatProvider` interface (separate from `EmbeddingProvider`).
- Groq server-side adapter with streaming SSE responses.
- RAG context injection from `knowledge_chunks` into system prompt.
- Token & message usage recording in `chatbot_usage` and `messages` with server-side limit checks.

**Acceptance Criteria:**
- [ ] Studio Preview streams real Groq responses grounded in indexed knowledge.
- [ ] `GROQ_API_KEY` is never exposed to the browser.
- [ ] Usage limits are checked server-side before inference.

---

### Phase 6 — Widget & Deployment
**Scope:**
- Standalone, lightweight `widget.js` using Shadow DOM for CSS isolation.
- Public widget config & chat endpoints enforcing server-side `chatbot_domains` allowlist (rejecting missing `Origin`/`Referer`), IP + chatbot rate limiting, and request-size limits.
- Publish/Unpublish workflow and copyable `<script>` embed snippet.

**Acceptance Criteria:**
- [ ] Embedding `<script>` on a separate test HTML page renders the floating launcher and streams chat responses.
- [ ] Requests without `Origin`/`Referer` or from non-allowlisted domains are rejected with `403`.
- [ ] Rate limits throttle abusive request bursts.

---

### Phase 7 — Business Features
**Scope:**
- Dashboard Analytics (conversations, messages, `widget_events`).
- Configurable plan limits (`subscriptions` table) enforced server-side.
- Email notification templates & Resend integration (disabled/sandboxed until approved).
- Audit logs viewer in Settings.

**Acceptance Criteria:**
- [ ] Analytics reflect real conversation/message counts.
- [ ] Plan limits block excess chatbots/messages/sources server-side.

---

### Phase 8 — Production Preparation
**Scope:**
- Selective 3D hero experience (Three.js / React Three Fiber) on marketing site.
- Performance optimization, bundle splitting, Lighthouse audit.
- Security testing (RLS, SSRF, XSS, rate limits) & E2E tests.
- SEO metadata, `sitemap.xml`, `robots.txt`, Open Graph images, Vercel deployment.

**Acceptance Criteria:**
- [ ] All E2E & security checks pass.
- [ ] Production environment variables configured on Vercel & Supabase.
