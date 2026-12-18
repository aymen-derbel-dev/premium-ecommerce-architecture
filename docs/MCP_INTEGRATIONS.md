# MCP & Integration Plan

**Last Verified:** 2026-12-14  
**Scope:** Verification of installed MCP servers/plugins and evaluation of additional integrations for the Premium E-Commerce Platform.

---

## 1. Priority Integrations (Verified Live)

### A. Context7 MCP (`context7_context7`)

- **Status:** **Installed & Connected** (verified live).
- **Official Source & Setup:** Antigravity Marketplace plugin `antigravity-plugins-partners/plugin/context7` (backed by Upstash Context7).
- **Authentication:** Managed by the Antigravity plugin (no manual API key required for standard usage).
- **Permissions Granted:** Read-only public documentation lookup (`resolve-library-id`, `query-docs`). No access to workspace files, secrets, or external accounts.
- **Security Risks:** Minimal. Never include API keys, passwords, or proprietary code in `query` strings sent to Context7.
- **Free / Paid Limitations:** Free for standard documentation queries; subject to upstream rate limits on heavy usage.
- **Safe Verification Test:** Called `mcp_context7_context7_resolve-library-id` for `"Next.js"` -> returned `/vercel/next.js` (8,817 snippets) and related Next.js libraries.

### B. Supabase MCP (`supabase_mcp`)

- **Status:** **Installed & Connected** (verified live).
- **Official Source & Setup:** Antigravity Marketplace plugin `antigravity-plugins-partners/plugin/supabase` (Official Supabase plugin).
- **Authentication:** Authenticated via Antigravity plugin OAuth/session (connected to organization `"laymen69's Org"`, ID `ocpethymqvxfyrvdeekn`; `list_plugin_accounts` reports no separate CLI shim sign-in).
- **Permissions Granted:** Full MCP toolset is exposed:
  - _Read-only:_ `search_docs`, `list_organizations`, `get_organization`, `list_projects`, `get_project`, `list_tables`, `list_extensions`, `list_migrations`, `get_advisors`, `get_project_url`, `get_publishable_keys`, `generate_typescript_types`, `query_logs`, `get_issues`, `list_branches`, `list_edge_functions`, `get_edge_function`, `list_notebooks`, `get_notebook`.
  - _Write / Privileged:_ `create_project`, `pause_project`, `restore_project`, `apply_migration`, `execute_sql`, `deploy_edge_function`, `create_branch`, `delete_branch`, `merge_branch`, `reset_branch`, `rebase_branch`, `create_edge_function_secret`.
- **Security Risks & Guardrails:**
  - **High risk if unscoped:** Because write tools are enabled and the connection is account-wide rather than `read_only=true` + single `project_ref`, an accidental call could alter or delete project data.
  - **Mandatory Project Rule:** Treat `supabase_mcp` as **read-only by default**. Require explicit user confirmation before calling any write/DDL/project-lifecycle tool, and operate **strictly on a dedicated development `project_ref`** (never production).
- **Free / Paid Limitations:** Supabase Free tier includes 2 active projects, 500 MB database, 1 GB file storage, and 50,000 MAUs. Paid Pro plan ($25/mo+) is only needed for production scale, daily backups, or >2 projects.
- **Safe Verification Test:** Called `call_mcp_tool` (`supabase_mcp` / `list_organizations`) -> succeeded and returned organization metadata without modifying any resource.

---

## 2. Next-Priority Evaluations (Not Installed)

### C. GitHub Integration (`gh` CLI or Official GitHub MCP)

- **Status:** **Not Installed** (`git version 2.52.0.windows.1` is installed; `gh` CLI is not installed; no GitHub MCP is active).
- **Official Source & Setup:**
  - _Recommended (simpler, least-privilege):_ GitHub CLI (`winget install --id GitHub.cli`) + `gh auth login`.
  - _Alternative MCP:_ Official `github/github-mcp-server` configured in Antigravity `mcp_config.json` (Docker or remote OAuth).
- **Authentication:** Interactive OAuth (`gh auth login`) or fine-grained Personal Access Token scoped **only to this repository** (never org-wide). Never commit tokens in `.mcp.json` or repo files.
- **Permissions:** `repo` / `contents: write`, `pull_requests: write`, `issues: write` (only for the target repository).
- **Security Risks:** Over-scoped tokens grant access to other private repos; never store PATs in Git or shell history.
- **Free / Paid Limitations:** Free for public and private repositories.
- **Safe Verification Test:** `gh auth status` and `git remote -v`.

### D. Playwright / Browser Verification

- **Status:** **Built-in Browser Subagent Active; Playwright Test Package Pending Bootstrap**.
  - Antigravity provides a built-in `browser` subagent (Chrome DevTools-backed) for live UI inspection.
  - `@playwright/test` will be installed as a `devDependency` in **Prompt 5** for automated E2E tests (`tests/e2e/`).
- **Official Source & Setup:**
  - _Test runner:_ `npm install -D @playwright/test && npx playwright install chromium` (Prompt 5/13).
  - _Optional MCP:_ `@playwright/mcp` (`npx @playwright/mcp@latest`) only if standalone MCP browser tooling is desired beyond the built-in `browser` subagent.
- **Authentication:** None (local `http://localhost:3000` only).
- **Permissions & Risks:** Local browser execution only; never run E2E tests against production databases or external live payment gateways.
- **Free / Paid Limitations:** Free, open-source (Apache 2.0).
- **Safe Verification Test:** Navigate to `http://localhost:3000/api/health` and assert HTTP 200.

---

## 3. Optional Integrations (Deferred Until Needed)

| Integration              | Official Source                                               | Status        | When to Consider                                                                         | Cost / Notes                                                                  |
| :----------------------- | :------------------------------------------------------------ | :------------ | :--------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------- |
| **Figma MCP**            | Marketplace: `antigravity-plugins-partners/plugin/figma`      | Not installed | Only if you provide a Figma design file for design-to-code.                              | Free / Figma plan; read-only OAuth recommended.                               |
| **Cloudflare MCP**       | Marketplace: `antigravity-plugins-partners/plugin/cloudflare` | Not installed | Prompt 15 (Deployment Readiness) when configuring Workers/preview deploys.               | Free Workers tier available; require approval before DNS/secret/prod changes. |
| **Sentry MCP**           | Marketplace: `antigravity-plugins-partners/plugin/sentry`     | Not installed | Post-MVP / pre-production error monitoring setup.                                        | Free Developer tier (5k errors/mo); scrub PII from events.                    |
| **Payment Provider MCP** | Provider-dependent (e.g., Stripe)                             | Not installed | **Deferred** until business country, currency, payout rules, and provider are confirmed. | Transaction fees apply; never install or configure keys prematurely.          |
