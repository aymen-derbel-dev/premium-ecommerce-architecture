---
name: cloudflare-deployment
description: Verify Cloudflare Next.js adapter compatibility (OpenNext vs vinext), configure wrangler.jsonc, manage environment secrets, and document preview/production rollouts. Use when preparing or debugging Cloudflare deployment.
---

# Cloudflare Deployment

## When to Use

- Evaluating `@opennextjs/cloudflare` vs `vinext` against the exact Next.js version and features used.
- Configuring `open-next.config.ts`, `wrangler.jsonc`, image optimization, and preview/production environments.

## Workflow

1. **Verify Official Docs First:** Check current Cloudflare Next.js documentation for the exact Next.js version in `package.json` before choosing OpenNext or vinext.
2. **Audit Runtime Compatibility:** Check `middleware.ts` / `proxy.ts`, Node.js APIs (`nodejs_compat`), `next/image` loader, ISR/caching, and bundle size limits.
3. **Separate Environments:** Use distinct preview and production Cloudflare Workers/Pages environments, Supabase projects, and secret stores.
4. **Gate Production Actions:** Never deploy to production, modify DNS, or update production secrets without explicit user approval.

## Do / Don't

- **Do** store secrets in Cloudflare secret manager (`wrangler secret put`), never in `wrangler.jsonc` or Git.
- **Do** test compatibility in a dedicated branch before changing deployment adapters.
- **Don't** assume every Next.js App Router feature works identically on Cloudflare Workers without verification.

## Official Documentation

- Cloudflare Workers Next.js: https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/
- OpenNext Cloudflare: https://opennext.js.org/cloudflare
