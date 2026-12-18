# Component Inventory

Maps the scaffold's UI and feature components to their architectural responsibilities.

---

## 1. Shared Primitives (`src/components/ui/`)

Populated incrementally via shadcn/ui (Radix UI + Tailwind CSS) as needed:

- `button`, `input`, `label`, `textarea`, `select`, `checkbox`, `radio-group`
- `dialog`, `sheet` (mobile nav & cart drawer), `dropdown-menu`, `tabs`, `accordion`
- `badge`, `card`, `skeleton`, `separator`, `table`, `toast` / `sonner`

## 2. Layout & Chrome (`src/components/layout/`)

| Component          | Path                                          | Responsibility                                                                         |
| :----------------- | :-------------------------------------------- | :------------------------------------------------------------------------------------- |
| `Header`           | `src/components/layout/header.tsx`            | Storefront top bar: logo slot, search trigger, account link, wishlist & cart triggers. |
| `StoreNavigation`  | `src/components/layout/store-navigation.tsx`  | Desktop category/storefront navigation from `src/config/navigation.ts`.                |
| `MobileNavigation` | `src/components/layout/mobile-navigation.tsx` | Accessible slide-over drawer for mobile viewports.                                     |
| `Footer`           | `src/components/layout/footer.tsx`            | Store links, policy links, newsletter/support slot, copyright.                         |
| `AdminHeader`      | `src/components/layout/admin-header.tsx`      | Admin top bar with user badge, store preview link, sign-out.                           |
| `AdminSidebar`     | `src/components/layout/admin-sidebar.tsx`     | Role-gated navigation for catalog, orders, inventory, customers, coupons, analytics.   |

## 3. Feedback & Utility (`src/components/feedback/`, `src/components/seo/`)

- `LoadingState` (`loading-state.tsx`) — Accessible skeleton/spinner with `aria-busy`.
- `EmptyState` (`empty-state.tsx`) — Clear icon, message, and primary recovery CTA (e.g., empty cart, no search results).
- `ErrorState` (`error-state.tsx`) — User-safe error message and retry action (never exposes stack traces).
- `JsonLd` (`src/components/seo/json-ld.tsx`) — Safe `<script type="application/ld+json">` renderer for `Product`, `Offer`, and `BreadcrumbList`.

## 4. Feature Interactive Islands (`src/features/*/components/`)

- **Products:** `product-card.tsx`, `product-grid.tsx`, `product-gallery.tsx`, `product-filters.tsx`, `product-sort.tsx`
- **Cart:** `cart-item.tsx`, `cart-summary.tsx`
- **Checkout:** `checkout-form.tsx`, `order-summary.tsx`
