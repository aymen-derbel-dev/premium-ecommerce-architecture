---
name: ecommerce-domain-and-checkout
description: Implement server-authoritative cart calculations, inventory reservation, order state machines, coupons, tax/shipping, and idempotent payment webhooks. Use when building cart, checkout, order, or payment logic.
---

# E-Commerce Domain & Checkout

## When to Use

- Implementing cart validation, checkout submission, order creation, coupon redemption, inventory adjustments, or payment webhooks.

## Workflow

1. **Store Money Safely:** Represent currency amounts in integer minor units (e.g., cents) with explicit currency codes.
2. **Recalculate Everything Server-Side:** Look up product/variant prices, active coupon rules, shipping rates, and tax on the server from PostgreSQL. Never trust client-submitted totals.
3. **Use Atomic Transactions/RPCs:** Reserve stock, create the `orders` + `order_items` snapshots (immutable name, SKU, unit price), and record coupon redemption in a single PostgreSQL transaction/RPC.
4. **Enforce Idempotency:** Require an idempotency key on checkout creation and track processed `event_id`s in `payment_events` for webhooks.
5. **Confirm Payment via Webhook Only:** Transition order state to `paid` only after verifying the payment provider's webhook signature—never on browser redirect to `/checkout/success`.

## Do / Don't

- **Do** keep payment provider integration behind a clean adapter (`src/lib/payments/provider.ts`) until merchant country/currency is confirmed.
- **Do** log inventory movements (`inventory_movements`) and order status transitions for auditability.
- **Don't** store raw card numbers or CVV anywhere in your database or logs.
- **Don't** hardcode shipping or tax rules; keep them configurable.

## Official Documentation

- Stripe Webhooks & Idempotency (reference pattern): https://docs.stripe.com/webhooks
