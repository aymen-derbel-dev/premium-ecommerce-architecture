# System Overview (WhatsApp-Based Purchasing Architecture)

This document describes the target architecture for the **Premium E-Commerce Platform** using **WhatsApp-based purchasing (no online payment gateway)**.

---

## 1. High-Level Architecture

```mermaid
flowchart TB
    subgraph Client["Browser / Client"]
        SC["Public Storefront UI\n(RSC + Variant/Quantity Selector)"]
        WA["WhatsApp Link Builder\n(wa.me URL + Prefilled Message)"]
        AC["Customer Account UI\n(Profile, Addresses, Order History)"]
        AD["Admin Dashboard UI\n(Catalog, Inventory, Inquiries, Orders)"]
        ZS["Zustand UI Store\n(Optional Cart / Selection UI)"]
    end

    subgraph Edge["Next.js App Router (Cloudflare Target)"]
        MW["Middleware / Session Refresh"]
        RSC["Server Components\n(Storefront, PDP, Account, Admin)"]
        SA["Server Actions\n(Admin Order Confirm, Catalog, Account)"]
        DAL["Centralized Data Access Layer (DAL)\n+ Zod Validation + RBAC"]
    end

    subgraph Supabase["Supabase Platform"]
        AUTH["Supabase Auth\n(Email/Pass, Verification, Reset)"]
        PG["PostgreSQL + RLS (16 Tables)\n(Catalog, Inventory, Inquiries, Orders)"]
    end

    subgraph External["Direct Owner Channel"]
        WAPP["WhatsApp (wa.me)\nCustomer ↔ Store Owner"]
    end

    Client -->|HTTPS| MW
    MW --> RSC
    SC --> WA
    WA -->|Opens wa.me link| WAPP
    Client -->|Mutations| SA
    RSC --> DAL
    SA --> DAL
    DAL --> AUTH
    DAL --> PG
    ZS -.-> SC
```

---

## 2. Customer Purchasing & Admin Confirmation Flow

```mermaid
sequenceDiagram
    actor Customer
    participant UI as Product Page / Cart UI
    participant WA as WhatsApp Utility (wa.me)
    actor Owner as Store Owner (WhatsApp + Admin UI)
    participant DB as Supabase PostgreSQL (RLS)

    Customer->>UI: Select product, variant, and quantity
    UI->>WA: Build https://wa.me/<NUMBER>?text=<encoded>
    Customer->>Owner: Click "Order via WhatsApp" & send message
    Note over Customer,Owner: Availability, payment & delivery arranged manually
    Owner->>DB: Admin logs inquiry (optional) & creates confirmed Order
    DB->>DB: Atomic RPC: deduct stock + create order & snapshots
    Customer->>DB: View confirmed order status in /account/orders
```

---

## 3. Reusable WhatsApp Link-Generation Utility (`src/lib/whatsapp.ts` Design)

- **Configuration:** Reads `NEXT_PUBLIC_WHATSAPP_NUMBER` (`21650556294`, international digits only — no `+`, spaces, or dashes).
- **Stateless & No Tracking:** Pure URL builder using `encodeURIComponent`, safe for Server and Client Components, with a configurable message template. Clicking a WhatsApp link never writes to PostgreSQL (`orders`, `inquiries`, or `inventory_items`) and never logs click analytics.
- **Currency Formatting:** Storefront prices are displayed in **TND** with 3 decimal places (`1 TND = 1000 millimes`, tax-inclusive).
- **Functions:**
  1. `buildWhatsAppContactUrl(message?: string): string` — General store contact link (`https://wa.me/21650556294?text=...`).
  2. `buildWhatsAppProductUrl({ productName, sku, options, quantity }): string` — Prefills product name, SKU, formatted variant options (e.g., `Size M / Color 1`), and quantity.
