# Database & Purchasing Workflows (Design Only — WhatsApp Model)

**Status:** Design Specification — **No migrations or code have been executed.**

---

## 1. Customer WhatsApp Purchasing Workflow (No Online Payments)

1. **Browse Catalog (No Auth Required):** Visitor views active `products` and `product_variants` (prices in **TND** with 3 decimal places, tax-inclusive) and safe `product_variant_stock_status`.
2. **Select Variant & Quantity:** Customer picks variant options and desired quantity.
3. **Click "Order via WhatsApp" or "Contact Us" (Stateless):**
   - Website generates a `https://wa.me/21650556294?text=...` URL (`NEXT_PUBLIC_WHATSAPP_NUMBER=21650556294`) using `src/lib/whatsapp.ts`.
   - **Strict Rule:** Clicking WhatsApp is **100% stateless** — it **never** creates an `orders` row, **never** writes to `inquiries`, **never** tracks/logs clicks, and **never** reserves inventory.
4. **Direct Owner Conversation:** Customer and store owner confirm availability, agreed TND price/discounts, manual payment arrangement, and Tunisian delivery details directly on WhatsApp.

## 2. Optional Inquiry Logging (`inquiries`)

- Only actual submitted website contact forms (or manual admin entries) insert rows into `inquiries` (`status = 'new'`), optionally progressing through `'contacted' -> 'negotiating' -> 'converted' | 'closed'`.
- WhatsApp button clicks never create `inquiries` records.

## 3. Admin Order Confirmation & Inventory Deduction

1. **When an Order is Created:** Only an **administrator** creates an `orders` row (`status = 'confirmed'`) once the WhatsApp agreement is finalized (optionally linking `inquiries.converted_order_id`).
2. **Atomic Stock Deduction:** Inside a single PostgreSQL transaction/RPC:
   - Lock `inventory_items` rows (`ORDER BY variant_id ASC FOR UPDATE`).
   - Verify `available_quantity >= quantity` (preventing negative inventory via `CHECK (available_quantity >= 0)`).
   - Decrement `available_quantity -= quantity` and append `'order_deduction'` to `inventory_movements`.
   - Insert `orders` (`currency_code = 'TND'`, `subtotal_minor`, `discount_minor`, `shipping_minor`, `total_minor` in millimes) + immutable `order_items`, `shipping_method_name_snapshot`, and `shipping_address_snapshot` (and `coupon_redemptions` if a coupon was applied).
3. **If an Order is Cancelled:** Admin transitions `orders.status` to `'cancelled'` and atomically restores `available_quantity += quantity` with an `'order_restock'` row in `inventory_movements`.

## 4. Order Lifecycle & Fulfillment

```text
pending ──▶ confirmed ──▶ shipped ──▶ delivered
   │            │
   ▼            ▼
cancelled   cancelled
```

- **Allowed Transitions:**
  - `pending -> confirmed | cancelled` (via `confirm_order` / `cancel_order` RPCs)
  - `confirmed -> shipped | cancelled` (`cancelled` via `cancel_order` RPC)
  - `shipped -> delivered`
- **Shipment Tracking:** Admin creates a `shipments` row when preparing/dispatching physical goods, recording `carrier`, `tracking_number`, `shipped_at`, and `delivered_at`.
