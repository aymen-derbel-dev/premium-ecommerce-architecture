---
name: seo-and-performance
description: Implement Next.js Metadata API, canonical URLs, Open Graph, JSON-LD structured data, sitemap/robots, and Core Web Vitals optimization. Use when building public storefront pages or auditing performance.
---

# SEO & Performance

## When to Use

- Implementing `generateMetadata`, `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/manifest.ts`, or `src/components/seo/json-ld.tsx`.
- Optimizing images, fonts, and bundle size for Core Web Vitals.

## Workflow

1. **Metadata & Canonicals:** Export `metadata` or `generateMetadata` on all `(store)` pages with unique titles, descriptions, canonical URLs, and Open Graph tags.
2. **Structured Data:** Emit valid JSON-LD (`Product`, `Offer`, `BreadcrumbList`, `Organization`) on PDPs and category pages.
3. **Crawl Control:** Serve dynamic `sitemap.ts` for published products/categories and block `/admin`, `/account`, `/checkout`, and `/api` in `robots.ts`.
4. **Core Web Vitals:** Use `next/font`, `next/image` with responsive `sizes` and `priority` on LCP hero/product images, and keep client JS minimal.

## Do / Don't

- **Do** exclude private/authenticated routes from sitemaps and indexing (`noindex` on `/account`, `/admin`, `/checkout`).
- **Do** use semantic HTML landmarks and a single `<h1>` per page.
- **Don't** render large client-side JS libraries on static/SSR storefront pages.

## Official Documentation

- Next.js Metadata & SEO: https://nextjs.org/docs/app/building-your-application/optimizing/metadata
- Schema.org Product: https://schema.org/Product
