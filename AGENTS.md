# AGENTS.md — Workspace Engineering Rules

## 1. Project Goal & Stack

Build a production-minded, full-stack e-commerce platform (public storefront, customer account, cart/checkout, and admin operations) without hardcoding an unapproved store niche, brand copy, currency, or payment provider.

- **Framework:** Next.js App Router, React, TypeScript (`strict: true`)
- **Styling & UI:** Tailwind CSS, shadcn/ui primitives, Lucide icons
- **Backend & Data:** Supabase (PostgreSQL, Auth, Storage, Row-Level Security) via `@supabase/ssr`
- **Validation & State:** Zod (server-side validation), React Hook Form (complex forms only), Zustand (client UI state only — never duplicate server data)
- **Testing:** Vitest (unit/integration), SQL RLS tests (`supabase/tests/rls.test.sql`), Playwright (E2E)
- **Deployment Target:** Cloudflare (verify OpenNext vs. `vinext` against exact Next.js features before committing)

## 2. Architecture Boundaries & Canonical Paths

- **Route Groups (`src/app/`):**
  - `(store)` — Public storefront, catalog, PDP, cart, wishlist, checkout, policies.
  - `(auth)` — Sign in, register, password recovery, email verification, auth callback.
  - `(account)` — Authenticated customer profile, addresses, orders, security.
  - `(admin)` — Protected admin operations (products, categories, inventory, orders, customers, coupons, analytics).
  - `api/` — Health check (`/api/health`) and signed webhooks (`/api/webhooks/*`).
- **Feature Modules (`src/features/<domain>/`):** Canonical home for domain actions, queries, schemas, types, client stores, and domain components. Cross-domain schemas (e.g., `address.ts`) live in `src/schemas/`.
- **Data Access Layer (DAL):** Route all DB reads/writes through centralized server-side DAL functions returning minimal DTOs.
- **Permissions:** Static role/permission definitions in `src/config/permissions.ts`; server-side enforcement helpers in `src/lib/security/permissions.ts`.

## 3. Rendering & State Rules

- **Server Components by Default:** Pages and layouts in `src/app/` must be React Server Components.
- **Client Islands Only:** Use `'use client'` only at leaf interactive components (forms, galleries, filters, drawers) or Zustand UI state.
- **Complete UI States:** Every async or protected view must handle loading, empty, error, success, and unauthorized states.
- **No Unnecessary Dependencies:** Do not add TanStack Query or extra libraries unless a concrete need cannot be met by RSC + Server Actions.

## 4. Security & Data Integrity

- **Server-Only Secrets:** Never expose `SUPABASE_SERVICE_ROLE_KEY`, payment secrets, webhook secrets, or tokens in client code or `NEXT_PUBLIC_*` env vars. Mark privileged modules with `import "server-only"`.
- **Defense-in-Depth Auth:** Never rely on `middleware.ts` alone. Verify session (`supabase.auth.getUser()`) and role/ownership in every Server Action, Route Handler, and DAL call, backed by default-deny PostgreSQL RLS.
- **Server-Authoritative Commerce:** Always recalculate prices, discounts, shipping, and tax on the server from database records. Use atomic transactions/RPCs for stock reservation and order creation. Confirm payments only via signed, idempotent webhooks.
- **No Shortcuts:** Never disable TypeScript, ESLint, RLS, TLS, or tests to make a build pass.

## 5. Design, Accessibility & SEO

- **Semantic Tokens:** Use CSS variables from `src/styles/globals.css` (no hardcoded brand hexes in components).
- **Accessibility:** Target WCAG 2.2 AA — semantic landmarks, keyboard navigation, visible focus rings, `aria-live` feedback, and `prefers-reduced-motion` support.
- **Responsive:** Verify mobile, tablet, and desktop layouts with zero horizontal overflow.
- **SEO:** Export `metadata`/`generateMetadata`, canonicals, Open Graph, JSON-LD, `sitemap.ts`, and `robots.ts` for `(store)` routes; `noindex` private/admin/checkout routes.

## 6. Workflow, Testing & Documentation

- **Small Batches & Quality Gates:** After each code batch, run formatting, lint, typecheck, relevant tests, and production build; report actual output.
- **No Broad Rewrites:** Preserve scaffold structure; explain any structural change.
- **Migrations as Truth:** All DB schema/RLS changes live in `supabase/migrations/`. Every PostgreSQL function must carry its own `REVOKE ALL ON FUNCTION ... FROM PUBLIC;`. Ask before destructive actions, prod deploys, DNS changes, or paid services.
- **Status Tracking:** Keep `PROJECT_STATUS.md` and `docs/decisions/architecture-decisions.md` updated after every milestone.
- **No Mock Data in Production:** Label fixtures/seeds clearly as development-only.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
