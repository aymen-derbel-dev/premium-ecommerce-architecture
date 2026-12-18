# Skills Inventory, Gap Analysis & MCP Integration Plan

**Audit Date:** 2026-12-14  
**Scope:** Global Gemini skills (`C:\Users\21626\.gemini\config\skills\`), project-scoped skills (`.agents/skills/`), and Antigravity MCP integrations.

---

## 1. Global Skills Inspection & Gap Analysis

All ~79 global skills under `C:\Users\21626\.gemini\config\skills\` were reviewed, with deep `SKILL.md` inspection of the 6 candidate skills most likely to overlap with web/design/tooling workflows. **Zero global skills were modified or overwritten.**

### A. Inspected Global Candidates

| Skill Name                  | Status   | Verified Path                                                          | Relevance                                                                          | Overlap                           | Action                                                       |
| :-------------------------- | :------- | :--------------------------------------------------------------------- | :--------------------------------------------------------------------------------- | :-------------------------------- | :----------------------------------------------------------- |
| `skill-creator`             | Existing | `C:\Users\21626\.gemini\config\skills\skill-creator\SKILL.md`          | High (authoring format)                                                            | None                              | **Reuse** (pattern used to author `.agents/skills/`)         |
| `design-superskills`        | Existing | `C:\Users\21626\.gemini\config\skills\design-superskills\SKILL.md`     | Low (calls `~/.claude/skills/design/scripts/` Python scripts for logos/CIP/slides) | Partial with branding assets only | **Skip** (optional later if AI logo generation is requested) |
| `theme-factory`             | Existing | `C:\Users\21626\.gemini\config\skills\theme-factory\SKILL.md`          | Low (10 preset themes for slide decks/HTML artifacts)                              | None with Tailwind/shadcn tokens  | **Skip**                                                     |
| `gstack`                    | Existing | `C:\Users\21626\.gemini\config\skills\gstack\SKILL.md`                 | None (router for external Claude Code `gstack` CLI)                                | None                              | **Skip**                                                     |
| `canvas-design`             | Existing | `C:\Users\21626\.gemini\config\skills\canvas-design\SKILL.md`          | None (static `.png`/`.pdf` art posters)                                            | None                              | **Skip**                                                     |
| `motion-design-critique`    | Existing | `C:\Users\21626\.gemini\config\skills\motion-design-critique\SKILL.md` | None (After Effects `.jsx` & Blender `bpy` diagnostics)                            | None                              | **Skip**                                                     |
| Remaining ~73 global skills | Existing | `C:\Users\21626\.gemini\config\skills\*`                               | None (video/AE/Remotion/audio/ElevenLabs/social-media hooks)                       | None                              | **Skip**                                                     |

### B. Project-Scoped Skills Created Locally (`.agents/skills/`)

All 10 core engineering skills were **missing** from the global skill library and have been created locally in `.agents/skills/` (requiring no external CLIs, API keys, or paid plans):

| Skill Name                        | Status  | Verified Local Path                                       | Summary                                                                                                              |
| :-------------------------------- | :------ | :-------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------- |
| `nextjs-app-router-engineering`   | Created | `.agents/skills/nextjs-app-router-engineering/SKILL.md`   | RSC-first routing, Server Actions, Route Handlers, metadata, error/loading boundaries, Cloudflare runtime awareness. |
| `react-typescript-engineering`    | Created | `.agents/skills/react-typescript-engineering/SKILL.md`    | Strict TypeScript, Zod-inferred types, discriminated unions, minimal Zustand UI state.                               |
| `premium-ecommerce-ui`            | Created | `.agents/skills/premium-ecommerce-ui/SKILL.md`            | Brand-neutral storefront UI, currency formatting, responsive layouts, Playwright visual checks.                      |
| `design-system-and-accessibility` | Created | `.agents/skills/design-system-and-accessibility/SKILL.md` | Semantic CSS tokens, full interactive states, WCAG 2.2 AA keyboard/contrast/motion rules.                            |
| `supabase-data-and-auth`          | Created | `.agents/skills/supabase-data-and-auth/SKILL.md`          | Source-controlled migrations, default-deny RLS, `@supabase/ssr`, centralized DAL + DTOs, type generation.            |
| `application-security-review`     | Created | `.agents/skills/application-security-review/SKILL.md`     | OWASP ASVS/Top 10 threat modeling, secret boundaries, IDOR/RBAC, rate limiting, webhook/upload checks, headers.      |
| `ecommerce-domain-and-checkout`   | Created | `.agents/skills/ecommerce-domain-and-checkout/SKILL.md`   | Minor-unit money math, server-side price/coupon/tax calculation, atomic stock/order RPCs, idempotent webhooks.       |
| `testing-and-playwright`          | Created | `.agents/skills/testing-and-playwright/SKILL.md`          | Vitest unit/integration tests, SQL RLS tests, Playwright E2E/responsive/a11y verification.                           |
| `seo-and-performance`             | Created | `.agents/skills/seo-and-performance/SKILL.md`             | Metadata API, canonicals, JSON-LD (`Product`/`Offer`), `sitemap.ts`/`robots.ts`, Core Web Vitals.                    |
| `cloudflare-deployment`           | Created | `.agents/skills/cloudflare-deployment/SKILL.md`           | OpenNext vs. `vinext` doc verification, `wrangler.jsonc`, secret management, preview/prod rollout gates.             |

---

## 2. Antigravity MCP Inspection & Integration Plan

### A. Currently Observed Integrations

- **Built-in Subagents:** `browser` (Chrome DevTools-backed browser automation), `research`, `self`, `image-generator`.
- **Plugin Accounts (`list_plugin_accounts`):** No installed plugins currently declare account sign-ins.
- **Local MCP Config:** `C:\Users\21626\.gemini\antigravity\mcp\` contains `chrome_devtools` and `code-review-graph`; `C:\Users\21626\.gemini\config\mcp_config.json` exists on disk (not readable from the sandbox; no `mcp__*` tools are currently active in this session).

### B. Recommended MCP Candidates (None Installed Automatically)

| Candidate                | Priority                            | Official Source / Marketplace ID                                                                                      | Install Route                                                | Auth & Permissions                                                                          | Cost                                           | Risks & Safe Test                                                                                                                |
| :----------------------- | :---------------------------------- | :-------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------- | :------------------------------------------------------------------------------------------ | :--------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------- |
| **Supabase MCP**         | **Recommended (Phase 3+)**          | Marketplace: `antigravity-plugins-partners/plugin/supabase` (Official Supabase plugin)                                | Antigravity Plugins Manager / Marketplace                    | OAuth / Personal Access Token; **scope to 1 dev `project_ref` with `read_only=true` first** | Free tier available (paid for larger projects) | **Risk:** Schema/data mutation if write tools enabled. **Safe test:** List tables or read Postgres advisors on dev project only. |
| **Context7 MCP**         | **Recommended (Phase 2+)**          | Marketplace: `antigravity-plugins-partners/plugin/context7`                                                           | Antigravity Plugins Manager / Marketplace                    | None / free tier API key if rate-limited; read-only doc lookup                              | Free                                           | **Risk:** Minimal (public docs lookup). **Safe test:** Query Next.js App Router or `@supabase/ssr` docs.                         |
| **GitHub MCP**           | **Recommended (Phase 8 / Git)**     | Official `github/github-mcp-server` (or local `gh` CLI)                                                               | Manual MCP config (`mcp_config.json`) or `gh auth login`     | Fine-grained PAT or OAuth; scope to **only this repo** (no org-wide access)                 | Free                                           | **Risk:** Repo/PR/issue write access. **Safe test:** Read repo status or list open issues.                                       |
| **Playwright MCP**       | **Optional**                        | Official `@playwright/mcp` (Note: Antigravity already has built-in `browser` subagent + local `@playwright/test` CLI) | Manual MCP config (`npx @playwright/mcp@latest`)             | Local browser only; no external tokens                                                      | Free                                           | **Risk:** Interacting with external sites. **Safe test:** Open `http://localhost:3000/api/health`.                               |
| **Cloudflare MCP**       | **Optional (Phase 8 / Deploy)**     | Marketplace: `antigravity-plugins-partners/plugin/cloudflare`                                                         | Antigravity Plugins Manager / Marketplace                    | Cloudflare API Token / OAuth; least privilege (Workers preview read first)                  | Free tier (Workers paid plans optional)        | **Risk:** Modifying DNS, production Workers, or secrets. **Safe test:** List Workers / account info in read-only mode.           |
| **Figma MCP**            | **Optional (If Figma file exists)** | Marketplace: `antigravity-plugins-partners/plugin/figma`                                                              | Antigravity Plugins Manager / Marketplace                    | Figma OAuth / read-only token                                                               | Free / Figma plan                              | **Risk:** Minimal if read-only. **Safe test:** Inspect a design frame/tokens.                                                    |
| **Sentry MCP**           | **Optional (Later)**                | Marketplace: `antigravity-plugins-partners/plugin/sentry`                                                             | Antigravity Plugins Manager / Marketplace                    | Sentry OAuth; project-scoped read                                                           | Free dev tier / paid plans                     | **Risk:** Exposing PII in error payloads. **Safe test:** Query recent unresolved issues.                                         |
| **Payment Provider MCP** | **Defer**                           | Provider-dependent (e.g., Stripe)                                                                                     | Defer until merchant country, currency & provider are chosen | Restricted API key                                                                          | Transaction fees                               | **Do not install** until user confirms provider & merchant eligibility.                                                          |

> **Note:** No MCP servers or Marketplace plugins were installed automatically. Approve any plugins you want enabled, or install them via the Antigravity Plugins Manager.
