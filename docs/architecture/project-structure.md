# Project Structure

This document describes the canonical directory structure and boundaries established during **Prompt 5 (Base Project Bootstrap)**, preserving the original 193-file scaffold while resolving duplicated placeholder paths per **ADR-001**.

---

## Top-Level Layout

```text
.
├── .agents/skills/          # Project-scoped engineering skills (10 SKILL.md files)
├── docs/                    # Architecture, audit, design, MCP, and operations docs
│   ├── architecture/        # System overview, tech stack, structure, schema, security
│   ├── decisions/           # Architecture Decision Records (ADRs)
│   ├── design/              # Design system tokens & component inventory
│   └── operations/          # Deployment, backup/recovery, incident response
├── public/                  # Static assets (fonts, icons, images)
├── src/
│   ├── app/                 # Next.js App Router (RSC by default)
│   │   ├── (store)/         # Public storefront, catalog, cart, checkout, policies
│   │   ├── (auth)/          # Auth routes (login, register, recovery, callback)
│   │   ├── (account)/       # Authenticated customer portal
│   │   ├── (admin)/         # Role-protected admin operations
│   │   ├── api/             # Route handlers (/api/health, /api/webhooks/*)
│   │   ├── layout.tsx       # Root layout, fonts, AppProviders
│   │   └── global-error.tsx # Root error boundary
│   ├── components/
│   │   ├── ui/              # shadcn/ui-compatible primitives (button, input, card, dialog)
│   │   ├── layout/          # Header, footer, desktop/mobile navigation, admin chrome
│   │   ├── feedback/        # LoadingState, EmptyState, ErrorState
│   │   ├── providers/       # ThemeProvider, AppProviders
│   │   └── seo/             # JSON-LD structured data helpers
│   ├── config/              # Site metadata, navigation links, static permissions
│   ├── features/            # Domain modules (actions, queries, schemas, stores, components)
│   ├── hooks/               # Shared React hooks
│   ├── lib/                 # Infrastructure (env, utils, supabase, security, payments, seo)
│   ├── schemas/             # Cross-domain Zod schemas (e.g., address.ts)
│   ├── styles/globals.css   # Tailwind CSS v4 + semantic CSS variables
│   └── types/               # Shared TypeScript DTOs and generated DB types
├── supabase/                # Migrations, seed plan, config, SQL RLS tests
└── tests/                   # Vitest (unit, integration) & Playwright (e2e)
```

## Canonical Resolution of Scaffold Overlaps (ADR-001)

- **Zustand Client Stores:** Feature-specific stores belong in `src/features/<domain>/store.ts` (avoid duplicating in `src/stores/`).
- **Zod Schemas:** Domain-specific schemas belong in `src/features/<domain>/schemas.ts`; cross-domain schemas (such as `address.ts`) live in `src/schemas/`.
- **Permissions:** Static role/permission definitions live in `src/config/permissions.ts`; server-side enforcement helpers live in `src/lib/security/permissions.ts`.
- **TanStack Query:** `src/components/providers/query-provider.tsx` remains unmounted and `@tanstack/react-query` is not installed unless a concrete client-side server-state need arises.
