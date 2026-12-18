# Critical Architecture Review — Prompt 6 Database Design

**Review Date:** 2026-12-16  
**Resolution Status:** **Finalized for Tunisia Market, TND (Millimes, Tax-Inclusive), and Stateless WhatsApp Purchasing (16 Core Tables).** Payment tables (`payments`, `payment_events`), `inventory_reservations`, and `orders.tax_minor` were removed; `inquiries` (contact-form/admin-only, never WhatsApp clicks) and Tunisian address fields (`governorate`, `delegation`, `locality`) were added. **No SQL migrations or database changes were executed.**

- `docs/database/database-schema.md`
- `docs/database/database-workflows.md`
- `docs/database/security-and-rls.md`
- `docs/database/seed-data.md`
- `docs/database/open-decisions.md`

**Scope:** Evidence-based audit of schema complexity, relational integrity, concurrency/reservation safety, payments/orders decoupling, Supabase RLS, and digital-product compatibility. **No migrations or database changes were applied.**

---

## 1. Prioritized Findings Summary

### Critical Findings

1. **Missing Reservation Tracking & Expiry Mechanism (`inventory_items` / `database-workflows.md`):**
   - _Evidence:_ `database-workflows.md` (§5) describes releasing `reserved_quantity` when a `pending_payment` order expires or fails, but `database-schema.md` (§3.3) has **no `inventory_reservations` table or `expires_at` timestamp**. Without per-order reservation records, a cleanup job cannot determine which `reserved_quantity` belongs to which expired order, risking double-release or negative/corrupted `reserved_quantity`.
2. **Conflation of Supabase DB Roles (`anon`/`authenticated`) with App Roles (`customer`/`admin`) in `security-and-rls.md`:**
   - _Evidence:_ `security-and-rls.md` (§2) lists `anon`, `customer`, and `admin` as policy columns. In Supabase PostgreSQL, all signed-in users share the Postgres role `authenticated`. Policies must target `TO anon` and `TO authenticated`, using `USING`/`WITH CHECK` predicates (`(select public.is_admin())` or `user_id = (select auth.uid())`).
3. **Public Exposure of Raw `inventory_items` Counts (`security-and-rls.md` §2):**
   - _Evidence:_ `anon` and `customer` are granted `SELECT` on `inventory_items`, exposing exact `available_quantity` and `reserved_quantity` to any anonymous client. Public users should only read a safe stock status (`in_stock` / `low_stock` / `out_of_stock`) via a restricted view or RPC.
4. **Missing Financial Integrity & Ownership `CHECK` Constraints on `orders` (`database-schema.md` §3.5):**
   - _Evidence:_ `orders` lacks `CHECK (total_minor = subtotal_minor - discount_minor + shipping_minor + tax_minor)`, `CHECK (discount_minor <= subtotal_minor)`, and `CHECK (user_id IS NOT NULL OR guest_email IS NOT NULL)`.

### High-Priority Findings

5. **Customer Self-Modification of Protected `profiles` Columns (`security-and-rls.md` §2):**
   - _Evidence:_ `profiles` allows `customer` `UPDATE` on their own row (`id = auth.uid()`). Row-level RLS alone does not block column updates, meaning a suspended user could update `status = 'active'` or desynchronize `email` from `auth.users`. Fix via column-level `GRANT UPDATE (full_name, phone)` or a `BEFORE UPDATE` trigger.
6. **Missing `WITH CHECK` Clauses in RLS Specification (`security-and-rls.md` §2):**
   - _Evidence:_ `INSERT`/`UPDATE` policies (e.g., `addresses`, `carts`, `cart_items`) do not explicitly specify `WITH CHECK (user_id = (select auth.uid()))`, which is required in Postgres to prevent inserting rows under another user's `user_id`.
7. **Missing Unique Provider Transaction Constraint on `payments` (`database-schema.md` §3.5):**
   - _Evidence:_ `payments` has `INDEX idx_payments_external_ref (provider, external_reference_id)` (non-unique). Without `CREATE UNIQUE INDEX idx_payments_provider_ext_ref ON payments (provider, external_reference_id) WHERE external_reference_id IS NOT NULL;`, duplicate payment records could be created for one external charge.
8. **Over-Normalized EAV Variant Attribute Tables (`database-schema.md` §3.2):**
   - _Evidence:_ `variant_attributes`, `variant_attribute_values`, and `product_variant_attribute_values` add 3 join tables for simple `Size`/`Color` options and still fail to prevent duplicate identical variants on the same product (e.g., two `Size M / Color 1` rows).

### Medium-Priority Findings

9. **Case-Sensitive `profiles.email` Uniqueness (`database-schema.md` §3.1):** `UNIQUE (email)` should be `UNIQUE (lower(email))` (or `citext`).
10. **Soft-Deleted SKU Lockout (`database-schema.md` §3.2):** `product_variants.sku` is unconditionally `UNIQUE`, which prevents SKU reuse if a draft/mistaken variant is soft-deleted; decide between partial unique `WHERE deleted_at IS NULL` or strict immutable SKUs.
11. **Missing Coupon Date & Currency Constraints (`database-schema.md` §3.4):** `coupons` lacks `CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at)` and `CHECK (discount_type <> 'fixed_amount' OR currency_code IS NOT NULL)`.
12. **Missing Order Number Generation Strategy (`database-schema.md` §3.5):** `ORD-0001` requires an explicit PostgreSQL `SEQUENCE` + formatting function to prevent race conditions under concurrent checkouts.
13. **Missing Shipment Timestamp Ordering & Cardinality (`database-schema.md` §3.5):** `shipments` lacks `CHECK (delivered_at IS NULL OR shipped_at IS NULL OR delivered_at >= shipped_at)` and an explicit 1:1 vs. 1:N partial-shipment rule.

---

## 2. Schema Complexity: Table-by-Table Evaluation (22 Tables)

|   #   | Table                              | Why It Exists & Prototype Need                                                                              | Mergeable?                                                                                     | Deferrable?                                                                            | Recommendation                                                                         |
| :---: | :--------------------------------- | :---------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------- |
|   1   | `profiles`                         | Separates business profile (`full_name`, `phone`, `status`) from `auth.users`. Needed for `Customer 01–03`. | No (keep separate from `auth.users`)                                                           | No                                                                                     | **Keep** (lock down `status`/`email` updates).                                         |
|   2   | `user_roles`                       | Server-controlled RBAC (`customer`, `admin`). Prevents privilege escalation on `profiles`.                  | Could be a protected `role` column on `profiles`, but separate table is cleaner                | No                                                                                     | **Keep** (safer RBAC boundary).                                                        |
|   3   | `addresses`                        | Saved customer shipping/billing addresses (`Customer 01–03`).                                               | No                                                                                             | Only if guest-only                                                                     | **Keep**.                                                                              |
|   4   | `categories`                       | `Category A`, `Category B` navigation & filtering.                                                          | No                                                                                             | No                                                                                     | **Keep**.                                                                              |
|   5   | `products`                         | `Product 01–05`, `product_type`, `status`, base price.                                                      | No                                                                                             | No                                                                                     | **Keep**.                                                                              |
|   6   | `product_categories`               | M:N product-to-category mapping (`Product 05` in A & B).                                                    | Could be `category_id` FK on `products` if 1:N, but M:N is standard                            | No                                                                                     | **Keep**.                                                                              |
|   7   | `variant_attributes`               | EAV attribute names (`Size`, `Color`).                                                                      | **Yes — merge into `product_variants.options` (`jsonb`)**                                      | —                                                                                      | **Remove** (over-abstraction).                                                         |
|   8   | `variant_attribute_values`         | EAV attribute values (`Size S/M/L`, `Color 1/2`).                                                           | **Yes — merge into `product_variants.options` (`jsonb`)**                                      | —                                                                                      | **Remove** (over-abstraction).                                                         |
|   9   | `product_variants`                 | Sellable SKUs (`SKU-0001`+), price, `requires_shipping`.                                                    | No                                                                                             | No                                                                                     | **Keep** (add `options jsonb` + `UNIQUE(product_id, options)`).                        |
|  10   | `product_variant_attribute_values` | EAV join table.                                                                                             | **Yes — merge into `product_variants.options` (`jsonb`)**                                      | —                                                                                      | **Remove** (over-abstraction).                                                         |
|  11   | `inventory_items`                  | Per-variant `available_quantity` & `reserved_quantity`.                                                     | Could live on `product_variants`, but separate 1:1 table isolates row locks from catalog reads | No                                                                                     | **Keep** (better lock contention isolation).                                           |
|  12   | `inventory_movements`              | Immutable stock audit trail (`restock`, `reservation`, `release`, `deduction`).                             | No                                                                                             | No                                                                                     | **Keep**.                                                                              |
|  13   | `carts`                            | Server-persisted authenticated cart.                                                                        | No                                                                                             | **Yes** (client Zustand + live server price lookup at checkout suffices for prototype) | **Defer** unless cross-device cart persistence is required now.                        |
|  14   | `cart_items`                       | Line items for persisted `carts`.                                                                           | No                                                                                             | **Yes** (defer with `carts`)                                                           | **Defer** with `carts`.                                                                |
|  15   | `coupons`                          | Server-validated discount codes (`PROTO10`).                                                                | No                                                                                             | No                                                                                     | **Keep**.                                                                              |
|  16   | `coupon_redemptions`               | Links `coupon_id` <-> `order_id` (`uses_count` / per-user limit).                                           | Could be `coupon_id` FK on `orders` if per-user limits aren't needed                           | Optional                                                                               | **Keep** if per-customer limits are needed; otherwise merge `coupon_id` onto `orders`. |
|  17   | `orders`                           | Order header (`ORD-0001`), totals, address/coupon snapshots.                                                | No                                                                                             | No                                                                                     | **Keep**.                                                                              |
|  18   | `order_items`                      | Immutable line-item snapshots (`sku`, `name`, `unit_price_minor`).                                          | No                                                                                             | No                                                                                     | **Keep**.                                                                              |
|  19   | `payments`                         | Provider-independent payment attempts & refunds.                                                            | No                                                                                             | No                                                                                     | **Keep**.                                                                              |
|  20   | `payment_events`                   | Webhook idempotency (`UNIQUE (provider, external_event_id)`).                                               | No                                                                                             | No                                                                                     | **Keep**.                                                                              |
|  21   | `shipping_methods`                 | Configurable shipping options & rates.                                                                      | No (or app config if only 1 flat rate)                                                         | Optional                                                                               | **Keep**.                                                                              |
|  22   | `shipments`                        | Physical fulfillment, carrier, tracking, delivery status.                                                   | No                                                                                             | No                                                                                     | **Keep**.                                                                              |
| _New_ | `inventory_reservations`           | **Missing:** Links `order_id` + `variant_id` + `quantity` + `expires_at` + `status`.                        | No                                                                                             | No                                                                                     | **Add** (required for safe reservation expiry).                                        |

---

## 3. Relational Integrity Verification

- **Foreign Keys & Delete Behavior:**
  - `profiles.id -> auth.users.id` (`ON DELETE CASCADE`), `user_roles.user_id -> auth.users.id` (`ON DELETE CASCADE`), `addresses.user_id -> profiles.id` (`ON DELETE CASCADE`).
  - `orders.user_id -> auth.users.id` (`ON DELETE SET NULL`) preserves financial history if a user deletes their account.
  - `order_items.product_id` and `order_items.variant_id` use `ON DELETE SET NULL`, while `sku_snapshot`, `product_name_snapshot`, `variant_title_snapshot`, `product_type_snapshot`, and `unit_price_minor` preserve historical accuracy.
  - `payments.order_id` and `shipments.order_id` use `ON DELETE RESTRICT` so orders with financial/shipping records cannot be deleted.
  - _Gap:_ Add `CHECK` constraints ensuring `orders.currency_code` matches `payments.currency_code` (enforced in checkout/payment RPCs) and `orders.total_minor = orders.subtotal_minor - orders.discount_minor + orders.shipping_minor + orders.tax_minor`.
- **Unique SKUs & Variant Consistency:** `product_variants.sku` is `UNIQUE`. Replacing the 3 EAV tables with `options jsonb NOT NULL DEFAULT '{}'::jsonb` + `UNIQUE (product_id, options)` prevents duplicate variant combinations on the same product.
- **Product/Category Relationships:** `product_categories (product_id, category_id)` PK prevents duplicate category tagging.

---

## 4. Inventory & Checkout Concurrency Sequence

1. **Idempotency Check:** Checkout RPC receives `idempotency_key`. If an `orders` row with that key already exists, return the existing order without re-reserving stock.
2. **Deterministic Locking:** Sort requested `variant_id`s ascending and execute:
   `SELECT variant_id, available_quantity, reserved_quantity, track_inventory FROM inventory_items WHERE variant_id = ANY($1) ORDER BY variant_id ASC FOR UPDATE;`
   _(Consistent lock ordering prevents deadlocks between concurrent transactions.)_
3. **Validation & Reservation:** For each tracked item, verify `available_quantity >= qty`. Update `available_quantity -= qty`, `reserved_quantity += qty` (enforced by `CHECK (available_quantity >= 0)` and `CHECK (reserved_quantity >= 0)`), insert an `inventory_reservations` row (`status = 'active'`, `expires_at = now() + interval '15 minutes'`), and append `'reservation'` to `inventory_movements`.
4. **Rollback:** If any variant fails the stock check, the PostgreSQL transaction aborts and rolls back all locks and writes atomically.
5. **Reservation Expiry:** A scheduled job queries `inventory_reservations WHERE status = 'active' AND expires_at < now() FOR UPDATE SKIP LOCKED`, releases `reserved_quantity -= qty`, restores `available_quantity += qty`, marks reservation `'expired'`, transitions `orders.status` from `'pending_payment'` to `'expired'`, and logs `'release'` in `inventory_movements`.
6. **Late Payment After Reservation Expiry (Critical Edge Case):**
   - If a verified payment webhook succeeds **after** the reservation already expired (`orders.status = 'expired'`):
     - Always record the provider's capture accurately: `payments.status = 'succeeded'`.
     - Lock `inventory_items` for the order's items (`ORDER BY variant_id ASC FOR UPDATE`):
       - **Case A (Stock still available):** Re-deduct `available_quantity -= qty`, mark reservation `'fulfilled'`, transition `orders.status` from `'expired'` to `'paid'`, and log `'deduction'`.
       - **Case B (Stock already sold out):** **Never** allow `available_quantity < 0`. Keep `orders.status = 'expired'`, set `payments.refund_status = 'pending'` (`refund_reason = 'stock_unavailable_after_expiry'`), and trigger automatic/admin refund + audit alert. Upon refund completion, `payments.status = 'refunded'`, `payments.refund_status = 'completed'`, and `orders.status = 'refunded'`.

---

## 5. Payments & Orders Verification

- **Independent Statuses:** `payments.status` (`initiated | pending | succeeded | failed | cancelled | partially_refunded | refunded`) tracks provider payment state independently of `payments.refund_status` (`none | pending | completed | failed`) and `orders.status` (`pending_payment | expired | paid | processing | shipped | delivered | cancelled | refunded`), allowing multiple payment attempts and accurate capture-vs-refund tracking.
- **No Trust in Browser Redirects:** `/checkout/success` only displays order status; `orders.status = 'paid'` is set exclusively by the server-side webhook handler after cryptographic signature verification.
- **Webhook Idempotency:** `payment_events` enforces `UNIQUE (provider, external_event_id)`. Duplicate deliveries hit the unique constraint and return `200 OK` idempotently.
- **Refund Bounds:** `payments` enforces `CHECK (refunded_minor >= 0 AND refunded_minor <= amount_minor)` so refunds can never exceed the captured amount.
- **Order Transition Guard:** Enforce allowed transitions (`pending_payment -> paid | expired | cancelled`, `expired -> paid | refunded`, `cancelled -> refunded`, `paid -> processing | refunded`, `processing -> shipped | cancelled | refunded`, `shipped -> delivered`, `delivered -> refunded`) inside a `BEFORE UPDATE` trigger or transition RPC. Transitions to `orders.status = 'refunded'` are strictly blocked unless `payments.refund_status = 'completed'`.

---

## 6. Supabase RLS Audit (Table-by-Table)

**Role Distinction:**

- **Supabase Database Roles:** `anon` (unauthenticated JWT) and `authenticated` (any signed-in JWT).
- **Application Roles:** `customer` and `admin` stored in `user_roles`, checked via `SECURITY DEFINER` function `public.is_admin()` (reads `(select auth.uid())` internally).

| Table                    | RLS Enabled | `TO anon`                                             | `TO authenticated` (Customer)                                                                    | `TO authenticated` (Admin: `is_admin()`) | Trusted Server / `service_role`    |
| :----------------------- | :---------: | :---------------------------------------------------- | :----------------------------------------------------------------------------------------------- | :--------------------------------------- | :--------------------------------- |
| `profiles`               |     Yes     | None                                                  | `SELECT` own; `UPDATE (full_name, phone)` own (`id = (select auth.uid())`)                       | `SELECT`, `UPDATE`                       | `INSERT` on auth signup trigger    |
| `user_roles`             |     Yes     | None                                                  | `SELECT` own (`user_id = (select auth.uid())`)                                                   | `SELECT`                                 | `INSERT`/`UPDATE`/`DELETE` only    |
| `addresses`              |     Yes     | None                                                  | `SELECT`/`INSERT`/`UPDATE`/`DELETE` own (`USING` & `WITH CHECK` `user_id = (select auth.uid())`) | `SELECT`                                 | —                                  |
| `categories`             |     Yes     | `SELECT` (`is_active = true`)                         | `SELECT` (`is_active = true`)                                                                    | `ALL` (`USING` & `WITH CHECK`)           | —                                  |
| `products`               |     Yes     | `SELECT` (`status = 'active' AND deleted_at IS NULL`) | `SELECT` (`status = 'active' AND deleted_at IS NULL`)                                            | `ALL`                                    | —                                  |
| `product_categories`     |     Yes     | `SELECT` (active product)                             | `SELECT` (active product)                                                                        | `ALL`                                    | —                                  |
| `product_variants`       |     Yes     | `SELECT` (`is_active = true AND deleted_at IS NULL`)  | `SELECT` (`is_active = true AND deleted_at IS NULL`)                                             | `ALL`                                    | —                                  |
| `inventory_items`        |     Yes     | **None** (use safe stock-status view)                 | **None** (use safe stock-status view)                                                            | `SELECT`, `UPDATE`                       | Atomic reserve/release/deduct RPCs |
| `inventory_reservations` |     Yes     | None                                                  | None                                                                                             | `SELECT`                                 | Checkout & expiry RPCs             |
| `inventory_movements`    |     Yes     | None                                                  | None                                                                                             | `SELECT`, `INSERT`                       | Stock RPCs                         |
| `coupons`                |     Yes     | None                                                  | None                                                                                             | `ALL`                                    | Server-side validation RPC         |
| `coupon_redemptions`     |     Yes     | None                                                  | `SELECT` own (`user_id = (select auth.uid())`)                                                   | `SELECT`                                 | Checkout RPC                       |
| `orders`                 |     Yes     | None                                                  | `SELECT` own (`user_id = (select auth.uid())`)                                                   | `SELECT`, `UPDATE`                       | Checkout RPC & webhook             |
| `order_items`            |     Yes     | None                                                  | `SELECT` via parent order `user_id = (select auth.uid())`                                        | `SELECT`                                 | Checkout RPC                       |
| `payments`               |     Yes     | None                                                  | `SELECT` via parent order `user_id = (select auth.uid())`                                        | `SELECT`                                 | Checkout & webhook                 |
| `payment_events`         |     Yes     | None                                                  | None                                                                                             | `SELECT`                                 | Signed webhook handler only        |
| `shipping_methods`       |     Yes     | `SELECT` (`is_active = true`)                         | `SELECT` (`is_active = true`)                                                                    | `ALL`                                    | —                                  |
| `shipments`              |     Yes     | None                                                  | `SELECT` via parent order `user_id = (select auth.uid())`                                        | `ALL`                                    | —                                  |

**Privilege Escalation Check:**

- Customers cannot escalate to `admin` via `user_roles` (no `INSERT`/`UPDATE`/`DELETE` policies for `authenticated` non-admins).
- Customers cannot un-suspend themselves or spoof `email` via `profiles` once column-level `UPDATE (full_name, phone)` is enforced.

---

## 7. Digital Product Compatibility Confirmation

Confirmed: `products.product_type` (`'physical' | 'digital'`), `product_variants.requires_shipping` (`boolean`), `inventory_items.track_inventory` (`boolean`), `orders.shipping_address_snapshot` (nullable), and `order_items.product_type_snapshot` allow future digital products to reuse the exact same catalog, variant, coupon, order, and payment tables **without introducing images, media, uploads, or digital fulfillment tables now**.

---

## 8. Recommended Final Table List (18 Core Tables — Simplified & Hardened)

1. `profiles`
2. `user_roles`
3. `addresses`
4. `categories`
5. `products`
6. `product_categories`
7. `product_variants` _(with `options jsonb` replacing 3 EAV tables)_
8. `inventory_items`
9. `inventory_reservations` _(added for safe expiry & late-webhook handling)_
10. `inventory_movements`
11. `coupons`
12. `coupon_redemptions` _(optional if per-user limits needed; otherwise `orders.coupon_id`)_
13. `orders`
14. `order_items`
15. `payments`
16. `payment_events`
17. `shipping_methods`
18. `shipments`

_(Deferred: `carts` and `cart_items` until cross-device server cart persistence is explicitly requested.)_

---

## 9. Required Corrections Before Generating SQL Migrations (Prompt 7+)

1. Replace `variant_attributes`, `variant_attribute_values`, and `product_variant_attribute_values` with `product_variants.options jsonb` + `UNIQUE (product_id, options)`.
2. Add `inventory_reservations` (`order_id`, `variant_id`, `quantity`, `expires_at`, `status`) to support concurrency-safe expiry and late-webhook recovery.
3. Add `CHECK` constraints on `orders` (`total_minor = subtotal_minor - discount_minor + shipping_minor + tax_minor`, `discount_minor <= subtotal_minor`, `user_id IS NOT NULL OR guest_email IS NOT NULL`), `coupons` (`ends_at > starts_at`, `fixed_amount` requires `currency_code`), `payments` (`UNIQUE (provider, external_reference_id)` partial index), and `shipments` (`delivered_at >= shipped_at`).
4. Add an explicit PostgreSQL `SEQUENCE` for `orders.order_number` (`ORD-0001`).
5. Update `security-and-rls.md` to use `TO anon` / `TO authenticated` properly, add explicit `WITH CHECK` clauses, restrict `profiles` updates to `(full_name, phone)`, and replace direct `inventory_items` `SELECT` with a safe stock-status view.
6. Decide whether to defer `carts` / `cart_items` (recommended for prototype) or keep them.
