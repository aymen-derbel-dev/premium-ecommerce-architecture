---
name: nextjs-app-router-engineering
description: Build and structure Next.js App Router pages, layouts, Server Actions, Route Handlers, caching, and metadata. Use when creating or editing routes under src/app/, middleware/proxy, or server/client boundaries.
---

# Next.js App Router Engineering

## When to Use

- Creating or modifying pages, layouts, `loading.tsx`, `error.tsx`, or `not-found.tsx` in `src/app/`.
- Implementing Server Actions or API Route Handlers (`src/app/api/*`).
- Configuring caching, revalidation, streaming, or Next.js metadata.

## Workflow

1. **Default to Server Components:** Keep `page.tsx` and `layout.tsx` as React Server Components (RSC). Fetch data directly on the server via the centralized DAL.
2. **Isolate Client Islands:** Add `'use client'` only at the lowest leaf component that requires browser APIs, event handlers, or Zustand UI state.
3. **Validate & Authorize Mutations:** In every Server Action and Route Handler, parse input with Zod, verify session/permissions server-side, and call `revalidatePath` / `revalidateTag` after writes.
4. **Handle All Route States:** Provide `loading.tsx`, `error.tsx`, and `not-found.tsx` for route groups so async boundaries degrade gracefully.
5. **Respect Runtime Targets:** Avoid Node-only APIs incompatible with Cloudflare Workers unless `nodejs_compat` is explicitly verified.

## Do / Don't

- **Do** keep route groups (`(store)`, `(auth)`, `(account)`, `(admin)`) focused on layout and auth boundaries.
- **Do** use `next/image` with explicit `sizes` and `next/link` for internal navigation.
- **Don't** import `src/lib/supabase/admin.ts` or server secrets into any `'use client'` module.
- **Don't** rely solely on `middleware.ts` for authorization; always re-verify in Server Components, Server Actions, and Route Handlers.

## Example

```tsx
// src/app/(store)/shop/page.tsx (Server Component)
import { listPublishedProducts } from "@/features/products/queries";

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const products = await listPublishedProducts({ query: q });
  return <ProductGrid products={products} />;
}
```

## Official Documentation

- Next.js App Router: https://nextjs.org/docs/app
- Server Actions & Mutations: https://nextjs.org/docs/app/building-your-application/data-fetching/server-actions-and-mutations
