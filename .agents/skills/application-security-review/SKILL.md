---
name: application-security-review
description: Conduct threat modeling, OWASP ASVS/Top 10 checks, secret hygiene, rate limiting, CSRF/origin checks, and webhook verification. Use when reviewing or hardening auth, admin, payments, uploads, or security headers.
---

# Application Security Review

## When to Use

- Implementing or reviewing authentication, authorization, admin routes, file uploads, webhooks, or security headers.
- Running the Milestone 8 security audit (`docs/architecture/security-model.md`).

## Workflow

1. **Verify Secrets & Env Boundaries:** Ensure `SUPABASE_SERVICE_ROLE_KEY`, payment secrets, and webhook secrets are server-only (`import "server-only"`) and never prefixed with `NEXT_PUBLIC_`.
2. **Check Authorization & IDOR:** Confirm every Server Action, Route Handler, and DAL query checks both authentication (`getUser()`) and resource ownership or admin role—never trusting client-supplied IDs, roles, or prices.
3. **Harden Endpoints:** Enforce Zod validation, origin/CSRF checks where applicable, and rate limiting on auth, checkout, and webhook endpoints.
4. **Verify Webhooks & Uploads:** Validate cryptographic webhook signatures with raw request bodies and idempotency keys. Validate uploaded file MIME types, extensions, and sizes.
5. **Audit Headers & Logs:** Configure CSP, HSTS, `X-Frame-Options`, `X-Content-Type-Options`, and `Referrer-Policy`. Scrub PII, tokens, and secrets from logs.

## Do / Don't

- **Do** validate `redirect` / `next` URLs against an allowlist of relative paths to prevent open redirects.
- **Do** use `supabase.auth.getUser()` (server-verified) rather than `getSession()` alone for authorization.
- **Don't** disable TypeScript, ESLint, RLS, or TLS checks to make a build pass.
- **Don't** log request bodies containing passwords, tokens, or payment payloads.

## Official Documentation

- OWASP Top 10: https://owasp.org/www-project-top-ten/
- OWASP ASVS: https://owasp.org/www-project-application-security-verification-standard/
