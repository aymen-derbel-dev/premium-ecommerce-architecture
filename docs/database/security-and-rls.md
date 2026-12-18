# Security & Row-Level Security (RLS) Matrix (Design Only — WhatsApp Model)

**Status:** Design Specification — **No policies or DDL have been executed.**

---

## 1. Roles & Security Boundaries

- **Supabase Database Roles:** `anon`, `authenticated`, `service_role` (server-only, never in browser).
- **Application Roles (`user_roles`):** `'customer'` (default) and `'admin'` (checked via zero-arg `public.is_admin()`).
- **Default-Deny RLS:** Enabled on all 16 tables.
- **No Payment Secrets or Payment Webhooks:** All payment-provider keys, webhook secrets, and payment tables are removed.
- **WhatsApp Privacy & Statelessness:** `NEXT_PUBLIC_WHATSAPP_NUMBER` (`21650556294`) is a public store contact number (not a secret). WhatsApp clicks are stateless and never write to the database or trigger analytics tracking.
- **Public Browsing Without Auth:** `anon` can read active `products`, `categories`, `product_variants`, `shipping_methods`, and `product_variant_stock_status` without signing in. Customer accounts remain optional.
- **Safe Public Stock Status:** `inventory_items` is hidden from `anon` and non-admin `authenticated` users; public catalog queries read the restricted `product_variant_stock_status` view (`'in_stock' | 'low_stock' | 'out_of_stock'`).

---

## 2. Table-by-Table RLS Policy Matrix (16 Tables)

|  #  | Table                 | RLS | `TO anon`                                             | `TO authenticated` (Customer: `!is_admin()`)                                                         | `TO authenticated` (Admin: `is_admin()`) | Trusted Server / `service_role` |
| :-: | :-------------------- | :-: | :---------------------------------------------------- | :--------------------------------------------------------------------------------------------------- | :--------------------------------------- | :------------------------------ |
|  1  | `profiles`            | Yes | None                                                  | `SELECT` (`id = auth.uid()`); `UPDATE (full_name, phone)` (`USING` & `WITH CHECK` `id = auth.uid()`) | `SELECT`, `UPDATE`                       | `INSERT` on signup trigger      |
|  2  | `user_roles`          | Yes | None                                                  | `SELECT` (`user_id = auth.uid()`)                                                                    | `SELECT`                                 | `INSERT`/`UPDATE`/`DELETE` only |
|  3  | `addresses`           | Yes | None                                                  | `SELECT`, `INSERT`, `UPDATE`, `DELETE` (`USING` & `WITH CHECK` `user_id = auth.uid()`)               | `SELECT`                                 | —                               |
|  4  | `categories`          | Yes | `SELECT` (`is_active = true`)                         | `SELECT` (`is_active = true`)                                                                        | `ALL` (`is_admin()`)                     | —                               |
|  5  | `products`            | Yes | `SELECT` (`status = 'active' AND deleted_at IS NULL`) | `SELECT` (`status = 'active' AND deleted_at IS NULL`)                                                | `ALL` (`is_admin()`)                     | —                               |
|  6  | `product_categories`  | Yes | `SELECT` (active product)                             | `SELECT` (active product)                                                                            | `ALL` (`is_admin()`)                     | —                               |
|  7  | `product_variants`    | Yes | `SELECT` (`is_active = true AND deleted_at IS NULL`)  | `SELECT` (`is_active = true AND deleted_at IS NULL`)                                                 | `ALL` (`is_admin()`)                     | —                               |
|  8  | `inventory_items`     | Yes | **None** _(use `product_variant_stock_status` view)_  | **None** _(use `product_variant_stock_status` view)_                                                 | `SELECT`, `UPDATE` (`is_admin()`)        | Atomic deduct / restock RPCs    |
|  9  | `inventory_movements` | Yes | None                                                  | None                                                                                                 | `SELECT`, `INSERT` (`is_admin()`)        | Stock RPCs                      |
| 10  | `coupons`             | Yes | None                                                  | None                                                                                                 | `ALL` (`is_admin()`)                     | Server-side validation RPC      |
| 11  | `coupon_redemptions`  | Yes | None                                                  | `SELECT` (`user_id = auth.uid()`)                                                                    | `SELECT` (`is_admin()`)                  | Admin order creation RPC        |
| 12  | `inquiries`           | Yes | None                                                  | None _(admin-only manual log)_                                                                       | `ALL` (`is_admin()`)                     | —                               |
| 13  | `orders`              | Yes | None                                                  | `SELECT` own (`user_id = auth.uid()`)                                                                | `ALL` (`is_admin()`)                     | Admin order creation RPC        |
| 14  | `order_items`         | Yes | None                                                  | `SELECT` via parent `orders.user_id = auth.uid()`                                                    | `ALL` (`is_admin()`)                     | Admin order creation RPC        |
| 15  | `shipping_methods`    | Yes | `SELECT` (`is_active = true`)                         | `SELECT` (`is_active = true`)                                                                        | `ALL` (`is_admin()`)                     | —                               |
| 16  | `shipments`           | Yes | None                                                  | `SELECT` via parent `orders.user_id = auth.uid()`                                                    | `ALL` (`is_admin()`)                     | —                               |
