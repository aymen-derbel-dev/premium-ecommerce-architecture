# Architecture Decisions Log (ADR)

This log records key architectural decisions, trade-offs, and open questions as the project progresses.

---

## ADR-001: Preserve Existing Scaffold Structure & Resolve Duplications Explicitly

- **Status:** Proposed (Audit Phase)
- **Context:** The initial workspace contains 193 empty (0-byte) files organized into `src/app/` route groups (`(store)`, `(auth)`, `(account)`, `(admin)`), `src/features/`, `src/lib/`, `src/components/`, `supabase/`, and `tests/`. A few placeholder paths overlap (`src/stores/` vs `src/features/*/store.ts`; `src/schemas/` vs `src/features/*/schemas.ts`; `src/config/permissions.ts` vs `src/features/auth/permissions.ts` vs `src/lib/security/permissions.ts`).
- **Decision:** Preserve the overall scaffold layout without wholesale rewrites. During Milestone 2 (Bootstrap) and Milestone 4 (Auth/DAL), establish a single canonical home for each concern and document it in `AGENTS.md`:
  - Feature-specific schemas and client stores live in `src/features/<domain>/`.
  - Cross-domain schemas (e.g., `address.ts`) live in `src/schemas/`.
  - Static permission definitions live in `src/config/permissions.ts`; server-side enforcement helpers live in `src/lib/security/permissions.ts`.
- **Consequences:** Avoids duplicated state/validation logic while keeping the original scaffold recognizable.

## ADR-002: Server Components by Default & Centralized Data Access Layer (DAL)

- **Status:** Accepted (Stack Baseline)
- **Context:** E-commerce storefronts require strong SEO, fast initial loads, and strict data isolation between public catalog data, customer records, and admin operations.
- **Decision:** Use React Server Components by default for pages and layouts. Route all database reads/writes through a centralized DAL that performs server-side authorization checks and returns minimal DTOs. Restrict `'use client'` to interactive islands and Zustand UI state.
- **Consequences:** Minimizes client JS bundle size and prevents accidental exposure of sensitive columns or business logic.

## ADR-003: Defense-in-Depth Authorization (No Middleware-Only Auth)

- **Status:** Accepted (Security Baseline)
- **Context:** Relying solely on `middleware.ts` for route protection is fragile and insufficient for Server Actions and direct data access.
- **Decision:** Enforce authorization at three layers: (1) `middleware.ts` for session refresh and coarse redirects, (2) server-side DAL/Server Action/Route Handler permission checks, and (3) default-deny PostgreSQL Row-Level Security (RLS) policies in Supabase.
- **Consequences:** Protects against IDOR, privilege escalation, and unauthenticated mutations even if a route guard is bypassed.

## ADR-004: Server-Authoritative Pricing, Inventory & Payment Webhooks

- **Status:** Accepted (Domain Baseline)
- **Context:** Client-supplied prices, discounts, tax, or payment statuses can be tampered with.
- **Decision:** Recalculate all line-item prices, coupons, tax, and shipping server-side from database records. Use atomic database transactions/RPCs for stock reservation and order creation. Confirm payment only via cryptographically verified, idempotent webhooks—never via browser redirect URLs.
- **Consequences:** Prevents price manipulation, overselling, and duplicate order/webhook processing.

## ADR-005: Cloudflare Adapter Selection Deferred Until Feature Verification

- **Status:** Open (Researched in Prompt 5; final selection in Prompt 15)
- **Context:** The scaffold includes `open-next.config.ts` and `wrangler.jsonc`, and Cloudflare currently offers both `@opennextjs/cloudflare` (transforms standard `next build` output, production-tested on Next.js 15/16) and `vinext` (Vite-based reimplementation, currently beta with partial `"use cache"` / native-module caveats). Additionally, Next.js 16 introduces `proxy.ts` as the successor to `middleware.ts`.
- **Decision:** Keep deployment adapter dependencies uninstalled during bootstrap. Build on standard Next.js 16 App Router APIs without adapter-specific lock-in, and verify OpenNext vs. `vinext` compatibility in Prompt 15 before configuring production deployment.
- **Consequences:** Prevents building on beta caveats or prematurely locking in runtime assumptions.

## ADR-007: Tailwind CSS v4 Semantic Tokens & Minimal Client Providers

- **Status:** Accepted (Prompt 5)
- **Context:** Tailwind CSS v4 uses `@import "tailwindcss";` and `@theme inline` in `src/styles/globals.css` with `@tailwindcss/postcss`, eliminating legacy `tailwind.config.js` boilerplate. The scaffold also included `query-provider.tsx` for TanStack Query.
- **Decision:** Configure Tailwind CSS v4 with CSS-variable semantic tokens (`--background`, `--foreground`, `--primary`, `--surface`, `--border`, `--ring`, status colors) supporting light and `.dark` themes. Omit `@tanstack/react-query` until a concrete client-side server-state use case arises.
- **Consequences:** Smaller client bundle, cleaner token theming, and strict adherence to RSC-by-default.

## ADR-008: WhatsApp-Based Purchasing & Admin-Confirmed Orders (No Online Payments)

- **Status:** Accepted (Architecture Change)
- **Context:** The store will not process online card payments or integrate a payment gateway. Customers will contact the store owner directly via WhatsApp (`wa.me` links) to confirm availability, negotiate/order, and arrange payment and delivery manually.
- **Decision:** Remove `payments`, `payment_events`, `inventory_reservations`, payment webhooks, and online checkout payment state machines. Provide a pure `wa.me` URL-encoding utility (`NEXT_PUBLIC_WHATSAPP_NUMBER=21650556294`, international digits only, no `+`/spaces/dashes) with a configurable default message template. Clicking WhatsApp does not create an order or reserve stock; `orders` rows are created exclusively by administrators once an order is confirmed. Add a lightweight `inquiries` table for optional inquiry tracking.
- **Consequences:** Eliminates PCI/webhook/payment-reconciliation complexity while keeping catalog, inventory, admin-confirmed orders, and shipments clean and extensible.

## ADR-006: Business & Domain Configuration Finalized for Tunisia / TND Prototype

- **Status:** Accepted (Prompt 8A)
- **Context:** The primary market is Tunisia (`TN`), using **TND** (ISO 4217) with 3 decimal places (`1 TND = 1000 millimes`), tax-inclusive pricing, optional customer accounts, manual shipping/returns, and stateless WhatsApp purchasing (`21650556294`).
- **Decision:** Store monetary values in integer millimes with `currency_code = 'TND'`; remove `orders.tax_minor` (tax-inclusive pricing, no tax engine); support Tunisian address fields (`governorate`, `delegation`, `locality`, `line1`, `line2`, `postal_code`, `phone`, `country_code DEFAULT 'TN'`); keep `inquiries` strictly for submitted contact forms/admin entries (never WhatsApp clicks); keep brand name, logo, niche, photography, and policy copy configurable.
- **Consequences:** Eliminates tax-engine and multi-currency bloat while preserving extensibility for future digital products and international addresses.

## ADR-009: Movement-Driven Inventory, Admin-Only Inquiries & Stock-Status View (Prompt 8B)

- **Status:** Accepted (Prompt 8B Migration Design)
- **Context:** Direct updates to `inventory_items.available_quantity` risk drifting from `inventory_movements`; `inquiries` must not expose an unauthenticated/customer write surface for WhatsApp clicks; `anon` must read stock status (`in_stock | low_stock | out_of_stock`) without reading raw `inventory_items` quantities.
- **Decision:**
  1. Synchronize `inventory_items.available_quantity` exclusively via an `AFTER INSERT` trigger on `inventory_movements` (`FOR UPDATE` + `CHECK (available_quantity >= 0)`).
  2. Restrict `inquiries` strictly to `is_admin()` (`ALL`).
  3. Use `orders.status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')` with a `BEFORE UPDATE` state-transition trigger.
  4. Keep `product_variant_stock_status` with default view-owner privileges (`security_invoker = false`) so `anon` reads only the 3-state enum for active products while `inventory_items` stays locked down.
- **Consequences:** Prevents inventory drift, eliminates customer/anon inquiry spam, and accepts the expected Supabase Advisor `security_definer_view` notice on the non-sensitive 3-state view.

## ADR-010: Immutable Order/Snapshot Retention & Hardened Grants (Prompt 8C)

- **Status:** Accepted (Prompt 8C Static Audit)
- **Context:** `orders`, `order_items`, `coupon_redemptions`, and `shipments` must never be hard-deleted, and `rls.test.sql` must cover every cell of the policy matrix.
- **Decision:** Revoked `DELETE` grants/policies on `orders`, `order_items`, `coupon_redemptions`, and `shipments` (and `UPDATE` on `order_items`/`coupon_redemptions`), added `profiles.full_name` length check (`<= 120`), and documented `confirm_order` / `cancel_order`, `audit_logs`, and `set_profile_status` RPCs for user approval in `docs/database/migration-review.md`.
- **Consequences:** Enforces soft-cancel/immutable order retention at the database privilege and RLS layers.

## ADR-011: Zero-Arg `is_admin()`, Trigger-Assigned Sequence Numbers & Seed Stock States (Prompt 8C.3)

- **Status:** Accepted (Prompt 8C.3 Hardening)
- **Context:** Accepting `p_user_id` on `is_admin()` allowed any authenticated user to probe another user's admin status; granting `USAGE` on `order_number_seq` allowed non-admins to burn sequence numbers; active seed variants lacked an `out_of_stock` example.
- **Decision:**
  1. Changed `public.is_admin()` to take zero arguments and read `(SELECT auth.uid())` internally.
  2. Replaced `DEFAULT nextval(...)` + `GRANT USAGE ON SEQUENCE` with `SECURITY DEFINER` `BEFORE INSERT` triggers (`assign_order_number()`, `assign_inquiry_number()`), revoking all direct sequence grants from `anon`/`authenticated`.
  3. Left `SKU-0004` (`Product 02`, `active`) without an opening movement in `supabase/seed.sql` so active catalog queries demonstrate all 3 stock states (`in_stock`, `low_stock`, `out_of_stock`) with `low_stock_threshold = 5`.
- **Consequences:** Eliminates admin-probing and sequence-exhaustion vectors while keeping admin inserts seamless.

## ADR-012: Unbounded Sequence Formatting & Trigger Overwrite (Prompt 8C.4)

- **Status:** Accepted (Prompt 8C.4)
- **Context:** `lpad(n::text, 4, '0')` truncates sequence numbers `>= 10000` (e.g., `10000 -> '1000'`), causing unique collisions; optional `IF NEW.order_number IS NULL` allowed callers to spoof order/inquiry numbers.
- **Decision:** Added `public.format_prefixed_number(p_prefix text, p_num bigint)` (`IMMUTABLE`, `SET search_path = ''`, `REVOKE ALL ... FROM PUBLIC`) and updated `assign_order_number()` / `assign_inquiry_number()` to unconditionally overwrite `NEW.order_number` / `NEW.inquiry_number`.
- **Consequences:** Prevents 5+-digit collisions and caller number spoofing.

## ADR-013: Atomic Order RPCs (`confirm_order`/`cancel_order`), `current_user` Guard & `audit_logs` (Prompt 8D)

- **Status:** Accepted (Prompt 8D)
- **Context:** Admins could previously bypass `inventory_movements` via plain `UPDATE orders SET status = 'confirmed'`, mutate `order_number`/money columns after leaving `'pending'`, or insert `order_items` into non-pending orders; no append-only audit trail existed.
- **Decision:**
  1. Added `confirm_order(uuid)` and `cancel_order(uuid, text)` (`SECURITY DEFINER`, `SET search_path = ''`) in `20261216190014_order_rpcs.sql` with deterministic `variant_id` locking, `order_item_id` + partial unique index idempotency, and coupon redemption.
  2. Guarded `'confirmed'`/`'cancelled'` transitions in `enforce_order_state_transition()` by rejecting `current_user IN ('anon', 'authenticated')`, while keeping `'shipped'`/`'delivered'` as plain admin `UPDATE`s.
  3. Made `orders.order_number` always immutable, money columns immutable after `'pending'`, and `order_items` `INSERT` restricted to `'pending'` orders.
  4. Added append-only `public.audit_logs` (`20261216190015_audit_logs.sql`) written only by `audit_order_status_change()` and `audit_manual_inventory_movement()`.
- **Consequences:** Closes the stock-bypass vulnerability (`F-01`) and establishes an immutable audit trail.

---

## ADR-014: Business-Neutral Storefront Configuration & Prompt 9 Milestones A–G

- **Status:** Accepted (Prompt 9 Correction)
- **Context:** Earlier Prompt 9 drafts introduced hardcoded `TND` formatting and a hardcoded WhatsApp number (`21650556294`) before final business-rule sign-off, and left Milestones D–G incomplete (`ProductGallery`, Cart/Wishlist, Checkout UI, Account UI).
- **Decision:**
  1. Set `siteConfig.defaultCurrency = null` and `siteConfig.features.whatsappOrdering = false` (`whatsappNumber = null`) so currency and optional contact/order channels remain unselected until explicitly approved.
  2. Updated `formatPrice()` in `src/lib/utils.ts` to display neutral minor-unit values (`20.00 (currency unselected)`) when `currency` is `null`.
  3. Completed Prompt 9 Milestones D–G (`ProductGallery`, `ProductPurchasePanel`, Zustand `cart-store` / `wishlist-store`, `/cart`, `/wishlist`, `/checkout` UI preview, and `/account/*` non-functional UI previews) using clearly labeled dev-only fixtures (`src/features/products/fixtures.ts`) when `NODE_ENV !== "production"` and Supabase tables are not yet applied. In production (`NODE_ENV === "production"`), unapplied/missing catalog tables return `dataSource: "unavailable"` and render a deliberate unavailable/empty state without mock products or error boundaries.
  4. Treated client-side cart and wishlist persistence strictly as untrusted UI state; Prompt 10 must recalculate all prices, discounts, shipping, totals, and stock availability on the server.
- **Consequences:** Storefront milestones A–G are complete, responsive, and verified without inventing business rules, exposing customer data, or prematurely coupling Prompt 10 transactional logic.

---

## ADR-015: Catalog Schema Alignment, Dynamic ISO Minor-Unit Decimals & RPC Math Guards (Prompt 10B)

- **Status:** Accepted
- **Context:** Prompt 10A identified that `src/features/products/queries.ts` queried a nonexistent `products.short_description` column (`F-01`), `formatPrice()` / JSON-LD hardcoded `/ 100` (`F-03`), `confirm_order` allowed `0`-item orders and unchecked `subtotal_minor`/`discount_minor` (`F-04`/`F-07`), and workflow/RLS docs drifted from SQL (`F-06`).
- **Decision:**
  1. Removed `short_description` from `queries.ts` and derived `shortDescription` from `products.description` without altering `04_catalog.sql`.
  2. Added `getCurrencyDecimals()` (`Intl.NumberFormat` ISO resolution) to `src/lib/utils.ts` and `src/lib/seo/structured-data.ts` while keeping `siteConfig.defaultCurrency = null` until business currency is confirmed.
  3. Hardened `confirm_order` (`20261216190014_order_rpcs.sql`) to reject `empty_order`, `subtotal_mismatch`, and `coupon_discount_mismatch`; deferred coupon-use restoration on `cancel_order` pending business approval.
  4. Reconciled `database-workflows.md` and `security-and-rls.md` with actual SQL.
- **Consequences:** Frontend catalog queries match the SQL schema cleanly, monetary formatting adapts to any approved ISO currency without assuming one, and `confirm_order` cannot confirm empty or discount-mismatched orders.

---

## ADR-016: Server-Enforced Auth, Authoritative `is_admin()` RBAC & Safe Callbacks (Prompt 10C)

- **Status:** Accepted
- **Context:** `(auth)/*` routes, `/auth/callback`, `(account)/*`, and `(admin)/*` were previously unauthenticated placeholders.
- **Decision:**
  1. Implemented Supabase Auth email/password registration, login, logout, forgot-password, reset-password, and PKCE/OTP `/auth/callback` with `sanitizeRedirectPath()`.
  2. Enforced defense-in-depth authorization across `updateSession()` (`proxy.ts`), Server Components (`requireAuth()`, `checkIsAdmin()`), Server Actions (`getUser()`, `assertAdminAccess()`), and user-scoped DAL queries (`getOwnProfile()`, `getOwnAddresses()`, `getOwnOrders()`, `getOwnOrderById()`).
  3. Kept `user_roles` strictly server/SQL-provisioned (zero admin signup UI; `is_admin()` RPC is the sole admin authority).
- **Consequences:** Unauthenticated users cannot access `/account` or `/admin`, customers cannot access other customers' records or admin routes, and first-admin provisioning remains an explicit manual SQL setup step after migration apply.

---

## ADR-017: Server-Authoritative `place_order` RPC, Idempotency & Payment Boundary (Prompt 10D & 10D.1)

- **Status:** Accepted (Unapplied)
- **Context:** Client-side cart state in `localStorage` is untrusted, and `orders`/`order_items` RLS denies direct customer `INSERT` (`13_rls_policies.sql`).
- **Decision:**
  1. Added unapplied migration `20261216190016_checkout_rpc.sql` defining `place_order(...)` and `cancel_own_order(uuid, text)` (`SECURITY DEFINER`, `SET search_path = ''`) plus `orders.idempotency_key` (`UNIQUE (user_id, idempotency_key)`) and `orders.idempotency_payload_hash` (SHA-256 canonical payload check rejecting reused keys with differing payloads via `'idempotency_key_conflict'`).
  2. Connected `/checkout` and `/checkout/success` to `getCheckoutQuoteAction` and `placeOrderAction`, deriving customer identity, item prices, shipping fees, discounts, and address snapshots strictly from database records.
  3. Kept online payment integration isolated behind `src/lib/payments/provider.ts` (`unconfiguredPaymentAdapter`) until merchant country, currency, provider, and settlement rules are approved.
- **Consequences:** Prevents price tampering, IDOR address/order access, malformed JSONB casts, and conflicting idempotency key reuse while preserving default-deny RLS.

---

## ADR-018: Server-Authorized Admin Operations Console (Prompt 10E)

- **Status:** Accepted (Unapplied Schema)
- **Context:** `(admin)/*` routes were placeholder pages; `inventory_items` is read-only (mutated only via `inventory_movements`), `coupons.uses_count` is excluded from client `UPDATE` grants (`12_grants.sql`), and `orders` status transitions to `confirmed`/`cancelled` are restricted to `confirm_order`/`cancel_order` RPCs (`14_order_rpcs.sql`).
- **Decision:**
  1. Protected `AdminLayout`, every `src/features/admin/queries.ts` function, and every `src/features/admin/actions.ts` mutation with server-side `checkIsAdmin()` / `assertAdminAccess()` backed by `public.is_admin()` (`user_roles`).
  2. Implemented operational pages for `/admin`, `/admin/products`, `/admin/products/new`, `/admin/products/[productId]`, `/admin/categories`, `/admin/inventory`, `/admin/orders`, `/admin/orders/[orderId]`, `/admin/coupons`, `/admin/customers`, `/admin/analytics`, and `/admin/settings` with pagination, search/filters, and graceful schema-unavailable empty states.
  3. Routed stock changes strictly through `inventory_movements` inserts, order confirmations/cancellations strictly through `confirm_order`/`cancel_order` RPCs, and coupon updates without `uses_count`.
- **Consequences:** Preserves PostgreSQL RLS, column grants, and state-machine triggers without introducing service-role bypasses or unapproved business assumptions.
- **Prompt 10E.2 Update:** Added `requireAdminPageAccess()` and per-request `React.cache` memoization on `getAuthenticatedUser()` / `checkIsAdmin()` in `src/lib/security/permissions.ts`, and guarded all 12 `(admin)` Server Component pages so concurrent RSC rendering never triggers child-page `UNAUTHORIZED`/`FORBIDDEN` errors or unnecessary DB queries while keeping `assertAdminAccess()` enforced in every DAL query and Server Action.

---

## ADR-019: WhatsApp-First Storefront, Hidden Public Prices & Admin Inquiries/Settings (Prompt 10G)

- **Status:** Accepted (Unapplied Schema `20261216190017_whatsapp_first_alignment.sql`)
- **Context:** Business model clarified: the store targets Tunisia as a WhatsApp-first platform where prices are stored in TND internally for admin management and discussed with customers on WhatsApp rather than displayed publicly, online payments are not used, phone numbers must accept both Tunisian and international E.164 formats, and coupon restoration on order cancellation must be an explicit admin decision.
- **Decision:**
  1. Kept internal TND pricing in `products`/`product_variants` and `/admin/products*`, while removing public prices from `ProductCard`, `ProductPurchasePanel`, `CartItemRow`, `CartSummary`, `WishlistView`, `buildProductWhatsAppUrl()`, and `buildProductJsonLd()`.
  2. Replaced the primary PDP purchase CTA with **Contact us on WhatsApp** (`wa.me` prefilled with product, variant, SKU, and quantity), reading the WhatsApp number from `public.store_settings` (admin-configurable) or `NEXT_PUBLIC_WHATSAPP_NUMBER` without inventing any fallback number.
  3. Retained cart/checkout infrastructure as a secondary inquiry/order-recording workflow and explicitly stated that WhatsApp clicks do not create confirmed orders or payments.
  4. Added unapplied migration `20261216190017_whatsapp_first_alignment.sql` to relax `+216`-only phone checks to international E.164 (`^\+[1-9][0-9]{6,14}$`), add `public.store_settings`, extend `audit_logs` actions (`coupon_restored`, `store_settings_updated`), and add `p_restore_coupon boolean DEFAULT false` to `cancel_order()`.
  5. Added `/admin/inquiries` (`InquiryManager`) and WhatsApp business number settings on `/admin/settings` (`StoreSettingsForm`).
- **Prompt 10G.1 Hardening:** Revoked `anon`/`authenticated` `SELECT` on `products.base_price_minor`, `products.currency_code`, `product_variants.price_minor`, and `product_variants.currency_code`, exposing internal pricing exclusively to admins via `admin_product_pricing` and `admin_variant_pricing` views; removed price fields and price sorting from public storefront queries (`products/queries.ts`, `product-sort.tsx`) and customer quote previews (`getCheckoutQuoteAction`); attached `audit_store_settings_change()` trigger on `store_settings`; and wired `getPublicStoreSettings()` into `/cart`.
- **Consequences:** Resolves the currency/phone/coupon-restoration blockers from Prompt 10F while preserving all existing RLS, RPC, and audit-log protections.

---

## ADR-020: Editorial Design System & GSAP Motion Architecture (Prompt 10H)

- **Status:** Accepted
- **Context:** The initial storefront used a generic monochrome zinc starter palette, unloaded font variables, and no motion layer.
- **Decision:**
  1. Adopted a brand-neutral Warm Mediterranean Atelier palette (`--background: #faf8f5`, `--foreground: #1c1917`, `--accent: #b4532a`, `--whatsapp: #166534`, dark-mode counterparts) in `src/styles/globals.css` paired with `Cormorant Garamond`, `Plus Jakarta Sans`, and `JetBrains Mono` via `next/font/google` in `src/app/layout.tsx`.
  2. Installed `gsap` and encapsulated entrance/stagger/gallery motion in `GsapHero`, `GsapReveal` (`ScrollTrigger`), and `ProductGallery` using `gsap.context()` cleanup and `prefers-reduced-motion` guards without converting Server Component pages into Client Components.
- **Consequences:** Delivers a cohesive, responsive, accessible storefront identity while preserving all WhatsApp-first business rules, RLS, and server-side architecture.
