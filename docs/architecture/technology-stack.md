# Technology Stack

**Verified:** 2026-12-14 (Node.js `v25.5.0`, npm `11.15.0`)

---

## Core Runtime & Framework

| Layer                  | Package(s)                                                                                                                                                            | Purpose                                                                                          |
| :--------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------- |
| **Framework**          | `next` (`16.x`), `react` (`19.x`), `react-dom` (`19.x`)                                                                                                               | Next.js App Router, React Server Components, Server Actions, Route Handlers.                     |
| **Language**           | `typescript` (`5.x`, `strict: true`)                                                                                                                                  | End-to-end static type safety (`noUncheckedIndexedAccess`, `noImplicitOverride`).                |
| **Styling & UI**       | `tailwindcss` (`4.x`), `@tailwindcss/postcss`, `clsx`, `tailwind-merge`, `class-variance-authority`, `@radix-ui/react-dialog`, `@radix-ui/react-slot`, `lucide-react` | Semantic token design system, accessible shadcn/ui primitives, and Lucide icons.                 |
| **Validation & Forms** | `zod` (`4.x`), `react-hook-form`, `@hookform/resolvers`                                                                                                               | Server-side input validation and type-safe complex forms.                                        |
| **Client State**       | `zustand` (`5.x`)                                                                                                                                                     | Minimal client-only UI state (e.g., cart drawer / local cart UI).                                |
| **Backend & Auth SDK** | `@supabase/supabase-js`, `@supabase/ssr`                                                                                                                              | Supabase PostgreSQL, Auth, Storage, and SSR cookie session handling (configured in Prompts 6–8). |
| **Server Isolation**   | `server-only`                                                                                                                                                         | Compile-time guard preventing privileged server modules from entering client bundles.            |
| **Testing & Quality**  | `vitest`, `@vitejs/plugin-react`, `@playwright/test`, `eslint`, `eslint-config-next`, `prettier`                                                                      | Unit/integration tests, E2E browser tests, flat ESLint rules, and code formatting.               |

---

## Cloudflare Deployment Compatibility Research (Deferred Adapter)

Current official Cloudflare documentation (`developers.cloudflare.com`) provides two paths for Next.js on Cloudflare Workers:

1. **`@opennextjs/cloudflare` (OpenNext Adapter)**
   - Transforms standard `next build` output to run on Cloudflare Workers (`open-next.config.ts` and `wrangler.jsonc` placeholders exist in the scaffold).
   - **Strengths:** Production-tested with Next.js 15 and 16, supports App Router, RSC, Server Actions, Route Handlers, SSG/SSR/ISR, and composable caching.
2. **`vinext` (Cloudflare Vite-based Runtime)**
   - Reimplements the Next.js API surface on Vite for faster local iteration and native `cloudflare:workers` bindings.
   - **Current Caveats (Beta):** Partial `"use cache"` / `cacheComponents` parity, different build-time image/font optimization pipelines, and active native-module (`sharp`, `resvg`) hurdles in App Router.

**Decision (`ADR-005`):** Keep deployment adapter selection deferred until Prompt 15, after all Next.js features (auth, image optimization, caching, middleware/proxy) are implemented and tested against current Cloudflare compatibility checks.
