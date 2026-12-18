# Development Seed Data Proposal (Design Only — Revised)

**Status:** Design Proposal — **Development-only placeholder dataset. Not executed.**  
**Note:** Strictly text-only (no product images, URLs, or media). Aligned with the revised **18-table** schema (`product_variants.options` JSONB, no EAV tables, client Zustand cart).

---

## 1. Categories (2)

| Name         | Slug         | Status             |
| :----------- | :----------- | :----------------- |
| `Category A` | `category-a` | `is_active = true` |
| `Category B` | `category-b` | `is_active = true` |

## 2. Products, Variants (`options` JSONB) & Inventory (5 Products)

| Product      | Slug         | Category                   | Status   | Variants (`sku`, `options` JSONB)                                                                        | Unit Price (Minor) | Initial Available Qty |
| :----------- | :----------- | :------------------------- | :------- | :------------------------------------------------------------------------------------------------------- | :----------------- | :-------------------- |
| `Product 01` | `product-01` | `Category A`               | `active` | `SKU-0001` (`{"color":"Color 1","size":"Size S"}`)<br>`SKU-0002` (`{"color":"Color 1","size":"Size M"}`) | `20000`<br>`20000` | `15`<br>`10`          |
| `Product 02` | `product-02` | `Category A`               | `active` | `SKU-0003` (`{"color":"Color 2","size":"Size M"}`)<br>`SKU-0004` (`{"color":"Color 2","size":"Size L"}`) | `35000`<br>`35000` | `8`<br>`0`            |
| `Product 03` | `product-03` | `Category B`               | `active` | `SKU-0005` (`{"color":"Color 1","size":"Size S"}`)                                                       | `15000`            | `25`                  |
| `Product 04` | `product-04` | `Category B`               | `active` | `SKU-0006` (`{"color":"Color 1","size":"Size L"}`)                                                       | `50000`            | `5`                   |
| `Product 05` | `product-05` | `Category A`, `Category B` | `draft`  | `SKU-0007` (`{"color":"Color 2","size":"Size M"}`)                                                       | `42000`            | `0`                   |

## 3. Customers & Roles (3 Customers + 1 Dev Admin)

- `Customer 01` (`customer01@example.test`, role: `customer`, 1 saved shipping/billing address)
- `Customer 02` (`customer02@example.test`, role: `customer`, 1 saved shipping address)
- `Customer 03` (`customer03@example.test`, role: `customer`, no saved address yet)
- `Admin Dev` (`admin@example.test`, roles: `admin`, `customer`) — _provisioned strictly via server seed/SQL, never via signup UI._

## 4. Sample Shipping Method, Coupon & Order (1 Order)

- **Shipping Method:** `STANDARD` (`Standard Shipping`, `500` minor units)
- **Coupon:** `PROTO10` (`percentage`, `10`%, active, `min_order_minor = 1000`, `max_uses = 100`)
- **Order `ORD-0001` (`Customer 01`):**
  - Item: `1 × SKU-0001` (`Product 01`, `options: {"color":"Color 1","size":"Size S"}`, `unit_price_minor = 2000`)
  - Subtotal: `2000` | Discount (`PROTO10`): `200` | Shipping: `500` | Tax: `0` | Total: `2300`
  - Status: `paid` | `inventory_reservations`: `fulfilled` | Payment: `succeeded` (`provider = 'dev-simulated'`) | Shipment: `pending`
