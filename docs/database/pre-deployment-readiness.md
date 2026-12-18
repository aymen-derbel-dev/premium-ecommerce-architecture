# Pre-Deployment Database Readiness & Migration Validation Plan (Prompt 10F)

**Audit Date:** 2026-12-18  
**Readiness Verdict:** **READY WITH BLOCKERS**  
**Database Operations Executed:** **None** (All 16 migrations, `seed.sql`, and `rls.test.sql` remain static and unapplied).

---

## 1. Migration Inventory & Dependency Order (`supabase/migrations/`)

All 16 migration files execute in strict topological order with zero forward references:

| #   | Migration File                              | Primary Objects                                                                                                                                                     | Dependencies           |
| --- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| 01  | `20261216190001_extensions_and_helpers.sql` | `pgcrypto`, `set_updated_at()`, `format_prefixed_number(text, bigint)`                                                                                              | None                   |
| 02  | `20261216190002_profiles_and_roles.sql`     | `profiles`, `user_roles`, `is_admin()`, `handle_new_user()` + `on_auth_user_created`                                                                                | `01`, `auth.users`     |
| 03  | `20261216190003_addresses.sql`              | `addresses` (Tunisia-ready, `+216` phone check)                                                                                                                     | `01`, `02`             |
| 04  | `20261216190004_catalog.sql`                | `categories`, `products`, `product_categories`, `product_variants`                                                                                                  | `01`                   |
| 05  | `20261216190005_inventory.sql`              | `inventory_items`, `inventory_movements`, `init_inventory_for_variant()`, `apply_inventory_movement()`                                                              | `01`, `04`             |
| 06  | `20261216190006_coupons.sql`                | `coupons`                                                                                                                                                           | `01`                   |
| 07  | `20261216190007_shipping_methods.sql`       | `shipping_methods`                                                                                                                                                  | `01`                   |
| 08  | `20261216190008_orders_and_items.sql`       | `order_number_seq`, `orders`, `assign_order_number()`, `enforce_order_state_transition()`, `order_items`, `inventory_movements.order_item_id`, `coupon_redemptions` | `01`, `04`, `05`, `06` |
| 09  | `20261216190009_shipments.sql`              | `shipments`                                                                                                                                                         | `01`, `07`, `08`       |
| 10  | `20261216190010_inquiries.sql`              | `inquiry_number_seq`, `inquiries`, `assign_inquiry_number()`                                                                                                        | `01`, `04`, `08`       |
| 11  | `20261216190011_stock_status_view.sql`      | `product_variant_stock_status` view (owner-privilege 3-state stock enum)                                                                                            | `04`, `05`             |
| 12  | `20261216190012_grants.sql`                 | `REVOKE ALL`, `ALTER DEFAULT PRIVILEGES`, minimal table/column/function `GRANT`s                                                                                    | `01`–`11`              |
| 13  | `20261216190013_rls_policies.sql`           | `ENABLE ROW LEVEL SECURITY` + explicit policies on all 16 tables                                                                                                    | `02`–`12`              |
| 14  | `20261216190014_order_rpcs.sql`             | `confirm_order(uuid)`, `cancel_order(uuid, text)`                                                                                                                   | `02`, `05`, `06`, `08` |
| 15  | `20261216190015_audit_logs.sql`             | `audit_logs`, `audit_order_status_change()`, `audit_manual_inventory_movement()`                                                                                    | `02`, `05`, `08`       |
| 16  | `20261216190016_checkout_rpc.sql`           | `orders.idempotency_key`, `orders.idempotency_payload_hash`, `idx_orders_user_idempotency`, `place_order(...)`, `cancel_own_order(uuid, text)`                      | `01`–`08`, `12`–`14`   |

**Security & Constraint Verification:**

- Every `SECURITY DEFINER` function sets `SET search_path = ''`, schema-qualifies all object references, and carries `REVOKE ALL ... FROM PUBLIC`.
- `user_roles` has zero client `INSERT`/`UPDATE`/`DELETE` grants or policies; `handle_new_user()` assigns `'customer'` only and ignores `raw_user_meta_data`.
- `coupons.uses_count` is excluded from `authenticated` `UPDATE` grants (`12_grants.sql:39`), and `coupon_redemptions` has zero client `INSERT` grants.
- `audit_logs` is strictly append-only via triggers (`15_audit_logs.sql:19-26`).

---

## 2. Application-to-Schema Alignment

- **Catalog (`src/features/products/queries.ts`):** Uses `products.description` (no `short_description`), joins `product_variants` and `product_variant_stock_status`, and treats missing-schema errors (`42P01`, `PGRST205`) distinctly from unexpected query errors.
- **Checkout (`src/features/checkout/actions.ts`):** `placeOrderAction` forwards only `{ variant_id, quantity }`, `shipping_address_id`, `shipping_method_id`, `coupon_code`, and `idempotency_key` to `public.place_order(...)`. Server recalculates all totals and verifies canonical SHA-256 `idempotency_payload_hash`.
- **Admin (`src/features/admin/`):**
  - All 12 `(admin)` pages, `queries.ts`, and `actions.ts` enforce `requireAdminPageAccess()` / `assertAdminAccess()` (`public.is_admin()`).
  - Stock adjustments insert into `inventory_movements` only (`adjustInventoryAction`).
  - Order `confirm` and `cancel` invoke `confirm_order` and `cancel_order` RPCs only; `ship` and `deliver` perform guarded `orders` updates (`enforce_order_state_transition()` allows `'shipped'`/`'delivered'` for authenticated admin while blocking direct `'confirmed'`/`'cancelled'`).
  - `saveCouponAction` omits `uses_count`.

---

## 3. RPC Contracts & Transactional Integrity Summary

| RPC                        | Caller                         | Locking & Idempotency                                                                              | Rollback / Guard Behavior                                                                                                                                                                       |
| -------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `place_order(...)`         | `authenticated` (`auth.uid()`) | Locks existing idempotent order `FOR UPDATE`; locks `inventory_items` in `ORDER BY variant_id ASC` | Rejects malformed JSONB, invalid qty (`1..99`), missing/foreign address, inactive variant/shipping, insufficient stock, invalid coupon, and `idempotency_key_conflict`                          |
| `cancel_own_order(...)`    | `authenticated` (owner)        | Locks `orders` `FOR UPDATE` (`user_id = auth.uid()`)                                               | Idempotent if already `'cancelled'`; rejects non-`'pending'` orders with `'invalid_status'`                                                                                                     |
| `confirm_order(uuid)`      | `is_admin()` only              | Locks `orders`, `inventory_items` (`variant_id ASC`), `coupons` `FOR UPDATE`                       | Idempotent if `'confirmed'`; inserts `order_deduction` movements + `coupon_redemptions` (`ON CONFLICT DO NOTHING`) + increments `uses_count`; rolls back on `check_violation` or invalid coupon |
| `cancel_order(uuid, text)` | `is_admin()` only              | Locks `orders` `FOR UPDATE`                                                                        | Idempotent if `'cancelled'`; rejects `'shipped'`/`'delivered'`; inserts `order_restock` movements if previously `'confirmed'`                                                                   |

---

## 4. Seed Safety, Test Isolation & Test Classification

- **`supabase/seed.sql`:** Labeled development-only, wrapped in `BEGIN; ... COMMIT;`, uses `ON CONFLICT DO NOTHING` and `WHERE NOT EXISTS` on `inventory_movements` so re-running does not duplicate stock. Demonstrates all 3 stock states (`in_stock`, `low_stock` at exact boundary `5`, `out_of_stock` at `0`).
- **`supabase/tests/rls.test.sql`:** Wrapped in `BEGIN; ... ROLLBACK;` with isolated synthetic users and fixtures (no `setval()` calls). Covers all 51 matrix cells plus `place_order` / `cancel_own_order` / `confirm_order` / `cancel_order` / `audit_logs` assertions (`0` assertions executed to date).
- **Tests that run WITHOUT local/remote Supabase:**
  - `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm run test` (Vitest unit tests with mocked Supabase clients — 9 files, 47 tests).
  - `npx next build --webpack`.
  - Unauthenticated Playwright E2E checks (`admin.spec.ts`, `auth.spec.ts`, `cart-checkout.spec.ts`, `storefront.spec.ts` — 14 tests).
- **Tests that REQUIRE a local or development Supabase instance (with migrations applied):**
  - `supabase/tests/rls.test.sql` (live PostgreSQL RLS, grants, triggers, and RPC assertions).
  - Multi-session concurrency tests for `place_order` and `confirm_order` (two parallel sessions racing on last unit / coupon `max_uses` / identical `idempotency_key`).
  - Authenticated customer and authenticated admin Playwright E2E flows.

---

## 5. Generated Database Types (`src/types/database.types.ts`)

`src/types/database.types.ts` is currently **0 bytes (empty)**. After migrations are applied to the development project (`tzcxzpttfcpvnymqgdsm` or local Supabase), generate types with:

```powershell
npx supabase gen types typescript --project-id tzcxzpttfcpvnymqgdsm --schema public > src/types/database.types.ts
```

_(Or `--local` when running against local Docker Supabase.)_

---

## 6. Environment Configuration Check

- **Required Public Variables (`.env.example` & `src/lib/env.ts`):**
  - `NEXT_PUBLIC_SITE_URL`
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
  - `NEXT_PUBLIC_WHATSAPP_NUMBER` (optional unless WhatsApp ordering is enabled)
- **Server-Only Secret (never `NEXT_PUBLIC_*`):**
  - `SUPABASE_SERVICE_ROLE_KEY` (reserved for future server-only webhooks/admin scripts; not required by current storefront/admin flows).

---

## 7. Migration Execution Plan (When Approved)

1. **Prerequisites:**
   - Resolve business blockers (currency `'TND'` vs `siteConfig.defaultCurrency`, coupon cancellation restoration rule, and Tunisian `+216` phone constraint scope).
   - Confirm PostgreSQL major version (`17` in `supabase/config.toml`) matches the target Supabase project.
   - Ensure `supabase` CLI is authenticated and linked to `ecommerce-dev` (never a production project).
2. **Apply Migrations:**
   - Run `npx supabase db push` (or `npx supabase db reset` on local Docker) to apply `20261216190001` through `20261216190016` in order.
3. **Verify Schema & Security:**
   - Execute `supabase/tests/rls.test.sql` inside a rolled-back transaction (`psql ... -v ON_ERROR_STOP=1 -f supabase/tests/rls.test.sql`) and confirm zero `FAIL` exceptions.
   - Optionally load `supabase/seed.sql` in **development only**.
4. **Generate Types & Provision First Admin:**
   - Run `supabase gen types typescript` into `src/types/database.types.ts` and re-run `npm run check`.
   - Register the first admin account via `/register`, then manually grant `'admin'` in `public.user_roles` via SQL Editor / `psql`:
     `INSERT INTO public.user_roles (user_id, role) VALUES ('<auth-user-uuid>', 'admin') ON CONFLICT DO NOTHING;`
5. **Rollback / Recovery Considerations:**
   - On `ecommerce-dev` or local Docker, failed migration runs can be recovered via `npx supabase db reset` or point-in-time/manual `DROP` + re-push before live data exists. Never run `db reset` against a database with real user data.

---

## 8. Readiness Verdict & Blockers

**Verdict: READY WITH BLOCKERS**

| Blocker                                                               | Impact                                                                                                                        | Exact Next Action                                                                          |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| **B1 — WhatsApp Business Number Configuration**                       | Storefront WhatsApp buttons stay hidden until configured in `store_settings.whatsapp_number` or `NEXT_PUBLIC_WHATSAPP_NUMBER` | Configure the store owner's verified WhatsApp number in `/admin/settings` (or env)         |
| **B2 — Unapplied Migrations (`01`–`17`) & Unexecuted `rls.test.sql`** | Live PostgreSQL RLS, triggers, and multi-session RPC concurrency are unverified at runtime                                    | Approve applying `01`–`17` to `ecommerce-dev` (or local Docker) and execute `rls.test.sql` |
| **B3 — Empty `src/types/database.types.ts`**                          | Queries use manual row interfaces instead of generated Supabase types                                                         | Run `supabase gen types typescript` immediately after applying migrations                  |
| **B4 — First Admin Provisioning**                                     | `/admin` returns `Access Denied` until a user has `'admin'` in `user_roles`                                                   | Register initial admin user and insert `'admin'` row into `public.user_roles` via SQL      |
