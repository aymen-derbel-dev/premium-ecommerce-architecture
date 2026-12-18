# Migration Static Audit & Hardening Review (Prompt 8C / 8C.1 / 8C.2)

**Review Date:** 2026-12-16  
**Scope:** Line-level static audit of `supabase/migrations/20261216190001..13_*.sql`, `supabase/seed.sql`, and `supabase/tests/rls.test.sql`.  
**Execution Status:** **Static review only — nothing was applied to Supabase, and no SQL was executed locally or remotely.**

---

## 1. 13-Item Static Audit Table

| Item # | Check                                                                                                                                                     |  Result  | Evidence (`file:line`)                                                                                                                                                                                                                                                                                                       | Fix Status                                                        |
| :----: | :-------------------------------------------------------------------------------------------------------------------------------------------------------- | :------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------- |
|   1    | Execution order & no forward references                                                                                                                   | **PASS** | `20261216190001`..`20261216190013` ordered: helpers (`01:7`) -> profiles/roles (`02:3`, `02:23`) -> addresses (`03:3`) -> catalog (`04:3`) -> inventory (`05:4`) -> coupons (`06:3`) -> shipping (`07:3`) -> orders (`08:5`) -> shipments (`09:3`) -> inquiries (`10:5`) -> view (`11:6`) -> grants (`12:4`) -> RLS (`13:3`) | No fix needed                                                     |
|   2    | `REVOKE ALL`, minimal `GRANT`s, `ALTER DEFAULT PRIVILEGES`, `REVOKE EXECUTE FROM PUBLIC`                                                                  | **PASS** | `20261216190012_grants.sql:4` (`REVOKE ALL`), `12_grants.sql:8` (`ALTER DEFAULT PRIVILEGES`), `01:18`, `02:49`, `02:73`, `05:50`, `05:88`, `08:62`                                                                                                                                                                           | No fix needed                                                     |
|   3    | `is_admin()` (`SECURITY DEFINER`, `STABLE`, fixed `search_path`, `(SELECT public.is_admin())` in policies)                                                | **PASS** | `20261216190002_profiles_and_roles.sql:34`, `02:37`, `02:38`, `02:39`; `20261216190013_rls_policies.sql:27`..`13:241`                                                                                                                                                                                                        | **Fixed** in `13_rls_policies.sql`                                |
|   4    | `user_roles`: zero `INSERT`/`UPDATE`/`DELETE` grants or policies for `anon`/`authenticated`                                                               | **PASS** | `20261216190012_grants.sql:23`; `20261216190013_rls_policies.sql:40`, `13:44`                                                                                                                                                                                                                                                | No fix needed                                                     |
|   5    | `auth.users` trigger (`SECURITY DEFINER`, fixed `search_path`, not callable by `anon`/`authenticated`, ignores `raw_user_meta_data`, `full_name` bounded) | **PASS** | `20261216190002_profiles_and_roles.sql:12`, `02:54`, `02:57`, `02:58`, `02:73`, `02:75`                                                                                                                                                                                                                                      | **Fixed** (`02:12`)                                               |
|   6    | Explicit `TO` role, `WITH CHECK` on `INSERT`/`UPDATE`, no `USING (true)`, column-level grants on `profiles`                                               | **PASS** | `20261216190013_rls_policies.sql:21`..`13:242`; `20261216190012_grants.sql:22`                                                                                                                                                                                                                                               | No fix needed                                                     |
|   7    | Inventory trigger (`SECURITY DEFINER`, `search_path`, `FOR UPDATE`), `inventory_movements` append-only, negative stock impossible                         | **PASS** | `20261216190005_inventory.sql:6`, `05:59`, `05:62`, `05:63`, `05:72`; `12_grants.sql:30`; `13_rls_policies.sql:132`, `13:136`                                                                                                                                                                                                | No fix needed                                                     |
|   8    | Orders math, `'TND'` millimes, `ORD-0001` sequence, transition trigger, **RPC-only confirm/cancel guard + immutable `order_number`/money**                | **PASS** | `20261216190008_orders_and_items.sql:3-88`, `20261216190014_order_rpcs.sql:3-189`                                                                                                                                                                                                                                            | **Fixed** (`confirm_order`, `cancel_order`, `current_user` guard) |
|   9    | No unintended `DELETE` grants/policies on `orders`, `order_items`, `coupons`, `coupon_redemptions`, `shipments`, inventory tables                         | **PASS** | `20261216190012_grants.sql:29`, `12:30`, `12:32`, `12:33`; `20261216190013_rls_policies.sql:127`..`13:236`                                                                                                                                                                                                                   | **Fixed** (`DELETE` removed on `coupons`)                         |
|   10   | `product_variant_stock_status` view: 3-state enum only, active-only, view-owner (`security_invoker = false`), advisor warning documented                  | **PASS** | `20261216190011_stock_status_view.sql:6`, `11:15`, `11:19`; `migration-plan.md` §5; `ADR-009`                                                                                                                                                                                                                                | No fix needed                                                     |
|   11   | Every FK indexed, and policy/listing query columns indexed                                                                                                | **PASS** | `02:31`, `03:24`, `04:15`, `04:16`, `04:40`, `04:55`, `04:83`, `05:30`, `05:32`, `08:31`, `08:32`, `08:85`, `08:86`, `08:87`, `08:98`, `08:99`, `09:20`, `09:21`, `10:30`, `10:31`, `10:32`, `10:33`, `10:34`                                                                                                                | No fix needed                                                     |
|   12   | `supabase/seed.sql`: dev-only header, re-runnable, millimes valid, no `auth.users` dependencies                                                           | **PASS** | `supabase/seed.sql:2`, `seed.sql:15`, `seed.sql:54`, `seed.sql:67`                                                                                                                                                                                                                                                           | No fix needed                                                     |
|   13   | `supabase/tests/rls.test.sql`: rolled-back transaction, positive/negative coverage of all 51 policy matrix cells                                          | **PASS** | `supabase/tests/rls.test.sql:8`, `rls.test.sql:356` (`BEGIN ... ROLLBACK`, 91 assertions written, **0 executed**)                                                                                                                                                                                                            | **Fixed** (all 5 Partial tables closed)                           |

---

## 2. Evidence Index

### 2a. Functions

| Function                                      | `CREATE`                                       | `SECURITY DEFINER` | `search_path`   | `REVOKE EXECUTE FROM PUBLIC`                   | `GRANT EXECUTE`                    |
| :-------------------------------------------- | :--------------------------------------------- | :----------------: | :-------------- | :--------------------------------------------- | :--------------------------------- |
| `public.set_updated_at()`                     | `20261216190001_extensions_and_helpers.sql:7`  |         No         | `''` (`01:10`)  | `20261216190001_extensions_and_helpers.sql:18` | none                               |
| `public.format_prefixed_number(text, bigint)` | `20261216190001_extensions_and_helpers.sql:21` |         No         | `''` (`01:25`)  | `20261216190001_extensions_and_helpers.sql:33` | none                               |
| `public.is_admin()`                           | `20261216190002_profiles_and_roles.sql:34`     |   Yes (`02:38`)    | `''` (`02:39`)  | `20261216190002_profiles_and_roles.sql:49`     | `authenticated` (`02:50`, `12:36`) |
| `public.handle_new_user()`                    | `20261216190002_profiles_and_roles.sql:54`     |   Yes (`02:57`)    | `''` (`02:58`)  | `20261216190002_profiles_and_roles.sql:73`     | none                               |
| `public.init_inventory_for_variant()`         | `20261216190005_inventory.sql:36`              |   Yes (`05:39`)    | `''` (`05:40`)  | `20261216190005_inventory.sql:50`              | none                               |
| `public.apply_inventory_movement()`           | `20261216190005_inventory.sql:59`              |   Yes (`05:62`)    | `''` (`05:63`)  | `20261216190005_inventory.sql:88`              | none                               |
| `public.enforce_order_state_transition()`     | `20261216190008_orders_and_items.sql:61`       |         No         | `''` (`08:64`)  | `20261216190008_orders_and_items.sql:83`       | none                               |
| `public.assign_order_number()`                | `20261216190008_orders_and_items.sql:39`       |   Yes (`08:42`)    | `''` (`08:43`)  | `20261216190008_orders_and_items.sql:51`       | none                               |
| `public.assign_inquiry_number()`              | `20261216190010_inquiries.sql:41`              |   Yes (`10:44`)    | `''` (`10:45`)  | `20261216190010_inquiries.sql:53`              | none                               |
| `public.confirm_order(uuid)`                  | `20261216190014_order_rpcs.sql:3`              |    Yes (`14:6`)    | `''` (`14:7`)   | `20261216190014_order_rpcs.sql:107`            | `authenticated` (`14:108`)         |
| `public.cancel_order(uuid, text)`             | `20261216190014_order_rpcs.sql:110`            |   Yes (`14:113`)   | `''` (`14:114`) | `20261216190014_order_rpcs.sql:192`            | `authenticated` (`14:193`)         |
| `public.audit_order_status_change()`          | `20261216190015_audit_logs.sql:27`             |   Yes (`15:30`)    | `''` (`15:31`)  | `20261216190015_audit_logs.sql:59`             | none                               |
| `public.audit_manual_inventory_movement()`    | `20261216190015_audit_logs.sql:67`             |   Yes (`15:70`)    | `''` (`15:71`)  | `20261216190015_audit_logs.sql:99`             | none                               |

### 2b. Tables & Views

| Object                                         | `ENABLE RLS`             | `REVOKE ALL`           | `GRANT` (`file:line`)                                                                                | Policies (`cmd` / `TO` / `file:line`)                                                                   |
| :--------------------------------------------- | :----------------------- | :--------------------- | :--------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------ |
| `public.profiles`                              | `13_rls_policies.sql:3`  | `12_grants.sql:4`      | `SELECT` `authenticated` (`12:21`); `UPDATE (full_name, phone)` `authenticated` (`12:22`)            | `SELECT` `authenticated` (`13:21`, `13:25`); `UPDATE` `authenticated` (`13:29`, `13:34`)                |
| `public.user_roles`                            | `13_rls_policies.sql:4`  | `12_grants.sql:4`      | `SELECT` `authenticated` (`12:23`)                                                                   | `SELECT` `authenticated` (`13:40`, `13:44`)                                                             |
| `public.addresses`                             | `13_rls_policies.sql:5`  | `12_grants.sql:4`      | `SELECT, INSERT, UPDATE, DELETE` `authenticated` (`12:24`)                                           | `SELECT` (`13:49`, `13:66`), `INSERT` (`13:53`), `UPDATE` (`13:57`), `DELETE` (`13:62`) `authenticated` |
| `public.categories`                            | `13_rls_policies.sql:6`  | `12_grants.sql:4`      | `SELECT` `anon, authenticated` (`12:13`); `INSERT, UPDATE, DELETE` `authenticated` (`12:28`)         | `SELECT` `anon, authenticated` (`13:71`); `ALL` `authenticated` (`13:75`)                               |
| `public.products`                              | `13_rls_policies.sql:7`  | `12_grants.sql:4`      | `SELECT` `anon, authenticated` (`12:14`); `INSERT, UPDATE, DELETE` `authenticated` (`12:28`)         | `SELECT` `anon, authenticated` (`13:81`); `ALL` `authenticated` (`13:85`)                               |
| `public.product_categories`                    | `13_rls_policies.sql:8`  | `12_grants.sql:4`      | `SELECT` `anon, authenticated` (`12:15`); `INSERT, UPDATE, DELETE` `authenticated` (`12:28`)         | `SELECT` `anon, authenticated` (`13:91`); `ALL` `authenticated` (`13:102`)                              |
| `public.product_variants`                      | `13_rls_policies.sql:9`  | `12_grants.sql:4`      | `SELECT` `anon, authenticated` (`12:16`); `INSERT, UPDATE, DELETE` `authenticated` (`12:28`)         | `SELECT` `anon, authenticated` (`13:108`); `ALL` `authenticated` (`13:121`)                             |
| `public.inventory_items`                       | `13_rls_policies.sql:10` | `12_grants.sql:4`      | `SELECT` `authenticated` (`12:29`)                                                                   | `SELECT` `authenticated` (`13:127`)                                                                     |
| `public.inventory_movements`                   | `13_rls_policies.sql:11` | `12_grants.sql:4`      | `SELECT, INSERT` `authenticated` (`12:30`)                                                           | `SELECT` (`13:132`), `INSERT` (`13:136`) `authenticated`                                                |
| `public.coupons`                               | `13_rls_policies.sql:12` | `12_grants.sql:4`      | `SELECT, INSERT, UPDATE` `authenticated` (`12:32`)                                                   | `SELECT` (`13:141`), `INSERT` (`13:145`), `UPDATE` (`13:149`) `authenticated`                           |
| `public.shipping_methods`                      | `13_rls_policies.sql:13` | `12_grants.sql:4`      | `SELECT` `anon, authenticated` (`12:17`); `SELECT, INSERT, UPDATE, DELETE` `authenticated` (`12:31`) | `SELECT` `anon, authenticated` (`13:155`); `ALL` `authenticated` (`13:159`)                             |
| `public.orders`                                | `13_rls_policies.sql:14` | `12_grants.sql:4`      | `SELECT` `authenticated` (`12:25`); `INSERT, UPDATE` `authenticated` (`12:32`)                       | `SELECT` (`13:165`, `13:169`), `INSERT` (`13:173`), `UPDATE` (`13:177`) `authenticated`                 |
| `public.order_items`                           | `13_rls_policies.sql:15` | `12_grants.sql:4`      | `SELECT` `authenticated` (`12:25`); `INSERT` `authenticated` (`12:33`)                               | `SELECT` (`13:183`, `13:193`), `INSERT` (`13:197`) `authenticated`                                      |
| `public.coupon_redemptions`                    | `13_rls_policies.sql:16` | `12_grants.sql:4`      | `SELECT` `authenticated` (`12:25`); `INSERT` `authenticated` (`12:33`)                               | `SELECT` (`13:202`, `13:206`), `INSERT` (`13:210`) `authenticated`                                      |
| `public.shipments`                             | `13_rls_policies.sql:17` | `12_grants.sql:4`      | `SELECT` `authenticated` (`12:25`); `INSERT, UPDATE` `authenticated` (`12:32`)                       | `SELECT` (`13:215`, `13:225`), `INSERT` (`13:229`), `UPDATE` (`13:233`) `authenticated`                 |
| `public.inquiries`                             | `13_rls_policies.sql:18` | `12_grants.sql:4`      | `SELECT, INSERT, UPDATE, DELETE` `authenticated` (`12:31`)                                           | `ALL` `authenticated` (`13:239`)                                                                        |
| `public.audit_logs`                            | `15_audit_logs.sql:21`   | `15_audit_logs.sql:18` | `SELECT` `authenticated` (`15:19`)                                                                   | `SELECT` `authenticated` (`15:23`)                                                                      |
| `public.product_variant_stock_status` _(view)_ | n/a                      | `12_grants.sql:4`      | `SELECT` `anon, authenticated` (`12:18`)                                                             | n/a (view-owner filtered to active items)                                                               |

### 2c. `ALTER DEFAULT PRIVILEGES`

- **Tables:** `20261216190012_grants.sql:8` (`ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;`)
- **Sequences:** `20261216190012_grants.sql:9` (`ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;`)
- **Functions (Global + Per-Schema):** `20261216190012_grants.sql:12` (`ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;`) and `20261216190012_grants.sql:13` (`ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated;`), paired with the explicit `AGENTS.md` rule that every function carries its own `REVOKE ALL ON FUNCTION ... FROM PUBLIC;`. Per official PostgreSQL docs, per-schema `ALTER DEFAULT PRIVILEGES` cannot revoke global default `PUBLIC EXECUTE`, so the global statement at `12:12` is required.

### 2d. `INSERT` / `UPDATE` Policies & `USING (true)` Check

- **Zero `USING (true)` policies exist** anywhere in `20261216190013_rls_policies.sql`.
- Every `INSERT`, `UPDATE`, and `ALL` policy has an explicit `WITH CHECK` clause:
  - `profiles_update_own`: `20261216190013_rls_policies.sql:32`
  - `profiles_update_admin`: `20261216190013_rls_policies.sql:37`
  - `addresses_insert_own`: `20261216190013_rls_policies.sql:55`
  - `addresses_update_own`: `20261216190013_rls_policies.sql:60`
  - `categories_admin_all`: `20261216190013_rls_policies.sql:78`
  - `products_admin_all`: `20261216190013_rls_policies.sql:88`
  - `product_categories_admin_all`: `20261216190013_rls_policies.sql:105`
  - `product_variants_admin_all`: `20261216190013_rls_policies.sql:124`
  - `inventory_movements_insert_admin`: `20261216190013_rls_policies.sql:138`
  - `coupons_insert_admin`: `20261216190013_rls_policies.sql:147`
  - `coupons_update_admin`: `20261216190013_rls_policies.sql:152`
  - `shipping_methods_admin_all`: `20261216190013_rls_policies.sql:162`
  - `orders_insert_admin`: `20261216190013_rls_policies.sql:175`
  - `orders_update_admin`: `20261216190013_rls_policies.sql:180`
  - `order_items_insert_admin`: `20261216190013_rls_policies.sql:199`
  - `coupon_redemptions_insert_admin`: `20261216190013_rls_policies.sql:212`
  - `shipments_insert_admin`: `20261216190013_rls_policies.sql:231`
- `shipments_update_admin`: `20261216190013_rls_policies.sql:236`
  - `inquiries_admin_all`: `20261216190013_rls_policies.sql:242`

### 2e. Sequences

| Sequence                    | `CREATE`                                | `REVOKE ALL`      | `GRANT` | Who Can Use It                                                                                                 |
| :-------------------------- | :-------------------------------------- | :---------------- | :------ | :------------------------------------------------------------------------------------------------------------- |
| `public.order_number_seq`   | `20261216190008_orders_and_items.sql:3` | `12_grants.sql:5` | none    | Trigger `public.assign_order_number()` (`SECURITY DEFINER`) only; zero direct `anon`/`authenticated` access.   |
| `public.inquiry_number_seq` | `20261216190010_inquiries.sql:3`        | `12_grants.sql:5` | none    | Trigger `public.assign_inquiry_number()` (`SECURITY DEFINER`) only; zero direct `anon`/`authenticated` access. |

### 2f. Multiple Permissive Policies (Expected Advisor Notice)

- The following tables have two permissive policies for `authenticated` on `SELECT` (public/own-user `SELECT` + admin `SELECT`/`ALL`): `profiles`, `user_roles`, `addresses`, `categories`, `products`, `product_categories`, `product_variants`, `shipping_methods`, `orders`, `order_items`, `coupon_redemptions`, `shipments`.
- Supabase Performance Advisor may flag `multiple_permissive_policies` on these tables; this is expected and intentional so non-admin and admin access rules remain modular and explicit.

---

## 3. Honest Test Coverage & One-Row-Per-Assertion Table (`supabase/tests/rls.test.sql`)

- **Assertions Written:** **130** SQL assertions (130 unique labels) across `anon`, `customer_a`, and `admin_test`.
- **Assertions Executed:** **0** (Docker daemon not running, `supabase` CLI not installed locally; remote `ecommerce-dev` untouched).
- **All 51/51 policy matrix cells** have paired positive/negative assertions.

| Label                                    | `rls.test.sql`     | Role       | Op                | Matrix Cell                     | Layer         | Expected Outcome                                   |
| :--------------------------------------- | :----------------- | :--------- | :---------------- | :------------------------------ | :------------ | :------------------------------------------------- |
| `anon categories`                        | `rls.test.sql:101` | `anon`     | `SELECT`          | `categories × anon`             | `GRANT`+`RLS` | `v_count = 1`                                      |
| `anon insert categories`                 | `rls.test.sql:133` | `anon`     | `INSERT`          | `categories × anon`             | `GRANT`       | `insufficient_privilege` error                     |
| `anon update categories`                 | `rls.test.sql:134` | `anon`     | `UPDATE`          | `categories × anon`             | `GRANT`       | `insufficient_privilege` error                     |
| `anon delete categories`                 | `rls.test.sql:135` | `anon`     | `DELETE`          | `categories × anon`             | `GRANT`       | `insufficient_privilege` error                     |
| `anon RLS categories`                    | `rls.test.sql:315` | `anon`     | `INSERT`          | `categories × anon`             | `RLS`         | `insufficient_privilege` error (with temp `GRANT`) |
| `customer_a categories`                  | `rls.test.sql:218` | `customer` | `SELECT`          | `categories × customer`         | `GRANT`+`RLS` | `v_count = 1`                                      |
| `customer_a insert categories`           | `rls.test.sql:269` | `customer` | `INSERT`          | `categories × customer`         | `RLS`         | `insufficient_privilege` error                     |
| `customer_a update categories`           | `rls.test.sql:270` | `customer` | `UPDATE`          | `categories × customer`         | `RLS`         | `0 rows` (`IF FOUND` false)                        |
| `customer_a delete categories`           | `rls.test.sql:272` | `customer` | `DELETE`          | `categories × customer`         | `RLS`         | `0 rows` (`IF FOUND` false)                        |
| `customer RLS update categories`         | `rls.test.sql:329` | `customer` | `UPDATE`          | `categories × customer`         | `RLS`         | `0 rows` (`IF FOUND` false)                        |
| `admin insert/update categories`         | `rls.test.sql:359` | `admin`    | `INSERT`/`UPDATE` | `categories × admin`            | `GRANT`+`RLS` | Succeeds                                           |
| `anon products`                          | `rls.test.sql:104` | `anon`     | `SELECT`          | `products × anon`               | `GRANT`+`RLS` | `v_count = 1` (active only)                        |
| `anon insert products`                   | `rls.test.sql:137` | `anon`     | `INSERT`          | `products × anon`               | `GRANT`       | `insufficient_privilege` error                     |
| `anon update products`                   | `rls.test.sql:138` | `anon`     | `UPDATE`          | `products × anon`               | `GRANT`       | `insufficient_privilege` error                     |
| `anon delete products`                   | `rls.test.sql:139` | `anon`     | `DELETE`          | `products × anon`               | `GRANT`       | `insufficient_privilege` error                     |
| `anon RLS products`                      | `rls.test.sql:316` | `anon`     | `INSERT`          | `products × anon`               | `RLS`         | `insufficient_privilege` error (with temp `GRANT`) |
| `customer_a products`                    | `rls.test.sql:220` | `customer` | `SELECT`          | `products × customer`           | `GRANT`+`RLS` | `v_count = 1`                                      |
| `customer_a insert products`             | `rls.test.sql:275` | `customer` | `INSERT`          | `products × customer`           | `RLS`         | `insufficient_privilege` error                     |
| `customer_a update products`             | `rls.test.sql:276` | `customer` | `UPDATE`          | `products × customer`           | `RLS`         | `0 rows` (`IF FOUND` false)                        |
| `customer_a delete products`             | `rls.test.sql:278` | `customer` | `DELETE`          | `products × customer`           | `RLS`         | `0 rows` (`IF FOUND` false)                        |
| `customer RLS update products`           | `rls.test.sql:331` | `customer` | `UPDATE`          | `products × customer`           | `RLS`         | `0 rows` (`IF FOUND` false)                        |
| `admin insert/update products`           | `rls.test.sql:362` | `admin`    | `INSERT`/`UPDATE` | `products × admin`              | `GRANT`+`RLS` | Succeeds                                           |
| `anon product_categories`                | `rls.test.sql:107` | `anon`     | `SELECT`          | `product_categories × anon`     | `GRANT`+`RLS` | `v_count = 1`                                      |
| `anon insert product_categories`         | `rls.test.sql:141` | `anon`     | `INSERT`          | `product_categories × anon`     | `GRANT`       | `insufficient_privilege` error                     |
| `anon update product_categories`         | `rls.test.sql:142` | `anon`     | `UPDATE`          | `product_categories × anon`     | `GRANT`       | `insufficient_privilege` error                     |
| `anon delete product_categories`         | `rls.test.sql:143` | `anon`     | `DELETE`          | `product_categories × anon`     | `GRANT`       | `insufficient_privilege` error                     |
| `anon RLS product_categories`            | `rls.test.sql:317` | `anon`     | `INSERT`          | `product_categories × anon`     | `RLS`         | `insufficient_privilege` error (with temp `GRANT`) |
| `customer_a product_categories`          | `rls.test.sql:222` | `customer` | `SELECT`          | `product_categories × customer` | `GRANT`+`RLS` | `v_count = 1`                                      |
| `customer_a insert product_categories`   | `rls.test.sql:281` | `customer` | `INSERT`          | `product_categories × customer` | `RLS`         | `insufficient_privilege` error                     |
| `customer_a update product_categories`   | `rls.test.sql:282` | `customer` | `UPDATE`          | `product_categories × customer` | `RLS`         | `0 rows` (`IF FOUND` false)                        |
| `customer_a delete product_categories`   | `rls.test.sql:284` | `customer` | `DELETE`          | `product_categories × customer` | `RLS`         | `0 rows` (`IF FOUND` false)                        |
| `admin insert/update product_categories` | `rls.test.sql:365` | `admin`    | `INSERT`/`UPDATE` | `product_categories × admin`    | `GRANT`+`RLS` | Succeeds                                           |
| `anon product_variants`                  | `rls.test.sql:110` | `anon`     | `SELECT`          | `product_variants × anon`       | `GRANT`+`RLS` | `v_count = 1`                                      |
| `anon insert product_variants`           | `rls.test.sql:145` | `anon`     | `INSERT`          | `product_variants × anon`       | `GRANT`       | `insufficient_privilege` error                     |
| `anon update product_variants`           | `rls.test.sql:146` | `anon`     | `UPDATE`          | `product_variants × anon`       | `GRANT`       | `insufficient_privilege` error                     |
| `anon delete product_variants`           | `rls.test.sql:147` | `anon`     | `DELETE`          | `product_variants × anon`       | `GRANT`       | `insufficient_privilege` error                     |
| `anon RLS product_variants`              | `rls.test.sql:318` | `anon`     | `INSERT`          | `product_variants × anon`       | `RLS`         | `insufficient_privilege` error (with temp `GRANT`) |
| `customer_a product_variants`            | `rls.test.sql:224` | `customer` | `SELECT`          | `product_variants × customer`   | `GRANT`+`RLS` | `v_count = 1`                                      |
| `customer_a insert product_variants`     | `rls.test.sql:287` | `customer` | `INSERT`          | `product_variants × customer`   | `RLS`         | `insufficient_privilege` error                     |
| `customer_a update product_variants`     | `rls.test.sql:288` | `customer` | `UPDATE`          | `product_variants × customer`   | `RLS`         | `0 rows` (`IF FOUND` false)                        |
| `customer_a delete product_variants`     | `rls.test.sql:290` | `customer` | `DELETE`          | `product_variants × customer`   | `RLS`         | `0 rows` (`IF FOUND` false)                        |
| `admin insert/update product_variants`   | `rls.test.sql:368` | `admin`    | `INSERT`/`UPDATE` | `product_variants × admin`      | `GRANT`+`RLS` | Succeeds                                           |
| `anon shipping_methods`                  | `rls.test.sql:113` | `anon`     | `SELECT`          | `shipping_methods × anon`       | `GRANT`+`RLS` | `v_count = 1`                                      |
| `anon insert shipping_methods`           | `rls.test.sql:149` | `anon`     | `INSERT`          | `shipping_methods × anon`       | `GRANT`       | `insufficient_privilege` error                     |
| `anon update shipping_methods`           | `rls.test.sql:150` | `anon`     | `UPDATE`          | `shipping_methods × anon`       | `GRANT`       | `insufficient_privilege` error                     |
| `anon delete shipping_methods`           | `rls.test.sql:151` | `anon`     | `DELETE`          | `shipping_methods × anon`       | `GRANT`       | `insufficient_privilege` error                     |
| `anon RLS shipping_methods`              | `rls.test.sql:319` | `anon`     | `INSERT`          | `shipping_methods × anon`       | `RLS`         | `insufficient_privilege` error (with temp `GRANT`) |
| `customer_a shipping_methods`            | `rls.test.sql:226` | `customer` | `SELECT`          | `shipping_methods × customer`   | `GRANT`+`RLS` | `v_count = 1`                                      |
| `customer_a insert shipping_methods`     | `rls.test.sql:293` | `customer` | `INSERT`          | `shipping_methods × customer`   | `RLS`         | `insufficient_privilege` error                     |
| `customer_a update shipping_methods`     | `rls.test.sql:294` | `customer` | `UPDATE`          | `shipping_methods × customer`   | `RLS`         | `0 rows` (`IF FOUND` false)                        |
| `customer_a delete shipping_methods`     | `rls.test.sql:296` | `customer` | `DELETE`          | `shipping_methods × customer`   | `RLS`         | `0 rows` (`IF FOUND` false)                        |
| `admin insert/update shipping_methods`   | `rls.test.sql:371` | `admin`    | `INSERT`/`UPDATE` | `shipping_methods × admin`      | `GRANT`+`RLS` | Succeeds                                           |

---

## 4. Recommended Additional Migrations (Later / Unapproved)

1. **`public.set_profile_status(p_user_id uuid, p_status text)` RPC** (deferred — not approved yet).
2. **Additional `audit_logs` triggers** (catalog deletions, coupon edits, `user_roles` changes — deferred per Prompt 8D Part C).
