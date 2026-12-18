---
name: premium-ecommerce-ui
description: Design and implement polished e-commerce storefront, catalog, product detail, cart, and account interfaces. Use when building storefront layouts, product cards, galleries, filters, or checkout UI.
---

# Premium E-Commerce UI

## When to Use

- Building storefront pages (`(store)`), product listings, PDPs, cart drawers, or account views.
- Reviewing visual hierarchy, responsive layout, or interactive polish.

## Workflow

1. **Use Brand-Neutral Config:** Read store name, currency, and navigation from `src/config/site.ts` and `src/config/navigation.ts`. Never hardcode invented brand copy.
2. **Prioritize Product Clarity:** Show clear product imagery, variant availability, price formatting (`Intl.NumberFormat`), and stock state (in stock / low stock / out of stock).
3. **Design Responsive Layouts:** Verify mobile (375px), tablet (768px), and desktop (1280px+) with zero horizontal overflow.
4. **Verify Visually:** Run the dev server and inspect rendered pages with Playwright screenshots before marking any UI complete.

## Do / Don't

- **Do** support keyboard-operable drawers, dialogs, variant selectors, and filters.
- **Do** keep animations subtle and respect `prefers-reduced-motion`.
- **Don't** use generic SaaS gradients, random glassmorphism, or oversized empty hero sections.
- **Don't** ship placeholder/mock product data in production code paths (label dev fixtures clearly).

## Example

```tsx
// Format currency safely from store config
export function formatPrice(amountMinor: number, currency: string, locale = "en-US") {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(amountMinor / 100);
}
```

## Official Documentation

- Tailwind CSS: https://tailwindcss.com/docs
- shadcn/ui: https://ui.shadcn.com/docs
