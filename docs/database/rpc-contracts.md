# Order & Inventory RPC Contracts (Prompt 8D — Part B0)

**Status:** Design & Contract Specification — **Nothing has been applied to Supabase.**

---

## 1. Current `inventory_movements` Structure (`20261216190005_inventory.sql:17-28`)

- **Columns:** `id uuid PK`, `variant_id uuid NOT NULL`, `movement_type text NOT NULL`, `quantity_delta integer NOT NULL CHECK (quantity_delta <> 0)`, `reference_type text`, `reference_id uuid`, `actor_user_id uuid`, `note text`, `created_at timestamptz NOT NULL DEFAULT now()`.
- **Allowed `movement_type` values:** `'restock'`, `'order_deduction'`, `'order_restock'`, `'adjustment'`.
- **Order-Item Reference Addition:** Because `20261216190005_inventory.sql` executes before `20261216190008_orders_and_items.sql` (avoiding forward references), `20261216190008_orders_and_items.sql` adds:
  - `order_item_id uuid REFERENCES public.order_items(id) ON DELETE SET NULL` on `public.inventory_movements` (with index `idx_inventory_movements_order_item_id`).
  - Partial unique index `idx_inventory_movements_order_item_type ON public.inventory_movements (order_item_id, movement_type) WHERE order_item_id IS NOT NULL AND movement_type IN ('order_deduction', 'order_restock')` for DB-level idempotency.

---

## 2. Current Transition Trigger & Chosen Guard Mechanism (B3)

- **Current Trigger (`20261216190008_orders_and_items.sql`):** `enforce_order_state_transition()` runs `BEFORE UPDATE` on `public.orders`. It enforces `pending -> confirmed | cancelled`, `confirmed -> shipped | cancelled`, `shipped -> delivered`, and keeps `order_number` always immutable and money columns (`currency_code`, `subtotal_minor`, `discount_minor`, `shipping_minor`, `total_minor`) immutable once `OLD.status <> 'pending'`.
- **Guard Mechanism Comparison:**
  - _(a) Column-level `UPDATE` grants excluding `status`:_ Rejected because it would also block admins from setting `'shipped'` and `'delivered'` via plain `UPDATE`, requiring additional unapproved RPCs.
  - _(b) `current_user` check inside `enforce_order_state_transition()`:_ **Chosen.** Inside `SECURITY DEFINER` RPCs (`confirm_order`, `cancel_order`), `current_user` is the function owner (e.g. `postgres` / `supabase_admin`), whereas for direct PostgREST/client `UPDATE`s `current_user` is `'authenticated'` (or `'anon'`). Rejecting `NEW.status IN ('confirmed', 'cancelled')` when `current_user IN ('anon', 'authenticated')` prevents any client from bypassing stock movements while allowing `'shipped'` and `'delivered'` via plain admin `UPDATE`.
  - _(c) `set_config` session setting:_ Rejected because any authenticated session can call `set_config()`.

---

## 3. RPC Specifications (`20261216190014_order_rpcs.sql`)

### A. `public.confirm_order(p_order_id uuid) RETURNS jsonb`

- **Security:** `SECURITY DEFINER`, `SET search_path = ''`, `REVOKE ALL FROM PUBLIC, anon`, `GRANT EXECUTE TO authenticated`.
- **Authorization:** First check `(SELECT public.is_admin())`; if false, `RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'`.
- **Locking & Idempotency:** `SELECT * FROM public.orders WHERE id = p_order_id FOR UPDATE;`
  - Not found -> `RAISE EXCEPTION 'order_not_found'`.
  - `status = 'confirmed'` -> return `jsonb_build_object('order_id', p_order_id, 'status', 'confirmed', 'changed', false)`.
  - `status <> 'pending'` -> `RAISE EXCEPTION 'invalid_status'`.
- **Inventory & Coupon Execution:**
  - Loop `order_items` joined with `product_variants` and `inventory_items` **`ORDER BY oi.variant_id ASC, oi.id ASC`** (deterministic lock order prevents deadlocks across concurrent `confirm_order` calls; _concurrency is argued statically here and not executed_).
  - Require `v_item_count > 0` (`'empty_order'`) and `v_items_subtotal = orders.subtotal_minor` (`'subtotal_mismatch'`).
  - If `track_inventory = true`, insert `inventory_movements` (`movement_type = 'order_deduction'`, `quantity_delta = -oi.quantity`, `order_item_id = oi.id`, `actor_user_id = (SELECT auth.uid())`). Catch `check_violation` on `available_quantity >= 0` and re-raise `'insufficient_stock: ' || oi.sku_snapshot` (rolling back the entire transaction).
  - If `orders.coupon_code_snapshot IS NOT NULL`, lock `coupons` `FOR UPDATE`, verify `is_active`, date window, `min_order_minor`, `max_uses`, verify `orders.discount_minor` matches server-calculated `discount_type`/`discount_value` (`'coupon_discount_mismatch'`), insert `coupon_redemptions` (`ON CONFLICT (order_id) DO NOTHING`), and increment `uses_count` — otherwise raise `'coupon_invalid'`.
  - Update `orders` (`status = 'confirmed'`, `confirmed_at = now()`) and return `{ order_id, status: 'confirmed', changed: true }`.

### B. `public.cancel_order(p_order_id uuid, p_reason text, p_restore_coupon boolean DEFAULT false) RETURNS jsonb` (`20261216190017_whatsapp_first_alignment.sql`)

- **Security & Validation:** Same `is_admin()` check (`42501`). Validate `p_reason` trimmed length between `3` and `500` chars (else `'invalid_reason'`).
- **Locking & Idempotency:** `SELECT * FROM public.orders WHERE id = p_order_id FOR UPDATE;`
  - Not found -> `'order_not_found'`.
  - `status = 'cancelled'` -> return `{ order_id, status: 'cancelled', changed: false, coupon_restored: false }`.
  - `status IN ('shipped', 'delivered')` -> `'invalid_status'`.
  - `status = 'confirmed'` -> for each `order_items` row that has an `'order_deduction'` movement, insert `'order_restock'` (`+oi.quantity`, `order_item_id = oi.id`).
  - **Explicit Coupon Restoration:** Only when `p_restore_coupon = true`, delete the `coupon_redemptions` row for `p_order_id`, decrement `coupons.uses_count = GREATEST(0, uses_count - 1)`, and insert a `'coupon_restored'` entry in `audit_logs`.
  - Update `orders` (`status = 'cancelled'`, `cancelled_at = now()`, `cancel_reason = trim(p_reason)`) and return `{ order_id, status: 'cancelled', changed: true, coupon_restored }`.

---

## 4. Coupon Concurrency & Redemption Integrity (Prompt 10B.2)

- **Row-Level Lock:** `confirm_order` executes `SELECT * INTO v_coupon FROM public.coupons WHERE code = v_order.coupon_code_snapshot FOR UPDATE;` (`14:99-103`) on the `UNIQUE` `code` index, serializing concurrent confirmations using the same coupon.
- **Atomic Limit & Idempotency:** `coupons` enforces `CHECK (max_uses IS NULL OR uses_count <= max_uses)` (`06:21-22`), `coupon_redemptions` enforces `UNIQUE (order_id)` (`08:143`), and `confirm_order` increments `uses_count` only when the `INSERT INTO coupon_redemptions ... ON CONFLICT (order_id) DO NOTHING` succeeds (`14:128-136`).
- **Direct-Write Hardening:** `12_grants.sql:39-40` restricts `coupons` `UPDATE` to non-counter columns (excluding `uses_count`) and revokes `INSERT` on `coupon_redemptions` from `anon`/`authenticated` (`13_rls_policies.sql:208-215`), ensuring only `confirm_order` (`SECURITY DEFINER`) can record redemptions or increment `uses_count`.
- **Static Verification Limitation:** Genuine multi-session concurrency cannot be tested inside a single-transaction SQL script (`rls.test.sql`) and remains unexecuted until applied.

---

## 5. Customer Checkout & Self-Cancel RPCs (`20261216190016_checkout_rpc.sql`, Prompt 10D & 10D.1)

- **`public.place_order(p_items jsonb, p_shipping_address_id uuid, p_shipping_method_id uuid, p_coupon_code text, p_idempotency_key text)` (`SECURITY DEFINER`, `SET search_path = ''`, `GRANT EXECUTE TO authenticated`):**
  - Requires authenticated `(SELECT auth.uid())`, strictly validates every `p_items` JSONB element (`1..50` items, valid UUID `variant_id`, integer `quantity` `1..99` per element and aggregated), validates `p_shipping_address_id` ownership (`addresses.user_id = auth.uid()`), locks `inventory_items` deterministically (`ORDER BY variant_id ASC`, failing closed if a `requires_shipping` variant lacks an inventory row), checks active products/variants, checks stock availability, validates optional `shipping_methods` and `coupons`, recomputes `subtotal_minor`, `discount_minor`, `shipping_minor`, and `total_minor` strictly from DB records, enforces `UNIQUE (user_id, idempotency_key)` with SHA-256 canonical `idempotency_payload_hash` verification (raising `'idempotency_key_conflict'` if reused with a different payload), and inserts `orders` (`status = 'pending'`) + `order_items` snapshots atomically.
  - **Concurrency Note:** `place_order` creates `'pending'` orders without deducting `inventory_items.available_quantity` (deduction occurs in admin `confirm_order`). Two concurrent `place_order` calls for the last unit can both create `'pending'` orders, and `confirm_order` prevents overselling at confirmation time. Multi-session concurrency has not been runtime-tested.
- **`public.cancel_own_order(p_order_id uuid, p_reason text)` (`SECURITY DEFINER`, `SET search_path = ''`, `GRANT EXECUTE TO authenticated`):**
  - Allows the owning customer (`orders.user_id = auth.uid()`) to cancel their own `'pending'` order (no stock movements exist prior to admin `confirm_order`). Rejects `'confirmed'`, `'shipped'`, and `'delivered'` with `'invalid_status'`.

---

## 6. Open Decisions

- Returns/exchanges workflow for `'shipped'` or `'delivered'` orders (currently out of scope; `cancel_order` rejects them with `'invalid_status'`).
- Whether cancelling a confirmed order via `cancel_order` should restore `coupons.uses_count` and remove/mark `coupon_redemptions`.
