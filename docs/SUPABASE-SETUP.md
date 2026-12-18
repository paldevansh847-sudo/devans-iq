# Supabase Setup Guide — DEVANS IQ (Phase 1)

DEVANS IQ uses **Supabase** for PostgreSQL, Authentication, and Row Level Security (RLS). You can run Supabase locally via Docker or connect a free-tier hosted Supabase project.

---

## Option A: Local Development (Supabase CLI + Docker)

1. Ensure **Docker Desktop** is running.
2. Start the local Supabase stack:
   ```bash
   npx supabase start
   ```
3. Apply migrations cleanly:
   ```bash
   npx supabase db reset
   ```
4. Copy `.env.example` to `.env.local` and paste the `API URL` and `anon key` printed by `npx supabase status`.
5. Start the frontend:
   ```bash
   npm run dev
   ```

---

## Option B: Hosted Supabase Project (Free Tier)

1. Create a free project at [supabase.com](https://supabase.com) (or use an existing project).
2. Link this repository to your project:
   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   ```
3. Push the Phase 1 database migration:
   ```bash
   npx supabase db push
   ```
4. In the Supabase Dashboard → **Project Settings → API**, copy:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon / public key** → `VITE_SUPABASE_ANON_KEY`
5. Paste them into `.env.local` (never commit `.env.local` to Git).
6. In **Authentication → URL Configuration**, add `http://localhost:5173` to **Site URL** and `http://localhost:5173/**` to **Redirect URLs**.

---

## Migration Workflow
Create new schema changes only via forward-only migrations:
```bash
npx supabase migration new <descriptive_name>
```
Then test locally with `npx supabase db reset` before pushing to hosted environments (`npx supabase db push`).
