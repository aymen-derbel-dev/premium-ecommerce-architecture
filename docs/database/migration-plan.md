# Supabase Migration Plan (Phase 1 Analysis — Not Applied)

**Status:** Design & Migration Plan — **Nothing has been applied to Supabase.**  
**Target:** `ecommerce-dev` (PostgreSQL 17, Tunisia / TND Millimes / Stateless WhatsApp Purchasing)

---

## 1. Consistency Check & Resolutions

|  #  | Finding Across Docs vs. Final Rules                                                                                                                                                                                            | Resolution                                                                                                                                                                                                                                               |
| :-: | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|  1  | `docs/database/seed-data.md` still references the old 18-table model (`Payment: succeeded`, `inventory_reservations`, `Tax: 0`, `Status: paid`).                                                                               | Keep `supabase/seed.sql` strictly aligned with the 16-table TND/WhatsApp model (catalog, shipping methods, coupons only; no payments/reservations).                                                                                                      |
|  2  | `database-schema.md` / `database-workflows.md` list `orders.status` as `('confirmed','preparing','shipped','delivered','cancelled')`, whereas Prompt 8B specifies `('pending','confirmed','shipped','delivered','cancelled')`. | Standardize on `('pending','confirmed','shipped','delivered','cancelled')` (default `'pending'`) with DB-enforced state transitions.                                                                                                                     |
|  3  | `security-and-rls.md` grants `authenticated` customers `SELECT/INSERT` on `inquiries`, whereas Prompt 8B §12 specifies `inquiries` as an admin-only manual log.                                                                | Lock `inquiries` to `is_admin()` only (no `anon` or `customer` access).                                                                                                                                                                                  |
|  4  | `security-and-rls.md` allows admin `UPDATE` directly on `inventory_items`, which could let `inventory_items.available_quantity` drift from `inventory_movements`.                                                              | Maintain `inventory_items.available_quantity` **exclusively via an `AFTER INSERT` trigger on `inventory_movements`** (using `SELECT ... FOR UPDATE` and `CHECK (available_quantity >= 0)`). Admins adjust stock by inserting into `inventory_movements`. |
|  5  | `database-schema.md` lacks the Tunisian phone regex `^\+216[0-9]{8}$` on phone columns.                                                                                                                                        | Add `CHECK (phone ~ '^\+216[0-9]{8}$')` (allowing `NULL` only where the column is nullable: `profiles.phone`, `inquiries.contact_phone`).                                                                                                                |
|  6  | Scaffold contains empty 0-byte `0001_initial_schema.sql`, `0002_rls_policies.sql`, `0003_storage_policies.sql`.                                                                                                                | Leave `0003_storage_policies.sql` unused (no Storage/images in prototype) and author clean timestamped one-concern-per-file migrations in `supabase/migrations/`.                                                                                        |

_(No blocking contradictions found; proceeding to Phase 2 file authoring.)_

---

## 2. Table Dependency Graph & Migration Order

```mermaid
flowchart TD
    M1["01: Extensions, Types & Helpers\n(pgcrypto, enums, updated_at, is_admin)"] --> M2["02: Profiles & User Roles\n(profiles, user_roles, auth trigger)"]
    M2 --> M3["03: Addresses\n(addresses -> profiles)"]
    M1 --> M4["04: Catalog\n(categories, products, product_categories, product_variants)"]
    M4 --> M5["05: Inventory\n(inventory_items, inventory_movements + sync trigger)"]
    M1 --> M6["06: Coupons\n(coupons)"]
    M1 --> M7["07: Shipping Methods\n(shipping_methods)"]
    M2 --> M8["08: Orders & Order Items\n(orders, order_items, coupon_redemptions, state trigger)"]
    M4 --> M8
    M6 --> M8
    M7 --> M9["09: Shipments\n(shipments -> orders, shipping_methods)"]
    M8 --> M9
    M4 --> M10["10: Inquiries\n(inquiries -> auth.users, products, variants, orders)"]
    M8 --> M10
    M5 --> M11["11: Stock Status View\n(product_variant_stock_status)"]
    M11 --> M12["12: Grants & Default Privileges\n(REVOKE ALL, minimal GRANTs)"]
    M12 --> M13["13: RLS Enable & Policies\n(default-deny + explicit policies)"]
```

**Migration Split (One Concern Per File):**

1. `20261216190001_extensions_and_helpers.sql` — `pgcrypto`, domain `CHECK`/enum types, `set_updated_at()`, `is_admin()`.
2. `20261216190002_profiles_and_roles.sql` — `profiles`, `user_roles`, `handle_new_user()` trigger on `auth.users`.
3. `20261216190003_addresses.sql` — `addresses` (Tunisian governorate/delegation/locality + extensible `country_code`).
4. `20261216190004_catalog.sql` — `categories`, `products`, `product_categories`, `product_variants`.
5. `20261216190005_inventory.sql` — `inventory_items`, `inventory_movements`, trigger maintaining `available_quantity`.
6. `20261216190006_coupons.sql` — `coupons` (percentage or fixed TND millimes).
7. `20261216190007_shipping_methods.sql` — `shipping_methods`.
8. `20261216190008_orders_and_items.sql` — `order_number_seq`, `orders`, `order_items`, `coupon_redemptions`, order state-transition trigger.
9. `20261216190009_shipments.sql` — `shipments`.
10. `20261216190010_inquiries.sql` — `inquiry_number_seq`, `inquiries` (admin-only manual log).
11. `20261216190011_stock_status_view.sql` — `product_variant_stock_status` view.
12. `20261216190012_grants.sql` — `REVOKE ALL` + minimal explicit `GRANT`s + `ALTER DEFAULT PRIVILEGES`.
13. `20261216190013_rls_policies.sql` — `ENABLE ROW LEVEL SECURITY` on all 16 tables + explicit policies.

---

## 3. Table-by-Table Specification & Query-Aligned Indexes

- **`profiles`:** `id uuid PK REFERENCES auth.users(id) ON DELETE CASCADE`, `email text NOT NULL`, `full_name text`, `phone text CHECK (phone IS NULL OR phone ~ '^\+216[0-9]{8}$')`, `status text NOT NULL DEFAULT 'active' CHECK (IN ('active','suspended','deactivated'))`, `created_at`, `updated_at`. Index: `UNIQUE (lower(email))`.
- **`user_roles`:** `id uuid PK`, `user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`, `role text NOT NULL CHECK (IN ('customer','admin'))`, `created_at`. `UNIQUE (user_id, role)`. Index: `(user_id)`.
- **`addresses`:** `id uuid PK`, `user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE`, `address_type ('shipping'|'billing'|'both')`, `recipient_name`, `governorate`, `delegation`, `locality`, `line1`, `line2`, `postal_code`, `country_code char(2) DEFAULT 'TN'`, `phone CHECK (phone ~ '^\+216[0-9]{8}$')`, `is_default_shipping`, `is_default_billing`, `created_at`, `updated_at`. Index: `(user_id)`.
- **`categories`:** `id uuid PK`, `name`, `slug UNIQUE`, `description`, `parent_id uuid REFERENCES categories(id) ON DELETE SET NULL`, `is_active`, `sort_order`, `created_at`, `updated_at`. Indexes: `(parent_id)`, `(is_active, sort_order)`.
- **`products`:** `id uuid PK`, `name`, `slug UNIQUE`, `description`, `product_type ('physical'|'digital')`, `status ('draft'|'active'|'archived')`, `currency_code char(3) NOT NULL DEFAULT 'TND' CHECK (currency_code = 'TND')`, `base_price_minor integer NOT NULL CHECK (base_price_minor >= 0)`, `deleted_at`, `created_at`, `updated_at`. Partial index: `(status) WHERE deleted_at IS NULL`.
- **`product_categories`:** `product_id REFERENCES products(id) ON DELETE CASCADE`, `category_id REFERENCES categories(id) ON DELETE CASCADE`, `PK (product_id, category_id)`. Index: `(category_id)`.
- **`product_variants`:** `id uuid PK`, `product_id REFERENCES products(id) ON DELETE CASCADE`, `sku`, `title`, `options jsonb CHECK (jsonb_typeof(options) = 'object')`, `price_minor integer CHECK (>= 0)`, `currency_code char(3) DEFAULT 'TND' CHECK (currency_code = 'TND')`, `is_active`, `requires_shipping`, `weight_grams CHECK (>= 0)`, `deleted_at`, `created_at`, `updated_at`. Indexes: `UNIQUE (sku) WHERE deleted_at IS NULL`, `UNIQUE (product_id, options) WHERE deleted_at IS NULL`, `(product_id)`.
- **`inventory_items`:** `variant_id uuid PK REFERENCES product_variants(id) ON DELETE CASCADE`, `available_quantity integer NOT NULL DEFAULT 0 CHECK (available_quantity >= 0)`, `low_stock_threshold integer NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0)`, `track_inventory boolean NOT NULL DEFAULT true`, `updated_at`.
- **`inventory_movements`:** `id uuid PK`, `variant_id REFERENCES product_variants(id) ON DELETE RESTRICT`, `movement_type ('restock'|'order_deduction'|'order_restock'|'adjustment')`, `quantity_delta integer NOT NULL CHECK (quantity_delta <> 0)`, `reference_type`, `reference_id`, `actor_user_id REFERENCES auth.users(id) ON DELETE SET NULL`, `note`, `created_at`. Indexes: `(variant_id, created_at DESC)`, `(actor_user_id)`.
- **`coupons`:** `id uuid PK`, `code UNIQUE`, `discount_type ('percentage'|'fixed_amount')`, `discount_value CHECK (> 0)`, `currency_code char(3) CHECK (currency_code IS NULL OR currency_code = 'TND')`, `min_order_minor CHECK (>= 0)`, `max_uses CHECK (> 0)`, `uses_count CHECK (>= 0)`, `starts_at`, `ends_at`, `is_active`, `created_at`, `updated_at`.
- **`shipping_methods`:** `id uuid PK`, `code UNIQUE`, `name`, `description`, `price_minor CHECK (>= 0)`, `currency_code char(3) DEFAULT 'TND' CHECK (currency_code = 'TND')`, `is_active`, `created_at`, `updated_at`.
- **`orders`:** `id uuid PK`, `order_number UNIQUE` (`ORD-0001`), `user_id REFERENCES auth.users(id) ON DELETE SET NULL`, `customer_name`, `customer_phone CHECK (customer_phone ~ '^\+216[0-9]{8}$')`, `customer_email`, `status ('pending'|'confirmed'|'shipped'|'delivered'|'cancelled')`, `manual_payment_note`, `currency_code char(3) DEFAULT 'TND' CHECK (currency_code = 'TND')`, `subtotal_minor`, `discount_minor`, `shipping_minor`, `total_minor` (`CHECK (total_minor = subtotal_minor - discount_minor + shipping_minor)`), `shipping_method_name_snapshot`, `shipping_address_snapshot jsonb`, `coupon_code_snapshot`, `admin_notes`, `placed_at`, `updated_at`. Indexes: `(user_id, placed_at DESC)`, `(status)`.
- **`order_items`:** `id uuid PK`, `order_id REFERENCES orders(id) ON DELETE CASCADE`, `product_id REFERENCES products(id) ON DELETE SET NULL`, `variant_id REFERENCES product_variants(id) ON DELETE SET NULL`, `sku_snapshot`, `product_name_snapshot`, `variant_title_snapshot`, `variant_options_snapshot jsonb`, `product_type_snapshot`, `unit_price_minor`, `quantity`, `line_total_minor CHECK (= unit_price_minor * quantity)`, `created_at`. Indexes: `(order_id)`, `(product_id)`, `(variant_id)`.
- **`coupon_redemptions`:** `id uuid PK`, `coupon_id REFERENCES coupons(id) ON DELETE RESTRICT`, `order_id UNIQUE REFERENCES orders(id) ON DELETE CASCADE`, `user_id REFERENCES auth.users(id) ON DELETE SET NULL`, `discount_applied_minor`, `created_at`. Indexes: `(coupon_id, user_id)`, `(user_id)`.
- **`shipments`:** `id uuid PK`, `order_id REFERENCES orders(id) ON DELETE RESTRICT`, `shipping_method_id REFERENCES shipping_methods(id) ON DELETE SET NULL`, `shipping_method_name_snapshot`, `status ('pending'|'packed'|'shipped'|'in_transit'|'delivered'|'failed'|'returned')`, `carrier`, `tracking_number`, `shipped_at`, `delivered_at`, `created_at`, `updated_at`. Indexes: `(order_id)`, `(shipping_method_id)`.
- **`inquiries`:** `id uuid PK`, `inquiry_number UNIQUE` (`INQ-0001`), `user_id REFERENCES auth.users(id) ON DELETE SET NULL`, `customer_name`, `contact_phone CHECK (contact_phone IS NULL OR contact_phone ~ '^\+216[0-9]{8}$')`, `contact_email`, `product_id REFERENCES products(id) ON DELETE SET NULL`, `variant_id REFERENCES product_variants(id) ON DELETE SET NULL`, `sku_snapshot`, `product_name_snapshot`, `variant_title_snapshot`, `requested_quantity CHECK (> 0)`, `message_text`, `status ('new'|'contacted'|'negotiating'|'converted'|'closed')`, `admin_notes`, `converted_order_id REFERENCES orders(id) ON DELETE SET NULL`, `created_at`, `updated_at`. Indexes: `(status, created_at DESC)`, `(user_id)`, `(product_id)`, `(variant_id)`, `(converted_order_id)`.

---

## 4. Money, Orders & Inventory Contracts

- **Money Model:** Integer **millimes** (`1 TND = 1000`), `CHECK (>= 0)`, `currency_code = 'TND'`, tax-inclusive. `orders` enforces `total_minor = subtotal_minor - discount_minor + shipping_minor`.
- **Order Numbering & Transitions:** `order_number_seq` generates `ORD-0001`+. `BEFORE UPDATE` trigger enforces: `pending -> confirmed | cancelled`, `confirmed -> shipped | cancelled`, `shipped -> delivered`. `delivered` and `cancelled` are terminal.
- **Inventory & Idempotent Admin Confirm/Cancel RPC Contract (for Admin Prompt):**
  - Stock changes **only** by inserting into `inventory_movements`; an `AFTER INSERT` trigger locks `inventory_items` (`FOR UPDATE`), applies `quantity_delta`, and relies on `CHECK (available_quantity >= 0)` to abort negative stock.
  - **Admin Confirm RPC (`confirm_order(p_order_id uuid)`):** Locks `orders` row `FOR UPDATE`. If `status = 'confirmed'`, returns idempotently without re-deducting. If `status = 'pending'`, locks `inventory_items` (`ORDER BY variant_id ASC FOR UPDATE`), inserts `'order_deduction'` movements (`-quantity`), and updates `orders.status = 'confirmed'`.
  - **Admin Cancel RPC (`cancel_order(p_order_id uuid)`):** Locks `orders` row `FOR UPDATE`. If `status = 'cancelled'`, returns idempotently. If `status = 'confirmed'`, inserts `'order_restock'` movements (`+quantity`); if `status = 'pending'`, cancels without restocking.
  - _(Note: Confirm/Cancel RPCs are documented here for the Admin phase per Prompt 8B §6; only the inventory sync trigger and order state-transition trigger are included in these schema migrations.)_

---

## 5. Auth, Profile Trigger, Privileges & Stock View

- **Auth & Roles:** `is_admin()` takes zero arguments, is `SECURITY DEFINER`, `SET search_path = ''`, and reads only `public.user_roles` for `(SELECT auth.uid())` (never `user_metadata`). `user_roles` has **zero** `INSERT`/`UPDATE`/`DELETE` grants or policies for `anon`/`authenticated`.
- **Profile Auto-Creation Trigger (`handle_new_user()`):** `SECURITY DEFINER`, `SET search_path = ''`, inserts `(id, email)` into `public.profiles` and `(user_id, 'customer')` into `public.user_roles`. **Never** reads `role`, `status`, or permissions from `raw_user_meta_data`.
- **Supabase Default-Privileges Trap:** Supabase sets `ALTER DEFAULT PRIVILEGES` granting `ALL` on new tables/functions/sequences in `public` to `anon` and `authenticated`. Migration `12` explicitly runs `REVOKE ALL` on all tables, sequences, and functions in `public` from `PUBLIC`, `anon`, and `authenticated`, alters default privileges, and grants only the minimum required (`SELECT`/`INSERT`/`UPDATE`/`DELETE` per role, backed by RLS).
- **`product_variant_stock_status` View Decision:** Exposes `(variant_id, product_id, stock_status)` where `stock_status` is `'in_stock' | 'low_stock' | 'out_of_stock'` (never raw quantities), filtered to active non-deleted products/variants. Because `anon` cannot `SELECT` `inventory_items`, the view runs with default **view-owner (`security_invoker = false`)** privileges (`postgres`) rather than `security_invoker = true`. _Trade-off:_ Supabase Security Advisor will flag a `security_definer_view` warning; this is intentional and safe because the view exposes only a 3-state enum for active catalog items and zero PII or exact quantities.

---

## 6. Policy Matrix (Default Deny on All 16 Tables)

| Table                                   | `anon`                                                                | `authenticated` (Customer)                            | `authenticated` (Admin via `is_admin()`)       |
| :-------------------------------------- | :-------------------------------------------------------------------- | :---------------------------------------------------- | :--------------------------------------------- |
| `profiles`                              | None                                                                  | `SELECT` own; `UPDATE (full_name, phone)` own         | `SELECT`, `UPDATE` all                         |
| `user_roles`                            | None                                                                  | `SELECT` own                                          | `SELECT` all                                   |
| `addresses`                             | None                                                                  | `SELECT`/`INSERT`/`UPDATE`/`DELETE` own               | `SELECT` all                                   |
| `categories`                            | `SELECT` (`is_active = true`)                                         | `SELECT` (`is_active = true`)                         | `ALL`                                          |
| `products`                              | `SELECT` (`status = 'active' AND deleted_at IS NULL`)                 | `SELECT` (`status = 'active' AND deleted_at IS NULL`) | `ALL`                                          |
| `product_categories`                    | `SELECT` (active product)                                             | `SELECT` (active product)                             | `ALL`                                          |
| `product_variants`                      | `SELECT` (`is_active = true AND deleted_at IS NULL` + active product) | `SELECT` (same)                                       | `ALL`                                          |
| `inventory_items`                       | None _(use view)_                                                     | None _(use view)_                                     | `SELECT` (mutations via `inventory_movements`) |
| `inventory_movements`                   | None                                                                  | None                                                  | `SELECT`, `INSERT`                             |
| `coupons`                               | None                                                                  | None                                                  | `SELECT`, `INSERT`, `UPDATE` (no `DELETE`)     |
| `shipping_methods`                      | `SELECT` (`is_active = true`)                                         | `SELECT` (`is_active = true`)                         | `ALL`                                          |
| `orders`                                | None                                                                  | `SELECT` own (`user_id = auth.uid()`)                 | `SELECT`, `INSERT`, `UPDATE` (no `DELETE`)     |
| `order_items`                           | None                                                                  | `SELECT` via own `orders`                             | `SELECT`, `INSERT` (immutable)                 |
| `coupon_redemptions`                    | None                                                                  | `SELECT` own                                          | `SELECT`, `INSERT` (immutable)                 |
| `shipments`                             | None                                                                  | `SELECT` via own `orders`                             | `SELECT`, `INSERT`, `UPDATE` (no `DELETE`)     |
| `inquiries`                             | None                                                                  | None                                                  | `ALL`                                          |
| `product_variant_stock_status` _(view)_ | `SELECT` (active items, 3-state enum only)                            | `SELECT` (active items, 3-state enum only)            | `SELECT`                                       |

---

## 7. Seed Strategy, Risks & Open Decisions

- **Seed Strategy:** `supabase/seed.sql` seeds only dev catalog (`Category A`/`B`, `Product 01`..`05`, `SKU-0001`..`0007`, `Size S/M/L`, `Color 1/2`), `shipping_methods`, and `coupons` (idempotent `ON CONFLICT DO NOTHING`). Because `profiles` references `auth.users(id)`, customers and orders are created only as rolled-back in-transaction fixtures inside `supabase/tests/rls.test.sql`.
- **Open Decisions:** Confirm whether `inquiries` should remain admin-only permanently or allow `anon` contact-form inserts later via a rate-limited Server Action, and confirm `low_stock_threshold` default (`5`). _(Both confirmed in Prompt 8C: `inquiries` stays admin-only, `low_stock_threshold = 5`.)_

---

## 8. Prompt 8B 14-Section Completeness Check

|  #  | Required Section (Prompt 8B)                                                                    | Status in `migration-plan.md`     |
| :-: | :---------------------------------------------------------------------------------------------- | :-------------------------------- |
|  1  | Consistency check & resolutions                                                                 | `PRESENT` (§1)                    |
|  2  | Table dependency graph (Mermaid) & migration order                                              | `PRESENT` (§2)                    |
|  3  | Per-table columns, types, PK/FK, ON DELETE, constraints, indexes                                | `PRESENT` (§3)                    |
|  4  | Money model (`millimes`, `'TND'`, `total` CHECK, snapshots)                                     | `PRESENT` (§4)                    |
|  5  | Orders (`ORD-0001` sequence, guest orders, state transitions)                                   | `PRESENT` (§4)                    |
|  6  | Inventory model (`inventory_movements`, negative prevention, RPC contract)                      | `PRESENT` (§4)                    |
|  7  | Auth & authorization model (`user_roles`, `is_admin()`)                                         | `PRESENT` (§5)                    |
|  8  | Profile auto-creation trigger (`handle_new_user()`)                                             | `PRESENT` (§5)                    |
|  9  | Privilege model (`REVOKE ALL`, minimal `GRANT`s, default-privileges trap)                       | `PRESENT` (§5)                    |
| 10  | `product_variant_stock_status` view (columns, ownership vs `security_invoker`, advisor warning) | `PRESENT` (§5)                    |
| 11  | Policy matrix (all tables + view × `anon` / `customer` / `admin`)                               | `PRESENT` (§6, updated with view) |
| 12  | `inquiries` table recommendation                                                                | `PRESENT` (§7 + §1 item 3)        |
| 13  | Seed strategy (`dev-only`, no `auth.users` deps in SQL seed)                                    | `PRESENT` (§7)                    |
| 14  | Risks, assumptions, and open decisions                                                          | `PRESENT` (§7)                    |
