# Supabase Development Setup & Connectivity Verification

**Project Name:** `ecommerce-dev`  
**Project Ref:** `tzcxzpttfcpvnymqgdsm`  
**Status:** Connected & Verified (Setup Only — **No SQL, migrations, tables, or RLS policies applied**)

---

## 1. Environment Variables (`.env.local` vs. `.env.example`)

- **`.env.local` (Git-ignored):** Configured with `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_WHATSAPP_NUMBER=21650556294`.
- **`.env.example` (Committed):** Contains variable names and safe placeholders only (`NEXT_PUBLIC_SUPABASE_URL=`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=`, `SUPABASE_SERVICE_ROLE_KEY=`, `NEXT_PUBLIC_WHATSAPP_NUMBER=21650556294`).
- **Validation (`src/lib/env.ts`):** `getPublicEnv()`, `getServerEnv()`, and `getSupabasePublicConfig()` validate formats via Zod without non-null assertions or client-side secret exposure.

## 2. Canonical `@supabase/ssr` Client Helpers

- **`src/lib/supabase/client.ts`:** Browser client via `createBrowserClient`.
- **`src/lib/supabase/server.ts`:** Server Component / Server Action / Route Handler client via `createServerClient` (`import "server-only"`, async `cookies()` with `getAll` / `setAll`).
- **`src/lib/supabase/middleware.ts` & `proxy.ts`:** Refreshes Supabase Auth session cookies and validates JWT claims via `supabase.auth.getClaims()` using Next.js 16's `proxy.ts` convention.

## 3. Initial Supabase Security Configuration Awareness

The `ecommerce-dev` project was provisioned with:

- **Data API enabled**
- **Automatic RLS enabled for new tables**
- **Automatic API access grants** enabled initially for new tables

Before creating tables in Prompt 8 / Migration phase:

- Review and tighten default schema/table grants so `anon` and `authenticated` only access explicitly intended tables, views, and RPCs.
- Apply default-deny RLS policies per `docs/database/security-and-rls.md`.
- Configure Auth **Site URL** (`http://localhost:3000`) and **Redirect URLs** (`http://localhost:3000/auth/callback`) in the Supabase Dashboard before implementing authentication screens.
