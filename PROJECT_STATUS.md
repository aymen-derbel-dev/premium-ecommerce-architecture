# Project Status

**Last Updated:** 2026-12-24  
**Current Phase:** Prompt 10I.2 — Database Source Corrections & Supabase Dev Readiness Complete (**Migrations 01–18 Unapplied to Supabase**)

---

## Completed Work

- **Prompts 1–10C.1:** Audit, skills, MCPs, `AGENTS.md`, design system, Next.js 16.5.1 bootstrap, Supabase `ecommerce-dev` connection, 15 unapplied SQL migrations, `seed.sql`, `rls.test.sql`, Storefront Milestones A–G, Compatibility/Monetary/Coupon Audits, and Authentication & Authorization Hardening.
- **Prompt 10D — Secure Checkout & Order Processing:**
  - Added unapplied migration `supabase/migrations/20261216190016_checkout_rpc.sql` (`place_order`, `cancel_own_order`, `orders.idempotency_key` unique index).
  - Implemented `src/features/checkout/` (`types.ts`, `schemas.ts`, `actions.ts` with `getActiveShippingMethods`, `getCheckoutQuoteAction`, `placeOrderAction`), `src/features/orders/actions.ts` (`cancelOwnOrderAction`), `src/features/orders/components/cancel-order-button.tsx`, and `src/lib/payments/provider.ts` (`unconfiguredPaymentAdapter`).
  - Connected `/checkout`, `/checkout/success`, and `/account/orders/[orderId]` to server-authoritative flows.
  - Added unit tests (`tests/unit/checkout-and-orders.test.ts`) and E2E checkout tests (`tests/e2e/cart-checkout.spec.ts`), and updated `docs/database/rpc-contracts.md` + `ADR-017`.

- **Prompt 10D.1 — Checkout RPC & Order Integrity Security Audit:**
  - Hardened `supabase/migrations/20261216190016_checkout_rpc.sql`: added `orders.idempotency_payload_hash` (SHA-256 canonical payload check rejecting reused keys with different payloads via `idempotency_key_conflict`), strict JSONB item/quantity validation before casting, `1..50` item limit, fail-closed `inventory_items` lookup for `requires_shipping` variants, and active product/variant guard on `order_items` insert.
  - Updated `src/features/checkout/actions.ts` (`mapPlaceOrderError`) and `tests/unit/checkout-and-orders.test.ts` for `idempotency_key_conflict` and `invalid_idempotency_key`.
  - Added static SQL assertions in `supabase/tests/rls.test.sql` (Section 5: `place_order` and `cancel_own_order` security, tampering resistance, idempotency conflict, rollback, and cross-customer denial; `0` SQL assertions executed).
- **Prompt 10E — Admin Dashboard & Management:**
  - Implemented `src/features/admin/` (`types.ts`, `schemas.ts`, `queries.ts`, `actions.ts`, and components `admin-pagination.tsx`, `category-manager.tsx`, `product-form.tsx`, `product-status-toggle.tsx`, `variant-manager.tsx`, `inventory-adjuster.tsx`, `order-status-controls.tsx`, `coupon-manager.tsx`), all gated by server-side `assertAdminAccess()` / `public.is_admin()`.
  - Implemented all admin routes: `/admin`, `/admin/products`, `/admin/products/new`, `/admin/products/[productId]`, `/admin/categories`, `/admin/inventory`, `/admin/orders`, `/admin/orders/[orderId]`, `/admin/coupons`, `/admin/customers`, `/admin/analytics`, `/admin/settings`, plus `loading.tsx` and `error.tsx`.
  - Added `tests/unit/admin.test.ts` and `tests/e2e/admin.spec.ts`, and recorded `ADR-018`.
- **Prompt 10E.1 — Admin Security & Data Integrity Audit:**
  - Hardened `src/features/admin/queries.ts` with `sanitizeSearchTerm()` to strip PostgREST `.or()` control characters/wildcards.
  - Hardened `src/features/admin/schemas.ts` (`optionalIsoDate` rejecting invalid coupon dates without throwing `RangeError`).
  - Hardened `src/features/admin/actions.ts` (`mapAdminDbError()` for SQL constraint/RPC errors, `.select("id").maybeSingle()` + `.is("deleted_at", null)` checks on updates/deletes).
  - Expanded `tests/unit/admin.test.ts` (7 tests covering RBAC, validation, PostgREST `.or()` sanitization, and DB/RPC error mapping).
- **Prompt 10E.2 — Admin Unauthorized Rendering & Error Handling:**
  - Added per-request `React.cache` on `getAuthenticatedUser()` and `checkIsAdmin()`, plus `requireAdminPageAccess()` in `src/lib/security/permissions.ts`.
  - Guarded all 12 `(admin)/admin/**/page.tsx` Server Components with `requireAdminPageAccess(...)` so concurrent RSC rendering redirects cleanly on unauthenticated requests and returns `null` for non-admins (letting `AdminLayout` render Access Denied) without child-page `UNAUTHORIZED` console errors or unnecessary DB queries, while preserving `assertAdminAccess()` in every DAL query and Server Action.
  - Added `tests/unit/admin-page-access.test.ts` (3 regression tests).
- **Prompt 10F — Database Readiness & Migration Validation Plan:**
  - Audited all 16 unapplied migrations, `seed.sql`, `rls.test.sql`, `supabase/config.toml`, `src/types/database.types.ts`, `.env.example`, `src/lib/env.ts`, and all app queries/mutations/RPCs.
  - Created `docs/database/pre-deployment-readiness.md` with verdict **READY WITH BLOCKERS** (B1: business/currency/coupon-restoration decisions; B2: unapplied migrations & unexecuted `rls.test.sql`; B3: empty `src/types/database.types.ts`; B4: manual first-admin `user_roles` provisioning).
- **Prompt 10G — Business Model Alignment & WhatsApp-First Architecture:**
  - Created unapplied migration `supabase/migrations/20261216190017_whatsapp_first_alignment.sql` (international E.164 phone constraints, `store_settings` table + RLS, extended `audit_logs` actions, and explicit `p_restore_coupon` flag in `cancel_order`).
  - Hid public prices across `ProductCard`, `ProductPurchasePanel`, `CartItemRow`, `CartSummary`, `WishlistView`, `buildProductWhatsAppUrl()`, and `buildProductJsonLd()`, while keeping internal TND pricing in `/admin/products*`.
  - Replaced primary PDP purchase CTA with **Contact us on WhatsApp** backed by configurable `store_settings` / `NEXT_PUBLIC_WHATSAPP_NUMBER` (`src/lib/store-settings.ts`, `src/lib/whatsapp.ts`).
  - Added `/admin/inquiries` (`InquiryManager`), WhatsApp settings on `/admin/settings` (`StoreSettingsForm`), and explicit coupon-restoration toggle on `/admin/orders/[orderId]` (`OrderStatusControls`).
  - Updated unit tests, E2E tests, `supabase/tests/rls.test.sql` (Section 6), `rpc-contracts.md`, `pre-deployment-readiness.md`, and recorded `ADR-019`.
- **Prompt 10G.1 — WhatsApp-First Security & Consistency Audit:**
  - Restricted column-level `SELECT` on `public.products` and `public.product_variants` in `20261216190017_whatsapp_first_alignment.sql` to exclude internal price columns (`base_price_minor`, `price_minor`, `currency_code`) from `anon` and `authenticated`, and added admin-only views `admin_product_pricing` and `admin_variant_pricing` + `audit_store_settings_change()` trigger.
  - Updated `src/features/products/queries.ts`, `src/features/products/components/product-sort.tsx`, `src/features/checkout/actions.ts`, and `src/features/admin/queries.ts` so public/customer queries never select or sort by internal prices while admin queries read from the admin pricing views.
  - Wired `getPublicStoreSettings()` into `/cart` -> `CartView` -> `CartSummary` so the cart WhatsApp button uses the admin-configured WhatsApp number.
  - Added column-privacy SQL assertions in `supabase/tests/rls.test.sql`.
- **Prompt 10H — UI/UX Redesign, Visual Identity & GSAP Implementation:**
  - Established Warm Mediterranean Atelier design system in `src/styles/globals.css` (`#FAF8F5` alabaster, `#1C1917` espresso, `#B4532A` terracotta, `#166534` botanical WhatsApp emerald, soft shadows, `.atelier-grid-bg`) and loaded `Cormorant Garamond`, `Plus Jakarta Sans`, and `JetBrains Mono` in `src/app/layout.tsx`.
  - Installed `gsap` and added `GsapHero` and `GsapReveal` (`ScrollTrigger`, `gsap.context()` cleanup, `prefers-reduced-motion` support) plus GSAP frame transitions in `ProductGallery`.
  - Redesigned `Header`, `Footer`, `Button`, `Card`, Homepage, `ProductCard`, `ProductGrid`, `ProductGallery`, `ProductPurchasePanel`, `CartSummary`, `AboutPage`, and `ContactPage`.
  - Recorded `ADR-020`.

- **Prompt 10H.1 / 10H.2 — Visual Quality Audit, Verification Blockers & Browser Inspection:**
  - Fixed React 19 ESLint errors (3) and strict TypeScript errors (13) in `src/components/BlurText.tsx` (tracked and committed in `7ee967e`) with minimal, targeted edits while preserving its public API and animation behavior (no ESLint disables, no TS suppressions, no deletions).
  - Completed Mediterranean Atelier redesign across remaining Auth (`login-form`, `register-form`, `forgot-password-form`, `reset-password-form`, `/verify-email`), Customer Account (`/account`, `/account/profile`, `/account/addresses`, `/account/orders`, `/account/security`), Storefront/Policy routes (`/categories/[slug]`, `/shop/[slug]`, `/cart`, `/wishlist`, `/checkout`, `/checkout/success`, `/checkout/cancelled`, `/policies/privacy`, `/policies/terms`), and Admin shell + all 9 management views (`/admin`, `/admin/products`, `/admin/categories`, `/admin/inventory`, `/admin/orders`, `/admin/inquiries`, `/admin/coupons`, `/admin/customers`, `/admin/analytics`, `/admin/settings`), including active-route highlighting in `AdminNav` (`src/components/layout/admin-header.tsx`).
  - Visually inspected real headless Chromium screenshots across Desktop (`1440px`), Tablet (`768px`), and Mobile (`390px`), caught and fixed 7 rendered defects (collapsed mobile PDP `Add to cart` button fixed to `44px`, snappy `GsapReveal` preventing stranded hidden cards, singular `1 product` cart label, `lining-nums` for display figures + `P01`–`P04` card monograms, PDP `Details` heading scale, `Confirmed on WhatsApp` estimate wording on unauthenticated `/checkout`, and crisp `font-sans` footer labels).
  - Preserved all existing work, WhatsApp-first business rules, internal TND currency, international phone support, and zero DB/auth/RPC changes. Unapplied `supabase/migrations/20261216190018_admin_create_order_rpc.sql` (TASK 05/05B) remains untouched.

- **Prompt 10I.2 — Database Audit Corrections & Supabase Development Readiness:**
  - Fixed `audit_store_settings_change()` in `supabase/migrations/20261216190017_whatsapp_first_alignment.sql` to use deterministic singleton `entity_id` (`00000000-0000-0000-0000-000000000001`), skip no-op updates, and detect/record `whatsapp_number_changed`, `whatsapp_enabled_changed`, and `default_currency_changed`.
  - Expanded `supabase/tests/rls.test.sql` with: (1) `trg_store_settings_audit` insert/update assertions, (2) full 3-role price-privacy assertions covering `products.base_price_minor`, `product_variants.price_minor`, `admin_product_pricing`, and `admin_variant_pricing`, and (3) Section 7 testing `public.admin_create_order(...)` (Migration 18) auth boundaries, guest & registered orders, manual pricing, atomic inquiry conversion, deferred stock/coupon commit, input validation, and rollback safety. (**0 SQL assertions executed** — awaiting runtime DB.)
  - Documented remaining `place_order()` / `cancel_own_order()` dependencies and `shipping_methods.price_minor` exposure; verified `.env.local` targets hosted Supabase (`tzcx***sm.supabase.co`) with `sb_publishable_` key and no service-role key; noted `supabase` CLI & `psql` are not installed globally while Docker `29.5.2` is installed.

## Commands Run (Prompt 10H.2)

- `npm run check` (Prettier `format:check`, ESLint, `tsc --noEmit`, Vitest `9/9` files / `49/49` tests) — **PASS (exit 0)**.
- `npm run build` (`next build`, Turbopack, `34/34` static pages) — **PASS (exit 0)**.
- `npx playwright test --workers=1 --reporter=list` (`chromium` + `mobile-chrome`: `14/14` passed) — **PASS (exit 0)**.
- Browser screenshot inspection at `1440px`, `768px`, and `390px`, including `prefers-reduced-motion: reduce` verification — **PASS** (`overflow=false`, `hidden=0`, `errors=0`).

## Commands Run (Prompt 10I.2)

- Static SQL balance checks (`supabase/migrations/20261216190017_whatsapp_first_alignment.sql`, `supabase/tests/rls.test.sql`) — **PASS**.
- `npm run check` (Prettier `format:check`, ESLint, `tsc --noEmit`, Vitest `9/9` files / `49/49` tests) — **PASS (exit 0)**.
- **Confirmed:** Zero SQL assertions or database operations were executed.

## Known Remaining Items Before Phase B

- Authenticated `/account/*` and `/admin/*` views were visually audited at source level and redirect-verified in Playwright (live authenticated rendering requires applied Supabase migrations and test accounts).
- Real product photography, brand SVG logo/icons, and Open Graph image (`1200×630`) are still missing from `public/`.
- Migrations `01`–`18` (including `20261216190018_admin_create_order_rpc.sql`), `seed.sql`, and `rls.test.sql` remain unapplied to Supabase; `src/types/database.types.ts` awaits generation after apply.

## Next Step

- Proceed to Phase B (admin order-creation Server Action + `/admin/orders/new` UI calling `public.admin_create_order(...)`) when approved, and apply migrations `01`–`18` + `seed.sql` + `rls.test.sql` to `ecommerce-dev` when ready.
