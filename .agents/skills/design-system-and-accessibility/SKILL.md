---
name: design-system-and-accessibility
description: Maintain semantic design tokens, typography scale, spacing, component states, and WCAG 2.2 AA accessibility. Use when defining CSS tokens, building UI primitives, or auditing contrast and keyboard navigation.
---

# Design System & Accessibility

## When to Use

- Configuring `src/styles/globals.css` tokens, Tailwind theme variables, or `src/components/ui/` primitives.
- Auditing interactive components for WCAG 2.2 AA compliance.

## Workflow

1. **Use Semantic Tokens:** Define background, foreground, surface, border, primary, muted, and status colors as CSS variables—never raw hex values inside feature components.
2. **Enforce Complete States:** Every interactive element must define default, hover, focus-visible, active/pressed, disabled, and loading states.
3. **Guarantee Keyboard & Screen-Reader Access:** Use semantic HTML (`<button>`, `<nav>`, `<main>`, `<label>`), visible focus rings, `aria-live` regions for cart/form updates, and proper heading order (`h1` -> `h2` -> `h3`).
4. **Check Contrast & Motion:** Maintain >= 4.5:1 text contrast (>= 3:1 for large text/UI icons) and honor `@media (prefers-reduced-motion: reduce)`.

## Do / Don't

- **Do** trap focus inside modal dialogs/drawers and return focus on close.
- **Do** associate every form input with a visible `<label>` and `aria-describedby` error message.
- **Don't** use clickable `<div>` or `<span>` elements for buttons or links.
- **Don't** convey status (e.g., error or stock) by color alone.

## Official Documentation

- WCAG 2.2 Quick Reference: https://www.w3.org/WAI/WCAG22/quickref/
- Radix UI Accessibility: https://www.radix-ui.com/primitives/docs/overview/accessibility
