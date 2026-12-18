# Finalized Business Decisions & Remaining Configurability

**Status:** Finalized for Prototype (Tunisia Primary Market, TND / WhatsApp Purchasing)

---

## 1. Confirmed Business & Prototype Decisions

| Area                           | Finalized Decision                                                                                                                                                                                                      |
| :----------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Primary Market & Currency**  | Tunisia (`TN`), single-currency **TND** (ISO 4217). Prices displayed with **3 decimal places**; stored as integer **millimes** (`1 TND = 1000 millimes`).                                                               |
| **Purchasing Channel**         | Direct WhatsApp (`wa.me/21650556294`, `NEXT_PUBLIC_WHATSAPP_NUMBER=21650556294`). No online payments, payment tables, or webhooks.                                                                                      |
| **Order Creation & Inventory** | WhatsApp clicks are **stateless** (no DB record, no click tracking/analytics, no stock reservation). Orders are created **exclusively by administrators** after manual confirmation.                                    |
| **Customer Accounts**          | **Optional.** Browsing and WhatsApp ordering work without authentication. Authenticated accounts allow saved addresses and viewing order history.                                                                       |
| **Catalog Scope**              | Physical products initially, schema compatible with future digital products (`product_type`, `requires_shipping`, `track_inventory`). No images, galleries, reviews, or wishlists in this prototype.                    |
| **Taxes**                      | Entered TND prices are **tax-inclusive**. No automatic tax calculation or tax engine (`orders.tax_minor` removed as unnecessary complexity).                                                                            |
| **Shipping & Delivery**        | Arranged manually via WhatsApp; `shipping_methods` remain configurable; admin records agreed `shipping_minor` and preserves address/shipping snapshots on `orders` / `shipments`.                                       |
| **Addresses**                  | Supports Tunisian structure (**Governorate**, **Delegation**, **Locality/City**, street details, optional **Postal Code**, **Phone**) with `country_code` (`char(2)`, default `'TN'`) for future international support. |
| **Inquiries**                  | Only submitted website contact forms (or admin-logged entries) create `inquiries` rows. WhatsApp button clicks never write to the database.                                                                             |
| **Returns**                    | Handled manually; no automated returns portal or refund system. Policy text remains configurable.                                                                                                                       |

---

## 2. Remaining Configurable Future Content (Non-Blocking)

- **Store Branding:** Store name, logo, niche, domain, and product photography (kept brand-neutral until provided).
- **Default WhatsApp Message Template:** Configurable template text in `src/lib/whatsapp.ts` / `src/config/`.
- **Returns & Shipping Policy Copy:** Configurable static policy content.
