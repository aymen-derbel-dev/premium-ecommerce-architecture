# Design System Foundation (Brand-Neutral)

This document defines a flexible, semantic design-system foundation for the storefront, customer account, and admin dashboard. **Final brand colors, typography pairing, and art direction remain configurable** until the store name, niche, and visual references are confirmed by the user.

---

## 1. Visual Direction Principles

- **Coherent & Restrained:** Prioritize crisp typography, generous whitespace, clear product photography, and intentional hierarchy.
- **Avoid Generic AI-SaaS Clichés:** No gratuitous neon gradients, random glassmorphism cards, oversized empty hero banners, or decorative animations that slow down shopping.
- **Motion with Purpose:** Subtle transitions (150–250ms `cubic-bezier(0.2, 0, 0, 1)`) for drawers, hover states, and accordions; always honor `@media (prefers-reduced-motion: reduce)`.

---

## 2. Semantic Color Tokens (`src/styles/globals.css`)

All components must reference semantic CSS variables (never raw hex/OKLCH values in feature code) so the entire store theme can be swapped once brand identity is finalized:

| Token                  | Role                                    | Default Neutral Baseline (Light)                      | Default Neutral Baseline (Dark / Optional) |
| :--------------------- | :-------------------------------------- | :---------------------------------------------------- | :----------------------------------------- |
| `--background`         | Page canvas                             | Neutral light (`#FFFFFF` / `#FAFAFA`)                 | Deep neutral (`#09090B`)                   |
| `--foreground`         | Primary body text                       | High-contrast ink (`#111111`)                         | Crisp light (`#FAFAFA`)                    |
| `--surface`            | Cards, drawers, modals                  | Pure/elevated surface (`#FFFFFF`)                     | Elevated dark (`#18181B`)                  |
| `--surface-muted`      | Subtle section backgrounds, skeletons   | Soft neutral (`#F4F4F5`)                              | Muted dark (`#27272A`)                     |
| `--primary`            | Primary CTAs (Add to Cart, Checkout)    | High-contrast neutral (`#18181B`) — _brand-swappable_ | Light accent (`#FAFAFA`)                   |
| `--primary-foreground` | Text on primary CTA                     | `#FFFFFF`                                             | `#18181B`                                  |
| `--secondary`          | Secondary buttons & tags                | `#F4F4F5`                                             | `#27272A`                                  |
| `--muted-foreground`   | Captions, metadata, helper text         | `#52525B` (WCAG AA >= 4.5:1 on white)                 | `#A1A1AA`                                  |
| `--border`             | Dividers, inputs, card hairlines        | `#E4E4E7`                                             | `#27272A`                                  |
| `--ring`               | Keyboard focus-visible outline          | `#18181B` (2px offset)                                | `#D4D4D8`                                  |
| `--success`            | In-stock, order confirmed               | `#15803D`                                             | `#22C55E`                                  |
| `--warning`            | Low stock, pending verification         | `#B45309`                                             | `#F59E0B`                                  |
| `--destructive`        | Validation errors, out-of-stock, delete | `#B91C1C`                                             | `#EF4444`                                  |

---

## 3. Typography Scale & Spacing

- **Font Families (Configurable via `next/font`):**
  - `--font-sans`: Clean geometric/neo-grotesque sans-serif (e.g., Inter / Plus Jakarta Sans) for UI, body, and pricing.
  - `--font-display`: Optional editorial serif or expressive sans for headings once brand personality is chosen.
  - `--font-mono`: Monospace for SKUs, order numbers, and admin tables.
  - **Tabular Numerals:** Apply `font-variant-numeric: tabular-nums` on all prices, quantities, and order totals.
- **Type Scale (Responsive `clamp()` for Display, fixed `rem` for UI):**
  - `display-lg`: `clamp(2rem, 4vw, 3.25rem)` / `1.1` line-height
  - `h1`: `clamp(1.75rem, 2.5vw, 2.25rem)` / `1.2`
  - `h2`: `1.5rem` (24px) / `1.25`
  - `h3`: `1.25rem` (20px) / `1.3`
  - `body`: `1rem` (16px) / `1.5`
  - `body-sm`: `0.875rem` (14px) / `1.45`
  - `caption`: `0.75rem` (12px) / `1.4`
- **Spacing Scale:** Base 4px grid (`4, 8, 12, 16, 24, 32, 48, 64, 96px`).
- **Container & Breakpoints:**
  - `sm`: `640px` | `md`: `768px` | `lg`: `1024px` | `xl`: `1280px` | `2xl`: `1440px`
  - Max content width: `1280px`–`1440px` with `16px` mobile / `24px–32px` desktop horizontal gutters.

---

## 4. Radii, Elevation & Interactive States

- **Radii (Configurable Personality):**
  - `--radius-sm`: `0.25rem` | `--radius-md`: `0.5rem` | `--radius-lg`: `0.75rem` | `--radius-full`: `9999px` (badges/pills).
- **Shadows:** Minimal hairline borders (`1px solid var(--border)`) preferred over heavy drop shadows; reserve `--shadow-md` / `--shadow-lg` for floating popovers, cart drawer, and modals.
- **Required Component States:** Every interactive primitive (`Button`, `Input`, `Select`, `Card`, `Link`) must explicitly style:
  1. `default`
  2. `hover`
  3. `focus-visible` (2px ring + 2px offset, never `outline: none` without replacement)
  4. `active` / `pressed`
  5. `disabled` (`opacity-50`, `cursor-not-allowed`, `aria-disabled`)
  6. `loading` (spinner + `aria-busy="true"`)
  7. `error` (`aria-invalid="true"` + visible error message)
