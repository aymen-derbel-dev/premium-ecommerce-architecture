# Database Schema Specification (Design Only — WhatsApp Purchasing Model)

**Status:** Design Specification — **No migrations or DDL have been executed.**  
**Target Engine:** Supabase PostgreSQL  
**Table Count:** **16 Core Tables** (plus 1 read-only `product_variant_stock_status` view)  
**Scope:** Brand-neutral e-commerce prototype with **WhatsApp-based purchasing (no online payments)**. Customers browse catalog, select variant/quantity, and open a prefilled `wa.me` link to arrange payment and delivery directly with the store owner. Text-only (zero image/media columns or tables).

---

## 1. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1 identity"
    AUTH_USERS ||--o{ USER_ROLES : "has roles}"
    PROFILES ||--o{ ADDRESSES : "saves"}
    AUTH_USERS ||--o{ INQUIRIES : "submits (optional)"}
    AUTH_USERS ||--o{ ORDERS : "belongs to (optional)"}

    CATEGORIES ||--o{ CATEGORIES : "parent_id"}
    PRODUCTS ||--o{ PRODUCT_CATEGORIES : "tagged in"}
    CATEGORIES ||--o{ PRODUCT_CATEGORIES : "contains"}

    PRODUCTS ||--o{ PRODUCT_VARIANTS : "has SKUs"}
    PRODUCT_VARIANTS ||--|| INVENTORY_ITEMS : "1:1 stock"
    PRODUCT_VARIANTS ||--o{ INVENTORY_MOVEMENTS : "audit log"}
    PRODUCT_VARIANTS ||--o{ INQUIRIES : "inquired about"}

    INQUIRIES ||--o| ORDERS : "admin converts to"
    ORDERS ||--o{ ORDER_ITEMS : "snapshots"}
    PRODUCT_VARIANTS ||--o{ ORDER_ITEMS : "origin variant"}
    ORDERS ||--o{ SHIPMENTS : "fulfilled by"}
    SHIPPING_METHODS ||--o{ SHIPMENTS : "uses"}

    COUPONS ||--o{ COUPON_REDEMPTIONS : "redeemed"}
    ORDERS ||--o| COUPON_REDEMPTIONS : "applies"
```

---

## 2. Database Engineering Conventions

- **UUID Strategy:** All primary keys use `uuid` with `gen_random_uuid()` (except `profiles.id` referencing `auth.users(id)` and `inventory_items.variant_id` 1:1 PK/FK to `product_variants(id)`).
- **Timestamp Conventions:** All timestamps use `timestamptz` (UTC) with `DEFAULT now()`. Mutable tables maintain `updated_at timestamptz NOT NULL DEFAULT now()`.
- **Currency & Monetary Precision:** Single-currency **TND** (ISO 4217) initially. All monetary amounts are stored as **integer millimes** (`1 TND = 1000 millimes`, e.g., `25.000 TND = 25000` millimes), paired with `currency_code char(3) NOT NULL DEFAULT 'TND'`. Prices are **tax-inclusive** (no separate tax engine or `tax_minor` column). Never use floating-point types for money.
- **Canonical Variant Options (`jsonb`):** `product_variants.options` stores a flat, sorted key-value JSONB object (e.g., `{"color": "Color 1", "size": "Size M"}`) with `UNIQUE (product_id, options) WHERE deleted_at IS NULL`.
- **No Automatic Orders or Reservations on WhatsApp Click:** Clicking "Order via WhatsApp" opens a `wa.me` link and does **not** create an `orders` row or reserve stock. Orders are created **only by the administrator** after confirming details with the customer.
- **Soft Deletion & Retention:** `products` and `product_variants` support `deleted_at`. `orders`, `order_items`, `inquiries`, and `inventory_movements` are **never hard-deleted**.
- **Digital Product Compatibility:** `products.product_type` (`'physical' | 'digital'`), `product_variants.requires_shipping`, and `inventory_items.track_inventory` support digital goods later without redesign.

---

## 3. Table-by-Table Specification (16 Tables)

### 3.1 Identity, Roles & Addresses (3 Tables)

1. **`profiles`:** `id uuid PK REFERENCES auth.users(id) ON DELETE CASCADE`, `email text NOT NULL`, `full_name text`, `phone text`, `status text NOT NULL DEFAULT 'active' CHECK (IN ('active', 'suspended', 'deactivated'))`, `created_at`, `updated_at`. Unique index: `CREATE UNIQUE INDEX idx_profiles_email_lower ON profiles (lower(email));`.
2. **`user_roles`:** `id uuid PK`, `user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`, `role text NOT NULL CHECK (IN ('customer', 'admin'))`, `created_at`. `UNIQUE (user_id, role)`.
3. **`addresses`:** `id uuid PK`, `user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE`, `address_type ('shipping' | 'billing' | 'both')`, `recipient_name text NOT NULL`, `governorate text NOT NULL`, `delegation text NULL`, `locality text NOT NULL` _(city/locality)_, `line1 text NOT NULL` _(street & address details)_, `line2 text NULL`, `postal_code text NULL`, `country_code char(2) NOT NULL DEFAULT 'TN'`, `phone text NOT NULL`, `is_default_shipping boolean`, `is_default_billing boolean`, `created_at`, `updated_at`. _(Supports Tunisian governorate/delegation/locality structure while remaining extensible for international addresses.)_

### 3.2 Catalog & Variants (4 Tables, Text-Only)

4. **`categories`:** `id uuid PK`, `name`, `slug UNIQUE`, `description`, `parent_id uuid REFERENCES categories(id) ON DELETE SET NULL`, `is_active`, `sort_order`, `created_at`, `updated_at`.
5. **`products`:** `id uuid PK`, `name`, `slug UNIQUE`, `description`, `product_type ('physical' | 'digital')`, `status ('draft' | 'active' | 'archived')`, `currency_code char(3) NOT NULL DEFAULT 'TND'`, `base_price_minor integer CHECK (>= 0)` _(tax-inclusive millimes)_, `deleted_at`, `created_at`, `updated_at`. Partial index: `CREATE INDEX idx_products_status_active ON products (status) WHERE deleted_at IS NULL;`.
6. **`product_categories`:** `product_id`, `category_id`, `PRIMARY KEY (product_id, category_id)`.
7. **`product_variants`:** `id uuid PK`, `product_id uuid REFERENCES products(id) ON DELETE CASCADE`, `sku text NOT NULL`, `title text NOT NULL`, `options jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(options) = 'object')`, `price_minor integer CHECK (>= 0)` _(tax-inclusive millimes)_, `currency_code char(3) NOT NULL DEFAULT 'TND'`, `is_active`, `requires_shipping`, `weight_grams integer CHECK (>= 0)`, `deleted_at`, `created_at`, `updated_at`.
   - `CREATE UNIQUE INDEX idx_product_variants_sku_active ON product_variants (sku) WHERE deleted_at IS NULL;`
   - `CREATE UNIQUE INDEX idx_product_variants_product_options ON product_variants (product_id, options) WHERE deleted_at IS NULL;`

### 3.3 Inventory (2 Tables — No Payment Reservations)

8. **`inventory_items`:** `variant_id uuid PK REFERENCES product_variants(id) ON DELETE CASCADE`, `available_quantity integer NOT NULL DEFAULT 0 CHECK (available_quantity >= 0)`, `track_inventory boolean NOT NULL DEFAULT true`, `updated_at`. _(No `reserved_quantity` needed without online checkout locks.)_
9. **`inventory_movements`:** `id uuid PK`, `variant_id uuid NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT`, `movement_type text NOT NULL CHECK (IN ('restock', 'order_deduction', 'order_restock', 'adjustment'))`, `quantity_delta integer NOT NULL`, `reference_type text`, `reference_id uuid`, `actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL`, `note text`, `created_at`.

### 3.4 Discounts (2 Tables)

10. **`coupons`:** `id uuid PK`, `code UNIQUE`, `discount_type ('percentage' | 'fixed_amount')`, `discount_value CHECK (> 0)`, `currency_code char(3) DEFAULT 'TND'`, `min_order_minor CHECK (>= 0)`, `max_uses CHECK (> 0)`, `uses_count CHECK (>= 0)`, `starts_at`, `ends_at`, `is_active`, `created_at`, `updated_at`.
11. **`coupon_redemptions`:** `id uuid PK`, `coupon_id REFERENCES coupons(id) ON DELETE RESTRICT`, `order_id UNIQUE REFERENCES orders(id) ON DELETE CASCADE`, `user_id REFERENCES auth.users(id) ON DELETE SET NULL`, `discount_applied_minor CHECK (>= 0)`, `created_at`.

### 3.5 Inquiries, Admin-Confirmed Orders & Manual Shipping (5 Tables)

12. **`inquiries` (Lightweight WhatsApp Inquiry Log):**
    - **Purpose:** Optional/admin-logged or contact-form-captured record of customer WhatsApp inquiries before an order is confirmed.
    - **Columns:**
      - `id` `uuid` `PRIMARY KEY DEFAULT gen_random_uuid()`
      - `inquiry_number` `text` `NOT NULL UNIQUE` _(e.g., `INQ-0001` via sequence)_
      - `user_id` `uuid` `NULL` `REFERENCES auth.users(id) ON DELETE SET NULL`
      - `customer_name` `text` `NULL`
      - `contact_phone` `text` `NULL`
      - `contact_email` `text` `NULL`
      - `product_id` `uuid` `NULL` `REFERENCES products(id) ON DELETE SET NULL`
      - `variant_id` `uuid` `NULL` `REFERENCES product_variants(id) ON DELETE SET NULL`
      - `sku_snapshot` `text` `NULL`
      - `product_name_snapshot` `text` `NULL`
      - `variant_title_snapshot` `text` `NULL`
      - `requested_quantity` `integer` `NOT NULL DEFAULT 1` `CHECK (requested_quantity > 0)`
      - `message_text` `text` `NULL`
      - `status` `text` `NOT NULL DEFAULT 'new'` `CHECK (status IN ('new', 'contacted', 'negotiating', 'converted', 'closed'))`
      - `admin_notes` `text` `NULL`
      - `converted_order_id` `uuid` `NULL` `REFERENCES orders(id) ON DELETE SET NULL`
      - `created_at` `timestamptz` `NOT NULL DEFAULT now()`
      - `updated_at` `timestamptz` `NOT NULL DEFAULT now()`
13. **`orders` (Admin-Confirmed Orders Only):**
    - **Purpose:** Created exclusively by an administrator after confirming availability, manual payment arrangement, and delivery details with the customer over WhatsApp.
    - **Columns:**
      - `id` `uuid` `PRIMARY KEY DEFAULT gen_random_uuid()`
      - `order_number` `text` `NOT NULL UNIQUE` _(e.g., `ORD-0001` via `order_number_seq`)_
      - `user_id` `uuid` `NULL` `REFERENCES auth.users(id) ON DELETE SET NULL`
      - `customer_name` `text` `NOT NULL`
      - `customer_phone` `text` `NOT NULL`
      - `customer_email` `text` `NULL`
      - `status` `text` `NOT NULL DEFAULT 'confirmed'` `CHECK (status IN ('confirmed', 'preparing', 'shipped', 'delivered', 'cancelled'))`
      - `manual_payment_note` `text` `NULL` _(e.g., "Cash on delivery agreed" — no card/sensitive data)_
      - `currency_code` `char(3)` `NOT NULL DEFAULT 'TND'`
      - `subtotal_minor` `integer` `NOT NULL` `CHECK (subtotal_minor >= 0)` _(millimes, tax-inclusive)_
      - `discount_minor` `integer` `NOT NULL DEFAULT 0` `CHECK (discount_minor >= 0 AND discount_minor <= subtotal_minor)`
      - `shipping_minor` `integer` `NOT NULL DEFAULT 0` `CHECK (shipping_minor >= 0)`
      - `total_minor` `integer` `NOT NULL` `CHECK (total_minor = subtotal_minor - discount_minor + shipping_minor)`
      - `shipping_method_name_snapshot` `text` `NULL`
      - `shipping_address_snapshot` `jsonb` `NULL` _(preserves governorate, delegation, locality, street, postal code, phone)_
      - `coupon_code_snapshot` `text` `NULL`
      - `admin_notes` `text` `NULL`
      - `placed_at` `timestamptz` `NOT NULL DEFAULT now()`
      - `updated_at` `timestamptz` `NOT NULL DEFAULT now()`
14. **`order_items`:** `id uuid PK`, `order_id uuid REFERENCES orders(id) ON DELETE CASCADE`, `product_id uuid REFERENCES products(id) ON DELETE SET NULL`, `variant_id uuid REFERENCES product_variants(id) ON DELETE SET NULL`, `sku_snapshot`, `product_name_snapshot`, `variant_title_snapshot`, `variant_options_snapshot jsonb`, `product_type_snapshot`, `unit_price_minor CHECK (>= 0)`, `quantity CHECK (> 0)`, `line_total_minor CHECK (= unit_price_minor * quantity)`, `created_at`.
15. **`shipping_methods`:** `id uuid PK`, `code UNIQUE`, `name`, `description`, `price_minor CHECK (>= 0)`, `currency_code char(3) NOT NULL DEFAULT 'TND'`, `is_active`, `created_at`, `updated_at`.
16. **`shipments`:** `id uuid PK`, `order_id uuid REFERENCES orders(id) ON DELETE RESTRICT`, `shipping_method_id uuid REFERENCES shipping_methods(id) ON DELETE SET NULL`, `shipping_method_name_snapshot`, `status ('pending' | 'packed' | 'shipped' | 'in_transit' | 'delivered' | 'failed' | 'returned')`, `carrier`, `tracking_number`, `shipped_at`, `delivered_at`, `created_at`, `updated_at`, `CHECK (delivered_at IS NULL OR shipped_at IS NULL OR delivered_at >= shipped_at)`.
