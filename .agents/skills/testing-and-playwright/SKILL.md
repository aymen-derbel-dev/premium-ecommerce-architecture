---
name: testing-and-playwright
description: Write and run Vitest unit/integration tests, Supabase SQL RLS tests, and Playwright E2E/accessibility/responsive tests. Use when adding features or verifying quality gates.
---

# Testing & Playwright

## When to Use

- Writing unit tests (`tests/unit/`), integration tests (`tests/integration/`), E2E specs (`tests/e2e/`), or SQL RLS tests (`supabase/tests/rls.test.sql`).
- Verifying responsive UI and accessibility in a real browser.

## Workflow

1. **Unit & Integration (Vitest):** Test pure domain logic (price/tax/coupon math, Zod schemas, state transitions) and mocked DAL/action boundaries.
2. **RLS Tests (SQL):** Verify anonymous, customer A, customer B, and admin permissions against `supabase/tests/rls.test.sql`.
3. **E2E (Playwright):** Test critical user journeys (browse, search/filter, auth, cart/checkout, customer isolation, admin RBAC) against the running local app.
4. **Visual & A11y Verification:** Capture desktop, tablet, and mobile viewports; check for console errors, horizontal overflow, and keyboard navigation.

## Do / Don't

- **Do** report exact pass/fail/skip counts from actual command output after final edits.
- **Do** test both happy paths and failure/unauthorized states.
- **Don't** fabricate test results or skip assertions to make CI green.
- **Don't** run E2E tests against production databases.

## Official Documentation

- Playwright: https://playwright.dev/docs/intro
- Vitest: https://vitest.dev/guide/
