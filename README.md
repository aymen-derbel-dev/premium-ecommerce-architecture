# Premium E-Commerce Architecture

A production-minded, full-stack e-commerce platform built with **Next.js App Router**, **React**, **TypeScript (strict)**, **Tailwind CSS**, **shadcn/ui**, and **Supabase**.

## Prerequisites

- **Node.js:** `>= 20.9` (verified with `v25.5.0`)
- **npm:** `>= 10`

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in values when configuring Supabase in later phases:
   ```bash
   cp .env.example .env.local
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000).

## Quality & Verification Commands

- `npm run lint` — Run ESLint across the workspace
- `npm run format:check` — Check formatting with Prettier
- `npm run typecheck` — Run TypeScript strict type checking (`tsc --noEmit`)
- `npm run test` — Run Vitest unit/integration tests
- `npm run test:e2e` — Run Playwright end-to-end tests
- `npm run build` — Build production Next.js bundle
