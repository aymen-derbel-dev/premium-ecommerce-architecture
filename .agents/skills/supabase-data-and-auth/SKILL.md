---
name: supabase-data-and-auth
description: Implement Supabase PostgreSQL schemas, RLS policies, Storage rules, @supabase/ssr authentication, and centralized DAL queries. Use when writing migrations, auth flows, or database queries.
---

# Supabase Data & Auth

## When to Use

- Authoring SQL migrations in `supabase/migrations/`, RLS policies, or Storage policies.
- Implementing `@supabase/ssr` browser/server/middleware clients, auth flows, or DAL queries.

## Workflow

1. **Migrations as Source of Truth:** Put all schema, index, RPC, and RLS changes in numbered `supabase/migrations/*.sql` files. Never make untracked dashboard edits.
2. **Default-Deny RLS:** Enable RLS on every exposed table. Public users read only published catalog data; customers read/write only rows owned by `auth.uid()`; admin access requires a server-verified role.
3. **Use `@supabase/ssr`:** Create separate `client.ts`, `server.ts`, `middleware.ts`, and `admin.ts` (`server-only`) helpers. Never use deprecated `@supabase/auth-helpers-*`.
4. **Centralize in DAL + DTOs:** Wrap queries in DAL functions that verify auth/authZ first and return minimal DTOs.
5. **Generate Types:** Regenerate `src/types/database.types.ts` after every schema change.

## Do / Don't

- **Do** test RLS policies with `supabase/tests/rls.test.sql` using distinct anon, customer, and admin contexts.
- **Do** validate Storage bucket MIME types and file sizes.
- **Don't** allow users to self-assign roles via profile updates or client metadata (`user_metadata`).
- **Don't** use the service-role client (`admin.ts`) in user-facing reads where RLS should apply.

## Official Documentation

- Supabase SSR with Next.js: https://supabase.com/docs/guides/auth/server-side/nextjs
- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
