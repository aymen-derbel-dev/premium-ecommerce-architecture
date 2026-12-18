# Authentication & Authorization Architecture

**Last Updated:** 2026-12-18  
**Status:** Implemented in Application Code (Prompt 10C) — **Database Migrations Unapplied**

---

## 1. Defense-in-Depth Layers

1. **Request Proxy (`proxy.ts` -> `src/lib/supabase/middleware.ts`):**
   - Refreshes Supabase SSR session cookies via `supabase.auth.getClaims()`.
   - Performs coarse unauthenticated redirects from `/account*` and `/admin*` to `/login?next=<path>`.
2. **Server Components, Server Actions & Route Handlers (`src/lib/security/permissions.ts`):**
   - Never relies on `proxy.ts` alone.
   - `getAuthenticatedUser()` calls `supabase.auth.getUser()` on the server.
   - `checkIsAdmin()` / `assertAdminAccess()` calls `public.is_admin()` RPC (backed by `public.user_roles`, never `user_metadata` or `app_metadata`), failing closed on error.
   - Customer DAL queries (`src/features/auth/queries.ts`, `src/features/orders/queries.ts`) scope all reads/writes to `user.id` from `getUser()`, and validate UUID identifiers before querying PostgreSQL.
   - Future `/admin/*/page.tsx` routes and admin Server Actions/Route Handlers must call `assertAdminAccess()` / `checkIsAdmin()` independently rather than relying solely on `admin/layout.tsx`.
3. **PostgreSQL Row-Level Security (`20261216190013_rls_policies.sql`):**
   - Default-deny RLS on all 17 tables (`profiles`, `user_roles`, `addresses`, `orders`, `order_items`, `shipments`, etc.).
   - `user_roles` has zero client `INSERT`/`UPDATE`/`DELETE` grants or policies.

## 2. Safe Redirect Handling (`src/lib/security/redirect.ts`)

- `sanitizeRedirectPath()` allows only single-slash relative paths (`^/` excluding `//`, `/\`, backslashes, and control characters), preventing open-redirect vulnerabilities in `/login` and `/auth/callback`.

## 3. First Administrator Bootstrap Requirement (Unresolved Setup Step)

- There is intentionally **no** public admin registration page or self-service role assignment.
- Once migrations are applied to `ecommerce-dev`, the first administrator must be provisioned manually via Supabase Auth + SQL Editor (as `postgres`):
  1. Create or register the user in Supabase Auth.
  2. Insert `(user_id, 'admin')` into `public.user_roles` using the Supabase Dashboard SQL Editor.
