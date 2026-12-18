# DEVANS IQ — Database Architecture

> **Status:** Phase 0 Revised (Pending Approval)  
> **Engine:** Supabase PostgreSQL + `pgvector` + Row Level Security (RLS)

---

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    profiles ||--o{ workspace_members : "belongs to"
    workspaces ||--o{ workspace_members : "has"
    workspaces ||--o{ chatbots : "owns"
    workspaces ||--o| subscriptions : "has"
    workspaces ||--o{ audit_logs : "records"

    chatbots ||--|| chatbot_settings : "configures"
    chatbots ||--o{ chatbot_domains : "allows"
    chatbots ||--o{ knowledge_sources : "trains on"
    chatbots ||--o{ conversations : "handles"
    chatbots ||--o{ chatbot_usage : "tracks"
    chatbots ||--o{ widget_events : "logs"

    knowledge_sources ||--o{ knowledge_chunks : "splits into"
    knowledge_sources ||--o{ ingestion_jobs : "processed by"

    conversations ||--o{ messages : "contains"
```

---

## 2. Tenant Integrity & Composite Foreign Keys

To guarantee that a child record's `workspace_id` can **never** conflict with its parent record's `workspace_id`, parent tenant tables expose unique `(id, workspace_id)` constraints, and child tables reference them via **composite foreign keys**:

- `chatbots`: `UNIQUE (id, workspace_id)`
- `knowledge_sources`: `UNIQUE (id, workspace_id)`
- `conversations`: `UNIQUE (id, workspace_id)`

All child tables (`chatbot_settings`, `chatbot_domains`, `knowledge_sources`, `knowledge_chunks`, `ingestion_jobs`, `conversations`, `messages`, `chatbot_usage`, `widget_events`) enforce `FOREIGN KEY (parent_id, workspace_id) REFERENCES parent(id, workspace_id) ON DELETE CASCADE`. This makes cross-workspace orphaned or mismatched references impossible at the database engine level.

---

## 3. Embedding Dimension Strategy

- **Deferred Lock-In (Phase 4):** We will **not** hardcode an arbitrary `vector(1536)` column before selecting the `EmbeddingProvider`. The `knowledge_chunks` table and its `pgvector` column dimension (`vector(N)`) will be created in **Phase 4** once the final embedding model is approved.
- **Future Dimension Migration Strategy:** If the embedding model changes post-launch to one with a different dimension `M`:
  1. Add a new nullable `embedding_v2 vector(M)` column (or shadow table `knowledge_chunks_v2`).
  2. Enqueue background re-embedding jobs for all `indexed` `knowledge_sources`.
  3. Build the HNSW index on `embedding_v2` (`CREATE INDEX CONCURRENTLY`).
  4. Atomically swap column/table references in the retrieval function, then drop the old column/index.

---

## 4. Table Specifications & Indexing

### 4.1 Identity & Multi-Tenancy
1. **`profiles`**
   - `id` (uuid, PK, FK → `auth.users.id` ON DELETE CASCADE), `full_name` (text), `avatar_url` (text), `created_at` (timestamptz), `updated_at` (timestamptz).

2. **`workspaces`**
   - `id` (uuid, PK), `name` (text, not null), `slug` (text, unique), `owner_id` (uuid, FK → `profiles.id`), `created_at`, `updated_at`.
   - **Indexes:** `(owner_id)`.

3. **`workspace_members`**
   - `id` (uuid, PK), `workspace_id` (uuid, FK → `workspaces.id` ON DELETE CASCADE), `user_id` (uuid, FK → `profiles.id` ON DELETE CASCADE), `role` (enum `workspace_role`: `'owner'`, `'admin'`, `'member'`), `created_at`.
   - **Constraints & Indexes:** `UNIQUE (workspace_id, user_id)`, index on `(user_id, workspace_id)`.

### 4.2 Chatbots & Configuration
4. **`chatbots`**
   - `id` (uuid, PK), `workspace_id` (uuid, FK → `workspaces.id` ON DELETE CASCADE), `public_id` (text, unique, not null), `name` (text, not null), `description` (text), `status` (enum: `'draft'`, `'published'`, `'archived'`), `published_at` (timestamptz), `created_at`, `updated_at`.
   - **Constraints & Indexes:** `UNIQUE (id, workspace_id)`, index `(workspace_id, status, updated_at DESC)`, unique index `(public_id)`.

5. **`chatbot_settings`**
   - `id` (uuid, PK), `chatbot_id` (uuid, unique, not null), `workspace_id` (uuid, not null), `draft_config` (jsonb, not null), `published_config` (jsonb), `updated_at`.
   - **FK:** `(chatbot_id, workspace_id) REFERENCES chatbots(id, workspace_id) ON DELETE CASCADE`.

6. **`chatbot_domains`**
   - `id` (uuid, PK), `chatbot_id` (uuid, not null), `workspace_id` (uuid, not null), `domain` (text, not null), `created_at`.
   - **FK:** `(chatbot_id, workspace_id) REFERENCES chatbots(id, workspace_id) ON DELETE CASCADE`.
   - **Indexes:** `UNIQUE (chatbot_id, domain)`.

### 4.3 Knowledge Base & RAG (`pgvector` — Created/Finalized in Phase 4)
7. **`knowledge_sources`**
   - `id` (uuid, PK), `chatbot_id` (uuid, not null), `workspace_id` (uuid, not null), `source_type` (enum: `'url'`, `'pdf'`, `'docx'`, `'txt'`, `'md'`, `'csv'`, `'text'`, `'qa'`), `title` (text), `source_url` (text), `storage_path` (text), `content_hash` (text), `status` (enum: `'pending'`, `'processing'`, `'indexed'`, `'failed'`), `error_message` (text), `metadata` (jsonb), `created_at`, `updated_at`.
   - **FK:** `(chatbot_id, workspace_id) REFERENCES chatbots(id, workspace_id) ON DELETE CASCADE`.
   - **Constraints & Indexes:** `UNIQUE (id, workspace_id)`, index `(chatbot_id, status)`, index `(chatbot_id, content_hash)` for duplicate detection.

8. **`knowledge_chunks`**
   - `id` (uuid, PK), `source_id` (uuid, not null), `chatbot_id` (uuid, not null), `workspace_id` (uuid, not null), `content` (text, not null), `token_count` (int), `embedding` (`vector(N)` — `N` locked in Phase 4), `metadata` (jsonb), `created_at`.
   - **FK:** `(source_id, workspace_id) REFERENCES knowledge_sources(id, workspace_id) ON DELETE CASCADE`, `(chatbot_id, workspace_id) REFERENCES chatbots(id, workspace_id) ON DELETE CASCADE`.
   - **Indexes:** HNSW index on `embedding` (`vector_cosine_ops`, `m = 16, ef_construction = 64`), B-tree index `(chatbot_id, source_id)`.

9. **`ingestion_jobs`**
   - `id` (uuid, PK), `source_id` (uuid, not null), `workspace_id` (uuid, not null), `status` (enum: `'queued'`, `'running'`, `'completed'`, `'failed'`), `attempts` (int, default 0), `max_attempts` (int, default 3), `next_run_at` (timestamptz, default now()), `locked_until` (timestamptz), `last_error` (text), `started_at`, `completed_at`, `created_at`.
   - **FK:** `(source_id, workspace_id) REFERENCES knowledge_sources(id, workspace_id) ON DELETE CASCADE`.
   - **Indexes:** Partial unique index `(source_id) WHERE status IN ('queued', 'running')` (prevents duplicate active jobs); worker polling index `(status, next_run_at) WHERE status = 'queued'`.

### 4.4 Conversations, Usage & Observability
10. **`conversations`**
    - `id` (uuid, PK), `chatbot_id` (uuid, not null), `workspace_id` (uuid, not null), `visitor_id` (text), `source` (enum: `'widget'`, `'studio_preview'`), `metadata` (jsonb), `created_at`, `updated_at`.
    - **FK:** `(chatbot_id, workspace_id) REFERENCES chatbots(id, workspace_id) ON DELETE CASCADE`.
    - **Constraints & Indexes:** `UNIQUE (id, workspace_id)`, index `(chatbot_id, updated_at DESC)`, index `(workspace_id, created_at DESC)`.

11. **`messages`**
    - `id` (uuid, PK), `conversation_id` (uuid, not null), `workspace_id` (uuid, not null), `role` (enum: `'user'`, `'assistant'`, `'system'`), `content` (text, not null), `tokens_in` (int), `tokens_out` (int), `model` (text), `created_at`.
    - **FK:** `(conversation_id, workspace_id) REFERENCES conversations(id, workspace_id) ON DELETE CASCADE`.
    - **Indexes:** `(conversation_id, created_at ASC)`.

12. **`chatbot_usage`**
    - `id` (uuid, PK), `workspace_id` (uuid, not null), `chatbot_id` (uuid, not null), `period_start` (date, not null), `messages_count` (int, default 0), `tokens_used` (bigint, default 0), `updated_at`.
    - **FK:** `(chatbot_id, workspace_id) REFERENCES chatbots(id, workspace_id) ON DELETE CASCADE`.
    - **Indexes:** `UNIQUE (chatbot_id, period_start)`, `(workspace_id, period_start)`.

13. **`subscriptions`**
    - `id` (uuid, PK), `workspace_id` (uuid, unique, FK → `workspaces.id` ON DELETE CASCADE), `plan_tier` (enum: `'free'`, `'starter'`, `'professional'`, `'business'`, `'enterprise'`), `status` (enum: `'active'`, `'trialing'`, `'past_due'`, `'canceled'`), `limits` (jsonb), `provider` (text), `provider_subscription_id` (text), `current_period_end` (timestamptz), `created_at`, `updated_at`.

14. **`widget_events`**
    - `id` (uuid, PK), `chatbot_id` (uuid, not null), `workspace_id` (uuid, not null), `event_type` (text, not null), `domain` (text), `created_at`.
    - **FK:** `(chatbot_id, workspace_id) REFERENCES chatbots(id, workspace_id) ON DELETE CASCADE`.
    - **Indexes:** `(chatbot_id, created_at DESC)`.

15. **`audit_logs`**
    - `id` (uuid, PK), `workspace_id` (uuid, FK → `workspaces.id` ON DELETE CASCADE), `actor_id` (uuid, FK → `profiles.id` ON DELETE SET NULL), `action` (text, not null), `target_type` (text), `target_id` (uuid), `metadata` (jsonb), `created_at`.
    - **Indexes:** `(workspace_id, created_at DESC)`.

---

## 5. Secure RLS Architecture & Non-Recursive Policies

### 5.1 Helper Functions (`SECURITY DEFINER`)
To prevent recursive RLS evaluation when policies check `workspace_members`, membership helpers use `SECURITY DEFINER` with an explicit `search_path` and restricted execution privileges:

```sql
CREATE OR REPLACE FUNCTION public.is_workspace_member(ws_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = ws_id
      AND wm.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.has_workspace_role(ws_id uuid, allowed_roles public.workspace_role[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = ws_id
      AND wm.user_id = auth.uid()
      AND wm.role = ANY(allowed_roles)
  );
$$;

REVOKE ALL ON FUNCTION public.is_workspace_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_workspace_member(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.has_workspace_role(uuid, public.workspace_role[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_workspace_role(uuid, public.workspace_role[]) TO authenticated;
```

- **Why no recursion:** In Supabase PostgreSQL, `SECURITY DEFINER` functions owned by `postgres` bypass RLS on `workspace_members`, so querying `workspace_members` inside `is_workspace_member` never re-triggers `workspace_members` RLS policies.

### 5.2 Per-Operation RLS Policies
Every tenant table enables RLS (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`) and defines explicit `SELECT`, `INSERT`, `UPDATE`, and `DELETE` policies:
- **`profiles`:** `SELECT`/`UPDATE` where `id = auth.uid()`.
- **`workspaces`:**
  - `SELECT`: `public.is_workspace_member(id)`
  - `INSERT`: `auth.uid() = owner_id`
  - `UPDATE`: `public.has_workspace_role(id, ARRAY['owner', 'admin']::workspace_role[])`
  - `DELETE`: `public.has_workspace_role(id, ARRAY['owner']::workspace_role[])`
- **`workspace_members`:**
  - `SELECT`: `user_id = auth.uid() OR public.is_workspace_member(workspace_id)`
  - `INSERT` / `UPDATE` / `DELETE`: `public.has_workspace_role(workspace_id, ARRAY['owner', 'admin']::workspace_role[])` (plus server-side check preventing non-owners from modifying `owner` role).
- **`chatbots`, `chatbot_settings`, `chatbot_domains`, `knowledge_sources`, `knowledge_chunks`, `conversations`, `messages`:**
  - `SELECT`: `public.is_workspace_member(workspace_id)`
  - `INSERT` / `UPDATE` / `DELETE`: `public.is_workspace_member(workspace_id)` (with `role` restrictions on destructive actions where applicable in Phase 2).
- **`ingestion_jobs`, `chatbot_usage`, `subscriptions`, `audit_logs`:**
  - `SELECT`: `public.is_workspace_member(workspace_id)`
  - `INSERT` / `UPDATE` / `DELETE`: Restricted to `service_role` (server-side workers/webhooks only; no client write policies).

### 5.3 Direct API-Level Cross-Workspace Security Tests
Before completing Phase 2, we will execute automated integration tests against the Supabase API using two distinct user JWTs (`User A` and `User B`):
1. `User A` creates Workspace A and Chatbot A.
2. `User B` attempts `SELECT`, `INSERT`, `UPDATE`, and `DELETE` via Supabase REST/JS client targeting Workspace A's `workspace_id` and Chatbot A's `id` → must return `0` rows / RLS error.
3. `User B` (as `member` in Workspace A) attempts `DELETE` on Workspace A → must be rejected.

---

## 6. Migration Strategy
- Managed via Supabase CLI (`supabase/migrations/<timestamp>_<name>.sql`).
- Forward-only, versioned SQL migrations committed to Git.
- Local development uses `supabase start` and `supabase db reset` to verify clean schema + RLS from scratch.
